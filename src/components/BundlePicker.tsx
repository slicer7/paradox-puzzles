import { useEffect, useMemo, useState } from "react";
import { Check, Loader2, Minus, Plus, ShoppingCart, Truck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ShopifyProduct } from "@/lib/shopify";
import { useCartStore } from "@/stores/cartStore";
import { OFFER, bundleTotal, tierFor, christmasSaleActive, bundleQuantityTiers } from "@/lib/offers";
import { formatPrice, cn } from "@/lib/utils";
import { trackAddToCart } from "@/lib/fbq";
import { notifyCartChange } from "@/lib/cartNotice";
import { ProductStock } from "@/components/ProductStock";

type Node = ShopifyProduct["node"];
type Variant = Node["variants"]["edges"][number]["node"];
export interface Slot {
  handle: string;
  variantIdx: number;
}

const SWATCH: Record<string, string> = {
  red: "#dc2626",
  grey: "#9ca3af",
  gray: "#9ca3af",
  silver: "#c0c0c0",
  gold: "#c9a961",
  purple: "#7c3aed",
  blue: "#2563eb",
  green: "#16a34a",
  black: "#111111",
  white: "#f5f5f5",
  orange: "#ea580c",
  pink: "#ec4899",
};

const MAX_BOXES = 10;

/** All bundle state for a product page — shared by the inline picker and the sticky mobile bar. */
export function useBundle(product: Node, allProducts: ShopifyProduct[]) {
  const [count, setCount] = useState(1);
  const [slots, setSlots] = useState<Slot[]>([{ handle: product.handle, variantIdx: firstAvailable(product) }]);
  const addItems = useCartStore((s) => s.addItems);
  const isLoading = useCartStore((s) => s.isLoading);
  const cartQty = useCartStore((s) => s.items.reduce((n, i) => n + i.quantity, 0));
  const openCart = useCartStore((s) => s.openCart);

  // Reset when navigating to another product
  useEffect(() => {
    setCount(1);
    setSlots([{ handle: product.handle, variantIdx: firstAvailable(product) }]);
  }, [product.handle]); // eslint-disable-line react-hooks/exhaustive-deps

  // Grow/shrink the slot list to match the chosen quantity; new slots copy this box
  useEffect(() => {
    setSlots((prev) => {
      if (prev.length === count) return prev;
      if (prev.length > count) return prev.slice(0, count);
      const extra = Array.from({ length: count - prev.length }, () => ({ handle: product.handle, variantIdx: prev[0]?.variantIdx ?? 0 }));
      return [...prev, ...extra];
    });
  }, [count, product.handle]);

  const byHandle = useMemo(() => {
    const m = new Map<string, Node>(allProducts.map((p) => [p.node.handle, p.node]));
    m.set(product.handle, product); // the page's copy has full media
    return m;
  }, [allProducts, product]);

  const lines = slots
    .map((s) => {
      const node = byHandle.get(s.handle);
      const variant = node?.variants.edges[s.variantIdx]?.node;
      return node && variant ? { node, variant } : null;
    })
    .filter((x): x is { node: Node; variant: Variant } => !!x);

  const subtotal = lines.reduce((sum, l) => sum + parseFloat(l.variant.price.amount), 0);
  const currency = lines[0]?.variant.price.currencyCode ?? "USD";
  // Deals count the whole cart, so boxes already in it help reach the next tier.
  const tier = tierFor(count + cartQty);
  const { discount, total } = bundleTotal(subtotal, count + cartQty);
  const allAvailable = lines.length === count && lines.every((l) => l.variant.availableForSale);

  const add = async () => {
    if (!allAvailable) return;
    const results = await addItems(
      lines.map(({ node, variant }) => ({
        product: { node },
        variantId: variant.id,
        variantTitle: variant.title,
        price: variant.price,
        quantity: 1,
        selectedOptions: variant.selectedOptions || [],
      })),
    );
    notifyCartChange(results);
    // Track only the boxes Shopify accepted
    const accepted = new Map(results.map((r) => [r.variantId, r.confirmed]));
    for (const { node, variant } of lines) {
      const left = accepted.get(variant.id) ?? 0;
      if (left <= 0) continue;
      accepted.set(variant.id, left - 1);
      trackAddToCart({ id: variant.id, name: node.title, price: variant.price.amount, currency: variant.price.currencyCode, quantity: 1 });
    }
    // Show the cart panel so they see the deal applied and can check out or keep shopping
    if (results.some((r) => r.confirmed > 0)) openCart();
  };

  const setSlot = (i: number, patch: Partial<Slot>) =>
    setSlots((prev) => prev.map((s, idx) => (idx === i ? { ...s, ...patch } : s)));

  return { count, setCount, slots, setSlot, lines, subtotal, discount, total, currency, tier, cartQty, add, isLoading, allAvailable, byHandle };
}

function firstAvailable(p: Node) {
  const i = p.variants.edges.findIndex((v) => v.node.availableForSale);
  return i >= 0 ? i : 0;
}

export type Bundle = ReturnType<typeof useBundle>;

