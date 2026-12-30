import { useEffect } from "react";
import { Link } from "react-router-dom";
import { Minus, Plus, Trash2, ExternalLink, Loader2, Truck, Lock, Gift, Sparkles, Check, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useCartStore } from "@/stores/cartStore";
import { useProducts } from "@/hooks/useProducts";
import { formatPrice, cn } from "@/lib/utils";
import { trackAddToCart, trackInitiateCheckout } from "@/lib/fbq";
import { notifyCartChange } from "@/lib/cartNotice";
import { HOLIDAY, OFFER, holidayBannerActive, nextTierNudge, tierFor, christmasSaleActive, offerDescription } from "@/lib/offers";

/** Progress toward free shipping (2) and 20% off (3). */
const TierProgress = ({ qty }: { qty: number }) => {
  const nudge = nextTierNudge(qty);
  const sale = christmasSaleActive();
  const targetQty = sale ? OFFER.freeShippingQty : OFFER.discountQty;
  const pct = Math.min(qty / targetQty, 1) * 100;
  const steps = [
    { at: OFFER.freeShippingQty, label: "Free shipping", icon: Truck },
    ...(!sale ? [{ at: OFFER.discountQty, label: `${OFFER.discountPct}% off`, icon: Sparkles }] : []),
  ];
  return (
    <div className="rounded-xl border border-border/60 bg-background/40 p-4">
      <p className={cn("font-body text-sm font-medium mb-3", nudge ? "text-foreground" : "text-primary")}>
        {nudge ?? `You've unlocked free shipping + ${sale ? 50 : OFFER.discountPct}% off!`}
      </p>
      <div className="relative h-2 rounded-full bg-secondary">
        <div className="absolute inset-y-0 left-0 rounded-full bg-primary transition-all duration-500" style={{ width: `${pct}%` }} />
      </div>
      <div className="relative mt-2 h-9">
        {steps.map(({ at, label, icon: Icon }) => {
          const done = qty >= at;
          // Each label ends at its marker (right-aligned), so neighbouring labels never overlap.
          return (
            <div key={at} className="absolute flex flex-col items-end" style={{ right: `${100 - (at / targetQty) * 100}%` }}>
              <span
                className={cn(
                  "w-5 h-5 -mt-[18px] -mr-2.5 rounded-full border-2 flex items-center justify-center bg-card",
                  done ? "border-primary bg-primary" : "border-muted-foreground/40",
                )}
              >
                {done ? <Check className="w-3 h-3 text-primary-foreground" /> : <Icon className="w-2.5 h-2.5 text-muted-foreground" />}
              </span>
              <span className={cn("mt-1 font-body text-[11px] whitespace-nowrap", done ? "text-primary" : "text-muted-foreground")}>
                {at} boxes · {label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/** Slide-in cart. Mounted once in App; opened from the header icon or after adding to cart. */
export const CartDrawer = () => {
  const {
    items,
    isLoading,
    isSyncing,
    updateQuantity,
    removeItem,
    addItem,
    getCheckoutUrl,
    syncCart,
    shopifyDiscount,
    isCartOpen,
    openCart,
    closeCart,
  } = useCartStore();
  const { data: products = [] } = useProducts();
  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce((sum, item) => sum + parseFloat(item.price.amount) * item.quantity, 0);
  const currency = items[0]?.price.currencyCode || "USD";
  const tier = tierFor(totalItems);
  const total = Math.max(0, subtotal - shopifyDiscount);

  // Re-read Shopify's totals (and its bundle discount) when the panel opens or the cart changes
  useEffect(() => {
    if (isCartOpen) syncCart();
  }, [isCartOpen, totalItems, syncCart]);

  const checkoutUrl = getCheckoutUrl();
  const canCheckout = items.length > 0 && !isLoading && !isSyncing && !!checkoutUrl;

  // Suggest boxes not in the cart yet (or any box, once they all are)
  const inCart = new Set(items.map((i) => i.product.node.handle));
  const notInCart = products.filter((p) => !inCart.has(p.node.handle));
  const suggestions = (notInCart.length ? notInCart : products).slice(0, 2);

  const changeQuantity = async (variantId: string, quantity: number) => {
    const result = await updateQuantity(variantId, quantity);
    if (result) notifyCartChange([result], "update");
  };

  const quickAdd = async (p: (typeof products)[number]) => {
    const v = p.node.variants.edges.find((e) => e.node.availableForSale)?.node;
    if (!v) return;
    const result = await addItem({ product: p, variantId: v.id, variantTitle: v.title, price: v.price, quantity: 1, selectedOptions: v.selectedOptions || [] });
    notifyCartChange([result]);
    if (result.confirmed === 0) return;
    trackAddToCart({ id: v.id, name: p.node.title, price: v.price.amount, currency: v.price.currencyCode, quantity: 1 });
  };

  return (
    <Sheet open={isCartOpen} onOpenChange={(o) => (o ? openCart() : closeCart())}>
      <SheetContent
        side="right"
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="w-full sm:max-w-md p-0 flex flex-col bg-card border-border gap-0"
      >
        <SheetHeader className="px-5 pt-5 pb-3 border-b border-border/60 text-left">
          <SheetTitle className="font-display text-2xl text-foreground">Your Cart</SheetTitle>
          <SheetDescription className="font-body">
            {totalItems === 0 ? "Your cart is empty" : `${totalItems} box${totalItems !== 1 ? "es" : ""} awaiting discovery`}
          </SheetDescription>
        </SheetHeader>

        {items.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center px-6 text-center">
            <ShoppingCart className="h-12 w-12 text-muted-foreground mb-4" />
            <p className="text-muted-foreground font-body mb-1">Your cart is empty</p>
            <p className="text-muted-foreground font-body text-sm mb-6">
              {offerDescription()}
            </p>
            <Button asChild onClick={closeCart} className="bg-primary text-primary-foreground hover:bg-gold-light font-body font-semibold">
              <Link to="/#collection">Browse puzzles</Link>
            </Button>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
              <TierProgress qty={totalItems} />
              {christmasSaleActive() && <p className="font-body text-sm font-semibold text-primary">{offerDescription()}</p>}

              {items.map((item) => (
                <div key={item.variantId} className="flex gap-3 p-3 rounded-lg bg-background/40 border border-border/50">
                  <Link
                    to={`/product/${item.product.node.handle}`}
                    onClick={closeCart}
                    className="w-20 h-20 bg-muted rounded-md overflow-hidden flex-shrink-0"
                  >
                    {item.product.node.images?.edges?.[0]?.node && (
                      <img src={item.product.node.images.edges[0].node.url} alt={item.product.node.title} className="w-full h-full object-cover" />
                    )}
                  </Link>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-display font-medium text-foreground leading-tight">{item.product.node.title}</h4>
                      <button
                        onClick={() => removeItem(item.variantId)}
                        className="text-muted-foreground hover:text-destructive p-1 -m-1"
                        aria-label={`Remove ${item.product.node.title}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="text-xs text-muted-foreground font-body">
                      {item.selectedOptions.filter((o) => o.value !== "Default Title").map((o) => o.value).join(" • ")}
                    </p>
                    <div className="flex items-center justify-between mt-2">
                      <div className="flex items-center gap-1">
                        <Button variant="outline" size="icon" className="h-8 w-8 border-border" onClick={() => changeQuantity(item.variantId, item.quantity - 1)} aria-label="Decrease quantity">
                          <Minus className="h-3 w-3" />
                        </Button>
                        <span className="w-7 text-center text-sm text-foreground">{item.quantity}</span>
                        <Button variant="outline" size="icon" className="h-8 w-8 border-border" onClick={() => changeQuantity(item.variantId, item.quantity + 1)} aria-label="Increase quantity">
                          <Plus className="h-3 w-3" />
                        </Button>
                      </div>
                      <span className="font-display font-semibold text-primary">
                        {formatPrice(parseFloat(item.price.amount) * item.quantity, item.price.currencyCode)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}

              {suggestions.length > 0 && (
                <div className="pt-2">
                  <p className="font-body text-sm font-semibold text-foreground mb-2">
                    {tier.discountPct ? "Add another puzzle" : "Complete the bundle"}
                  </p>
                  <div className="space-y-2">
                    {suggestions.map((p) => {
                      const img = p.node.images.edges[0]?.node;
                      const pr = p.node.priceRange.minVariantPrice;
                      return (
                        <div key={p.node.handle} className="flex items-center gap-3 rounded-lg border border-border/60 p-2.5">
                          <div className="w-12 h-12 rounded-md overflow-hidden bg-muted flex-shrink-0">
                            {img && <img src={img.url} alt={p.node.title} className="w-full h-full object-cover" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-body text-sm font-semibold text-foreground truncate">{p.node.title}</p>
                            <p className="font-body text-sm text-primary">{formatPrice(pr.amount, pr.currencyCode)}</p>
                          </div>
                          <Button size="sm" onClick={() => quickAdd(p)} disabled={isLoading} className="bg-primary text-primary-foreground hover:bg-gold-light font-body font-semibold">
                            <Plus className="w-4 h-4 mr-1" /> Add
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="border-t border-border/60 px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-2 bg-card">
              <div className="flex justify-between font-body text-sm">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="text-foreground">{formatPrice(subtotal, currency)}</span>
              </div>
              {shopifyDiscount > 0 && (
                <div className="flex justify-between font-body text-sm text-primary">
                  <span>{christmasSaleActive() ? "Christmas discount (50%)" : "Bundle discount"}</span>
                  <span>−{formatPrice(shopifyDiscount, currency)}</span>
                </div>
              )}
              <div className="flex justify-between font-body text-sm">
                <span className="text-muted-foreground">Shipping</span>
                <span className={tier.freeShipping ? "text-primary font-medium" : "text-muted-foreground"}>
                  {tier.freeShipping ? "Free" : "Calculated at checkout"}
                </span>
              </div>
              <div className="flex justify-between items-center pt-2 border-t border-border">
                <span className="text-lg font-display font-semibold text-foreground">Total</span>
                <span className="text-xl font-display font-bold text-primary">{formatPrice(total, currency)}</span>
              </div>
              <Button asChild className="w-full bg-primary text-primary-foreground hover:bg-gold-light font-body font-semibold h-12 text-base" disabled={!canCheckout}>
                <a
                  href={checkoutUrl || "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-disabled={!canCheckout}
                  onClick={(e) => {
                    if (!canCheckout) {
                      e.preventDefault();
                      return;
                    }
                    trackInitiateCheckout({ ids: items.map((i) => i.variantId), value: total, numItems: totalItems, currency });
                  }}
                >
                  {isLoading || isSyncing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <ExternalLink className="w-4 h-4 mr-2" />
                      Checkout
                    </>
                  )}
                </a>
              </Button>
              <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground font-body">
                <Lock className="w-3 h-3" />
                Secure checkout powered by Shopify · taxes calculated at checkout
              </p>
              {holidayBannerActive() && (
                <p className="flex items-center justify-center gap-1.5 text-xs text-primary font-body">
                  <Gift className="w-3 h-3" />
                  Order by {HOLIDAY.label} for Christmas delivery
                </p>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
};
