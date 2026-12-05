import { useEffect } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ShoppingCart, Minus, Plus, Trash2, ExternalLink, Loader2, Truck, Lock, ArrowLeft, Gift, Sparkles, Check } from "lucide-react";
import { toast } from "sonner";
import { useCartStore } from "@/stores/cartStore";
import { formatPrice, cn } from "@/lib/utils";
import { trackAddToCart, trackInitiateCheckout } from "@/lib/fbq";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { useProducts } from "@/hooks/useProducts";
import { HOLIDAY, OFFER, holidayBannerActive, nextTierNudge, tierFor } from "@/lib/offers";

/** Progress toward free shipping (2) and 10% off (3). */
const TierProgress = ({ qty }: { qty: number }) => {
  const nudge = nextTierNudge(qty);
  const pct = Math.min(qty / OFFER.discountQty, 1) * 100;
  const steps = [
    { at: OFFER.freeShippingQty, label: "Free shipping", icon: Truck },
    { at: OFFER.discountQty, label: `${OFFER.discountPct}% off`, icon: Sparkles },
  ];
  return (
    <div className="rounded-xl border border-border/60 bg-card p-4 sm:p-5">
      <p className={cn("font-body text-sm font-medium mb-3", nudge ? "text-foreground" : "text-primary")}>
        {nudge ?? `You've unlocked free shipping + ${OFFER.discountPct}% off!`}
      </p>
      <div className="relative h-2 rounded-full bg-secondary">
        <div className="absolute inset-y-0 left-0 rounded-full bg-primary transition-all duration-500" style={{ width: `${pct}%` }} />
      </div>
      <div className="relative mt-2 h-10">
        {steps.map(({ at, label, icon: Icon }) => {
          const done = qty >= at;
          const last = at === OFFER.discountQty; // pin the final milestone to the right edge so its label can't overflow
          return (
            <div
              key={at}
              className={cn("absolute flex flex-col", last ? "right-0 items-end" : "-translate-x-1/2 items-center")}
              style={last ? undefined : { left: `${(at / OFFER.discountQty) * 100}%` }}
            >
              <span className={cn("w-5 h-5 -mt-[18px] rounded-full border-2 flex items-center justify-center bg-card", last && "-mr-1", done ? "border-primary bg-primary" : "border-muted-foreground/40")}>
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

const CartPage = () => {
  const { items, isLoading, isSyncing, updateQuantity, removeItem, addItem, getCheckoutUrl, syncCart, shopifyDiscount } =
    useCartStore();
  const { data: products = [] } = useProducts();
  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce((sum, item) => sum + parseFloat(item.price.amount) * item.quantity, 0);
  const currency = items[0]?.price.currencyCode || "USD";
  const tier = tierFor(totalItems);
  const total = Math.max(0, subtotal - shopifyDiscount);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Re-read Shopify's totals (and its bundle discount) whenever the cart changes
  useEffect(() => {
    syncCart();
  }, [totalItems, syncCart]);

  const checkoutUrl = getCheckoutUrl();
  const canCheckout = items.length > 0 && !isLoading && !isSyncing && !!checkoutUrl;

  const handleCheckout = () => {
    if (!canCheckout) return;
    trackInitiateCheckout({ ids: items.map((i) => i.variantId), value: total, numItems: totalItems, currency });
  };

  // Suggest boxes that aren't in the cart yet (or any box, once they all are)
  const inCart = new Set(items.map((i) => i.product.node.handle));
  const suggestions = (products.filter((p) => !inCart.has(p.node.handle)).length
    ? products.filter((p) => !inCart.has(p.node.handle))
    : products
  ).slice(0, 3);

  const quickAdd = async (p: (typeof products)[number]) => {
    const v = p.node.variants.edges.find((e) => e.node.availableForSale)?.node;
    if (!v) return;
    await addItem({ product: p, variantId: v.id, variantTitle: v.title, price: v.price, quantity: 1, selectedOptions: v.selectedOptions || [] });
    trackAddToCart({ id: v.id, name: p.node.title, price: v.price.amount, currency: v.price.currencyCode, quantity: 1 });
    toast.success(`${p.node.title} added`);
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />
      <main className="flex-1 pt-32 pb-16">
        <div className="container mx-auto px-4 max-w-5xl">
          <Link to="/#collection" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary font-body mb-6 transition-colors">
            <ArrowLeft className="w-4 h-4" />
            Continue shopping
          </Link>

          <div className="mb-6">
            <h1 className="font-display text-4xl md:text-5xl text-foreground">Your Cart</h1>
            <p className="text-muted-foreground font-body mt-2">
              {totalItems === 0 ? "Your cart is empty" : `${totalItems} box${totalItems !== 1 ? "es" : ""} awaiting discovery`}
            </p>
          </div>

          {items.length === 0 ? (
            <div className="text-center py-20 border border-border/50 rounded-lg bg-card">
              <ShoppingCart className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground font-body text-lg mb-6">Your cart is empty</p>
              <Button asChild className="bg-primary text-primary-foreground hover:bg-gold-light font-body">
                <Link to="/#collection">Browse Puzzles</Link>
              </Button>
            </div>
          ) : (
            <div className="grid md:grid-cols-3 gap-8">
              <div className="md:col-span-2 space-y-4">
                <TierProgress qty={totalItems} />

                {items.map((item) => (
                  <div key={item.variantId} className="flex gap-4 p-4 rounded-lg bg-card border border-border/50">
                    <Link to={`/product/${item.product.node.handle}`} className="w-24 h-24 bg-muted rounded-md overflow-hidden flex-shrink-0">
                      {item.product.node.images?.edges?.[0]?.node && (
                        <img src={item.product.node.images.edges[0].node.url} alt={item.product.node.title} className="w-full h-full object-cover" />
                      )}
                    </Link>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-display font-medium text-foreground">{item.product.node.title}</h4>
                      <p className="text-sm text-muted-foreground">
                        {item.selectedOptions.filter((o) => o.value !== "Default Title").map((o) => o.value).join(" • ")}
                      </p>
                      <p className="font-display font-semibold text-primary mt-1">{formatPrice(item.price.amount, item.price.currencyCode)}</p>
                      <div className="flex items-center gap-1 mt-3">
                        <Button variant="outline" size="icon" className="h-8 w-8 border-border" onClick={() => updateQuantity(item.variantId, item.quantity - 1)} aria-label="Decrease quantity">
                          <Minus className="h-3 w-3" />
                        </Button>
                        <span className="w-8 text-center text-sm text-foreground">{item.quantity}</span>
                        <Button variant="outline" size="icon" className="h-8 w-8 border-border" onClick={() => updateQuantity(item.variantId, item.quantity + 1)} aria-label="Increase quantity">
                          <Plus className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive flex-shrink-0" onClick={() => removeItem(item.variantId)} aria-label="Remove">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}

                {suggestions.length > 0 && (
                  <div className="pt-4">
                    <h2 className="font-display text-xl text-foreground mb-3">
                      {tier.discountPct ? "Add another puzzle" : "Complete the bundle"}
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {suggestions.map((p) => {
                        const img = p.node.images.edges[0]?.node;
                        const pr = p.node.priceRange.minVariantPrice;
                        return (
                          <div key={p.node.handle} className="flex items-center gap-3 rounded-lg border border-border/60 bg-card p-3">
                            <Link to={`/product/${p.node.handle}`} className="w-14 h-14 rounded-md overflow-hidden bg-muted flex-shrink-0">
                              {img && <img src={img.url} alt={p.node.title} className="w-full h-full object-cover" />}
                            </Link>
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

              <aside className="md:col-span-1">
                <div className="p-6 rounded-lg bg-card border border-border/50 space-y-3 sticky top-28">
                  <h2 className="font-display text-xl text-foreground">Order Summary</h2>
                  <div className="flex justify-between font-body text-sm">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span className="text-foreground">{formatPrice(subtotal, currency)}</span>
                  </div>
                  {shopifyDiscount > 0 && (
                    <div className="flex justify-between font-body text-sm text-primary">
                      <span>Bundle discount</span>
                      <span>−{formatPrice(shopifyDiscount, currency)}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-body text-sm">
                    <span className="text-muted-foreground">Shipping</span>
                    <span className={tier.freeShipping ? "text-primary font-medium" : "text-muted-foreground"}>
                      {tier.freeShipping ? "Free" : "Calculated at checkout"}
                    </span>
                  </div>
                  <div className="flex justify-between items-center pt-3 border-t border-border">
                    <span className="text-lg font-display font-semibold text-foreground">Total</span>
                    <span className="text-xl font-display font-bold text-primary">{formatPrice(total, currency)}</span>
                  </div>
                  <p className="font-body text-xs text-muted-foreground">Taxes calculated at checkout.</p>
                  <Button asChild className="w-full bg-primary text-primary-foreground hover:bg-gold-light font-body font-semibold" size="lg" disabled={!canCheckout}>
                    <a
                      id="proceed-to-checkout"
                      href={checkoutUrl || "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => {
                        if (!canCheckout) {
                          e.preventDefault();
                          return;
                        }
                        handleCheckout();
                      }}
                      aria-disabled={!canCheckout}
                    >
                      {isLoading || isSyncing ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          <ExternalLink className="w-4 h-4 mr-2" />
                          Proceed to Checkout
                        </>
                      )}
                    </a>
                  </Button>
                  <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground font-body">
                    <Lock className="w-3 h-3" />
                    Secure checkout powered by Shopify
                  </p>
                  {holidayBannerActive() && (
                    <p className="flex items-center justify-center gap-1.5 text-xs text-primary font-body">
                      <Gift className="w-3 h-3" />
                      Order by {HOLIDAY.label} for Christmas delivery
                    </p>
                  )}
                </div>
              </aside>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default CartPage;