const ColorSwatches = ({ node, value, onChange }: { node: Node; value: number; onChange: (i: number) => void }) => {
  if (node.variants.edges.length < 2) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {node.variants.edges.map(({ node: v }, i) => {
        const hex = SWATCH[v.title.trim().toLowerCase()];
        const active = value === i;
        return (
          <button
            key={v.id}
            type="button"
            disabled={!v.availableForSale}
            onClick={() => onChange(i)}
            title={v.availableForSale ? v.title : `${v.title} — sold out`}
            aria-label={`${v.title}${v.availableForSale ? "" : " (sold out)"}`}
            aria-pressed={active}
            className={cn(
              "transition-all disabled:opacity-30 disabled:cursor-not-allowed",
              hex ? "w-8 h-8 rounded-full" : "rounded-full px-3 py-1 text-xs font-body border",
              active ? "ring-2 ring-primary ring-offset-2 ring-offset-card" : "hover:scale-105",
              !hex && (active ? "border-primary text-primary" : "border-border text-muted-foreground"),
            )}
            style={hex ? { backgroundColor: hex } : undefined}
          >
            {!hex && v.title}
          </button>
        );
      })}
    </div>
  );
};

/** Quantity tiers + per-box choices, shown in the product page's buy box. */
export const BundlePicker = ({ bundle, product, allProducts }: { bundle: Bundle; product: Node; allProducts: ShopifyProduct[] }) => {
  const unit = parseFloat(product.variants.edges[0]?.node.price.amount ?? product.priceRange.minVariantPrice.amount);
  const currency = product.priceRange.minVariantPrice.currencyCode;
  const choices = allProducts.length ? allProducts.map((p) => p.node) : [product];
  const sale = christmasSaleActive();
  const quantityTiers = bundleQuantityTiers();
  const largestTier = quantityTiers[quantityTiers.length - 1];

  const tiers = [
    { n: 1, label: "1 box", perk: christmasSaleActive() ? "50% off through Christmas" : null as string | null },
    { n: 2, label: sale ? "2+ boxes" : "2 boxes", perk: sale ? "50% off + free shipping" : "Free shipping", badge: "Most popular" },
    { n: 3, label: `${OFFER.discountQty}+ boxes`, perk: `Save ${christmasSaleActive() ? 50 : OFFER.discountPct}% + free shipping` },
  ].filter((tier) => quantityTiers.includes(tier.n));
  const activeTier = Math.min(bundle.count, largestTier);

  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between">
        <span className="font-body text-sm font-semibold text-foreground">How many boxes?</span>
        <span className="font-body text-xs text-muted-foreground">Mix &amp; match any boxes</span>
      </div>

      <div className="grid gap-2" role="radiogroup" aria-label="Quantity">
        {tiers.map((t) => {
          const active = activeTier === t.n;
          const full = unit * t.n;
          const price = bundleTotal(full, t.n).total;
          return (
            <button
              key={t.n}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => bundle.setCount(t.n === largestTier ? Math.max(largestTier, bundle.count) : t.n)}
              className={cn(
                "relative flex items-center gap-3 rounded-xl border-2 px-4 py-3 text-left transition-colors",
                active ? "border-primary bg-primary/5" : "border-border hover:border-primary/50",
              )}
            >
              <span
                className={cn(
                  "w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0",
                  active ? "border-primary bg-primary" : "border-muted-foreground/50",
                )}
              >
                {active && <Check className="w-3 h-3 text-primary-foreground" />}
              </span>
              <span className="flex-1 min-w-0">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-body font-semibold text-foreground">{t.label}</span>
                  {t.badge && (
                    <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-body font-bold uppercase tracking-wider text-primary-foreground">
                      {t.badge}
                    </span>
                  )}
                </span>
                {t.perk && (
                  <span className="flex items-center gap-1 font-body text-xs text-primary mt-0.5">
                    {t.n >= 3 ? <Sparkles className="w-3 h-3" /> : <Truck className="w-3 h-3" />}
                    {t.perk}
                  </span>
                )}
              </span>
              <span className="text-right">
                <span className="block font-display text-lg font-bold text-foreground">
                  {t.n === largestTier && "from "}
                  {formatPrice(price, currency)}
                </span>
                {price < full && (
                  <span className="block font-body text-xs text-muted-foreground line-through">{formatPrice(full, currency)}</span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      {activeTier === largestTier && (
        <div className="flex items-center justify-between rounded-lg border border-border/60 bg-card px-4 py-2">
          <span className="font-body text-sm text-foreground">Number of boxes</span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" className="h-9 w-9" onClick={() => bundle.setCount(Math.max(largestTier, bundle.count - 1))} disabled={bundle.count <= largestTier} aria-label="Fewer boxes">
              <Minus className="w-4 h-4" />
            </Button>
            <span className="w-6 text-center font-body font-semibold">{bundle.count}</span>
            <Button variant="outline" size="icon" className="h-9 w-9" onClick={() => bundle.setCount(Math.min(MAX_BOXES, bundle.count + 1))} disabled={bundle.count >= MAX_BOXES} aria-label="More boxes">
              <Plus className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Per-box choices */}
      {(bundle.count > 1 || product.variants.edges.length > 1) && (
        <div className="rounded-xl border border-border/60 bg-card divide-y divide-border/60">
          {bundle.slots.map((slot, i) => {
            const node = bundle.byHandle.get(slot.handle) ?? product;
            return (
              <div key={i} className="p-3 sm:p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-body text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {bundle.count > 1 ? `Box ${i + 1}` : "Your box"}
                    {i === 0 && bundle.count > 1 && <span className="normal-case tracking-normal font-normal"> · {product.title}</span>}
                  </span>
                  {node.variants.edges.length > 1 && (
                    <span className="font-body text-xs text-muted-foreground">{node.variants.edges[slot.variantIdx]?.node.title}</span>
                  )}
                </div>

                {/* Box 1 is always this product; the rest can be any box */}
                {i > 0 && choices.length > 1 && (
                  <div className="flex flex-wrap gap-2">
                    {choices.map((c) => {
                      const on = c.handle === slot.handle;
                      const img = c.images.edges[0]?.node;
                      return (
                        <button
                          key={c.handle}
                          type="button"
                          onClick={() => bundle.setSlot(i, { handle: c.handle, variantIdx: firstAvailable(c) })}
                          aria-pressed={on}
                          className={cn(
                            "inline-flex items-center gap-2 rounded-full border pl-1 pr-3 py-1 font-body text-sm transition-colors",
                            on ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:border-primary/50",
                          )}
                        >
                          {img && <img src={`${img.url}${img.url.includes("?") ? "&" : "?"}width=64`} alt="" className="w-7 h-7 rounded-full object-cover" />}
                          {c.title}
                        </button>
                      );
                    })}
                  </div>
                )}

                <ColorSwatches node={node} value={slot.variantIdx} onChange={(v) => bundle.setSlot(i, { variantIdx: v })} />
                <ProductStock product={node} />
              </div>
            );
          })}
        </div>
      )}

      {bundle.count === 1 && product.variants.edges.length === 1 && <ProductStock product={product} />}

      {/* Total + add */}
      <div className="space-y-3">
        <div className="flex items-end justify-between">
          <div className="font-body text-sm text-muted-foreground space-y-0.5">
            {bundle.tier.freeShipping ? (
              <p className="flex items-center gap-1.5 text-primary font-medium">
                <Truck className="w-4 h-4" /> Free shipping
              </p>
            ) : (
              <p>Shipping calculated at checkout</p>
            )}
            {bundle.cartQty > 0 && (
              <p className="text-xs">
                Includes the {bundle.cartQty} box{bundle.cartQty > 1 ? "es" : ""} already in your cart
              </p>
            )}
          </div>
          <div className="text-right">
            {bundle.discount > 0 && (
              <p className="font-body text-sm text-muted-foreground line-through">{formatPrice(bundle.subtotal, bundle.currency)}</p>
            )}
            <p className="font-display text-3xl font-bold text-primary">{formatPrice(bundle.total, bundle.currency)}</p>
          </div>
        </div>

        <Button
          size="lg"
          onClick={bundle.add}
          disabled={bundle.isLoading || !bundle.allAvailable}
          className="w-full bg-primary text-primary-foreground hover:bg-gold-light font-body font-semibold text-lg py-6 glow-gold"
        >
          {bundle.isLoading ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <>
              <ShoppingCart className="w-5 h-5 mr-2" />
              {bundle.count > 1 ? `Add ${bundle.count} boxes to cart` : "Add to cart"}
            </>
          )}
        </Button>
        {!bundle.allAvailable && (
          <p className="text-destructive font-body text-center text-sm">One of the selected options is sold out — pick another.</p>
        )}
      </div>
    </div>
  );
};

/** Fixed bottom bar on phones so the add button is always reachable. */
export const BundleStickyBar = ({ bundle }: { bundle: Bundle }) => (
  <div className="fixed bottom-0 left-0 right-0 z-40 lg:hidden bg-background/95 backdrop-blur-md border-t border-border p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
    <div className="flex items-center gap-3 max-w-lg mx-auto">
      <div className="leading-tight">
        <p className="font-display text-xl font-bold text-primary whitespace-nowrap">{formatPrice(bundle.total, bundle.currency)}</p>
        <p className="font-body text-[11px] text-muted-foreground whitespace-nowrap">
          {bundle.count} box{bundle.count > 1 ? "es" : ""}
          {bundle.tier.freeShipping ? " · free shipping" : ""}
        </p>
      </div>
      <Button
        onClick={bundle.add}
        disabled={bundle.isLoading || !bundle.allAvailable}
        className="flex-1 bg-primary text-primary-foreground hover:bg-gold-light font-body font-semibold h-12"
      >
        {bundle.isLoading ? (
          <Loader2 className="w-5 h-5 animate-spin" />
        ) : (
          <>
            <ShoppingCart className="w-4 h-4 mr-2" />
            {bundle.count > 1 ? `Add ${bundle.count} boxes` : "Add to cart"}
          </>
        )}
      </Button>
    </div>
  </div>
);
