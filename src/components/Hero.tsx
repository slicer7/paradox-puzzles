import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { ShieldCheck, Truck, Lock, Gift, Snowflake } from "lucide-react";
import paradoxLogo from "@/assets/paradox-logo.webp";
import { OFFER, christmasSaleActive } from "@/lib/offers";

const TRUST_ITEMS = [
  { icon: Truck, label: `Free shipping on ${OFFER.freeShippingQty}+ boxes` },
  { icon: ShieldCheck, label: "30-day money-back guarantee" },
  { icon: Lock, label: "Secure checkout by Shopify" },
];

export const Hero = () => {
  return (
    <section className={`relative overflow-hidden pt-36 pb-16 md:pt-44 md:pb-24 ${christmasSaleActive() ? "christmas-hero" : ""}`}>
      {/* Background */}
      <div className="absolute inset-0 geometric-pattern" />
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-background" />
      {christmasSaleActive() && (
        <div aria-hidden="true">
          <div className="christmas-snow" />
          <span className="christmas-ornament hidden md:block left-[10%]" />
          <span className="christmas-ornament hidden md:block left-[88%] !h-28" />
        </div>
      )}

      <div className="container mx-auto px-4 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: "easeOut" }}
          className="max-w-3xl mx-auto text-center"
        >
          {/* Logo */}
          <div className="relative inline-block mb-8">
            <div className="absolute -inset-8 bg-gold/10 blur-3xl rounded-full" aria-hidden="true" />
            <img
              src={paradoxLogo}
              alt="Paradox Puzzles"
              className="relative h-28 sm:h-36 md:h-44 w-auto mx-auto"
              // React 18 only passes the lowercase attribute through to the DOM
              {...{ fetchpriority: "high" }}
            />
          </div>

          <p className="kicker mb-4">3D-Printed Puzzle Boxes</p>
          {christmasSaleActive() && (
            <div className="christmas-sale-card rounded-2xl max-w-lg mx-auto mb-8 px-5 py-5 sm:px-8 sm:py-6 relative">
              <p className="flex items-center justify-center gap-2 text-primary font-body text-[11px] sm:text-xs tracking-[0.2em] uppercase font-semibold mb-2">
                <Snowflake className="w-4 h-4" /> A little Christmas magic <Snowflake className="w-4 h-4" />
              </p>
              <p className="font-display text-5xl sm:text-6xl font-bold text-gradient-gold">50% <span className="text-3xl sm:text-4xl">OFF</span></p>
              <p className="font-display text-lg sm:text-xl text-foreground mt-2">Every puzzle. Every gift.</p>
              <p className="font-body text-xs sm:text-sm text-muted-foreground mt-3">Our Christmas sale ends December 25 · Applied at checkout</p>
            </div>
          )}
          <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold leading-tight mb-6">
            The gift they have to <span className="text-gradient-gold">solve first</span>
          </h1>
          <p className="font-body text-lg md:text-xl text-muted-foreground max-w-xl mx-auto mb-8 leading-relaxed">
            Precision-printed puzzle boxes with hidden chambers. Tuck a gift card,
            cash, or a secret note inside — then watch them earn it.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 justify-center mb-10">
            <Button
              asChild
              size="lg"
              className="bg-primary text-primary-foreground hover:bg-gold-light font-body font-semibold text-base px-8 py-6 glow-gold"
            >
              <a href="#collection">{christmasSaleActive() && <Gift className="w-4 h-4 mr-2" />}{christmasSaleActive() ? "Shop Christmas Gifts" : "Shop Puzzle Boxes"}</a>
            </Button>
            <Button
              asChild
              variant="outline"
              size="lg"
              className="border-border hover:border-primary/60 hover:bg-secondary font-body font-semibold text-base px-8 py-6"
            >
              <a href="#about">How They're Made</a>
            </Button>
          </div>

          {/* Trust strip */}
          <ul className="flex flex-col sm:flex-row flex-wrap gap-x-6 gap-y-2 justify-center">
            {TRUST_ITEMS.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-2 text-sm text-muted-foreground font-body justify-center">
                <Icon className="w-4 h-4 text-primary flex-shrink-0" />
                <span>{label}</span>
              </li>
            ))}
          </ul>
        </motion.div>
      </div>
    </section>
  );
};
