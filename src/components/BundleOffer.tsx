import { motion } from "framer-motion";
import { Check, Package, Truck, Sparkles, Gift } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OFFER, christmasSaleActive, offerDescription, bundleQuantityTiers } from "@/lib/offers";
import { cn } from "@/lib/utils";

const TIERS = [
  {
    qty: "1 box",
    title: "Single",
    perks: ["Any puzzle box", ...(christmasSaleActive() ? ["50% off through Christmas"] : []), "Shipping calculated at checkout"],
    icon: Package,
  },
  {
    qty: `${OFFER.freeShippingQty}${christmasSaleActive() ? "+" : ""} boxes`,
    title: christmasSaleActive() ? "Gift bundle" : "Gift pair",
    badge: "Most popular",
    perks: ["Mix & match any boxes", ...(christmasSaleActive() ? ["50% off through Christmas"] : []), "Free shipping"],
    icon: Truck,
    highlight: true,
  },
  {
    qty: `${OFFER.discountQty}+ boxes`,
    title: "Puzzle collector",
    badge: `Save ${christmasSaleActive() ? 50 : OFFER.discountPct}%`,
    perks: ["Mix & match any boxes", "Free shipping", `${christmasSaleActive() ? 50 : OFFER.discountPct}% off everything`],
    icon: Sparkles,
  },
];

/** Homepage explainer for the quantity deals. The deal counts every box in the cart. */
export const BundleOffer = () => (
  <section id="bundles" className={`py-16 md:py-24 bg-secondary/20 border-y border-border/40 scroll-mt-24 relative overflow-hidden ${christmasSaleActive() ? "christmas-hero" : ""}`}>
    {christmasSaleActive() && <div className="christmas-snow" aria-hidden="true" />}
    <div className="container mx-auto px-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.6 }}
        className="text-center mb-10 md:mb-12"
      >
        <p className="kicker mb-3 inline-flex items-center gap-2">{christmasSaleActive() && <Gift className="w-4 h-4" />}{christmasSaleActive() ? "Give a little mystery" : "Bundle & Save"}</p>
        <h2 className="font-display text-3xl md:text-5xl font-bold text-gradient-gold mb-4">
          {christmasSaleActive() ? "Christmas Sale · 50% Off" : "One for them, one for you"}
        </h2>
        <p className="font-body text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
          {christmasSaleActive() ? `${offerDescription()}. Any box, any quantity — no code needed.` : "Mix any boxes you like — the deal counts everything in your cart, so two different puzzles still count as a pair."}
        </p>
      </motion.div>

      <div className={cn("grid gap-4 mx-auto", christmasSaleActive() ? "md:grid-cols-2 max-w-3xl" : "md:grid-cols-3 max-w-5xl")}>
        {TIERS.slice(0, bundleQuantityTiers().length).map((tier, i) => (
          <motion.div
            key={tier.title}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: i * 0.08 }}
            className={cn(
              "relative rounded-2xl border bg-card p-6 flex flex-col",
              christmasSaleActive() && "christmas-sale-card",
              tier.highlight ? "border-primary glow-gold md:-translate-y-2" : "border-border/60",
            )}
          >
            {tier.badge && (
              <span
                className={cn(
                  "absolute -top-3 left-1/2 -translate-x-1/2 rounded-full px-3 py-1 text-xs font-body font-bold uppercase tracking-wider whitespace-nowrap",
                  tier.highlight ? "bg-primary text-primary-foreground" : "bg-secondary text-primary border border-primary/40",
                )}
              >
                {tier.badge}
              </span>
            )}
            <tier.icon className="w-7 h-7 text-primary mb-4" />
            <p className="font-body text-sm text-muted-foreground">{tier.qty}</p>
            <h3 className="font-display text-2xl font-semibold text-foreground mb-4">{tier.title}</h3>
            <ul className="space-y-2 mb-6 flex-1">
              {tier.perks.map((perk) => (
                <li key={perk} className="flex items-start gap-2 font-body text-sm text-foreground">
                  <Check className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                  {perk}
                </li>
              ))}
            </ul>
            <Button
              asChild
              variant={tier.highlight ? "default" : "outline"}
              className={cn(
                "font-body font-semibold",
                tier.highlight ? "bg-primary text-primary-foreground hover:bg-gold-light" : "border-border hover:border-primary/60",
              )}
            >
              <a href="#collection">Choose your boxes</a>
            </Button>
          </motion.div>
        ))}
      </div>
    </div>
  </section>
);
