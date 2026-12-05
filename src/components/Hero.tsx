import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { ShieldCheck, Truck, Lock, Gift } from "lucide-react";
import { Stars } from "@/components/Rating";
import { useStoreRating } from "@/data/reviews";
import { HOLIDAY, OFFER, holidayBannerActive } from "@/lib/offers";
// Rendered from the real CAD files. Swap for a photo of the lineup when you have one
// (same filename, any size — transparent PNG/WebP looks best on the dark pattern).
import heroLineup from "@/assets/hero-lineup.webp";

const TRUST_ITEMS = [
  { icon: Truck, label: `Free shipping on ${OFFER.freeShippingQty}+ boxes` },
  { icon: ShieldCheck, label: "30-day money-back guarantee" },
  { icon: Lock, label: "Secure checkout by Shopify" },
];

export const Hero = () => {
  const { average, count } = useStoreRating();

  return (
    <section className="relative overflow-hidden pt-32 pb-12 md:pt-40 md:pb-20">
      <div className="absolute inset-0 geometric-pattern" />
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-background" />

      <div className="container mx-auto px-4 relative z-10">
        <div className="grid lg:grid-cols-2 gap-8 lg:gap-12 items-center">
          {/* Copy */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: "easeOut" }}
            className="text-center lg:text-left order-2 lg:order-1"
          >
            {count > 0 && average && (
              <a href="#reviews" className="inline-flex items-center gap-2 mb-5 group">
                <Stars value={average} />
                <span className="font-body text-sm text-muted-foreground group-hover:text-primary transition-colors">
                  {average.toFixed(1)} from {count} review{count !== 1 ? "s" : ""}
                </span>
              </a>
            )}
            <p className="kicker mb-4">3D-Printed Puzzle Boxes</p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold leading-tight mb-5">
              The gift they have to <span className="text-gradient-gold">solve first</span>
            </h1>
            <p className="font-body text-lg md:text-xl text-muted-foreground max-w-xl mx-auto lg:mx-0 mb-7 leading-relaxed">
              Hide cash, a gift card, or a secret note inside a precision-printed puzzle box —
              then watch them twist, slide, and think their way to it.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 justify-center lg:justify-start mb-6">
              <Button
                asChild
                size="lg"
                className="bg-primary text-primary-foreground hover:bg-gold-light font-body font-semibold text-base px-8 py-6 glow-gold"
              >
                <a href="#collection">Shop Puzzle Boxes</a>
              </Button>
              <Button
                asChild
                variant="outline"
                size="lg"
                className="border-primary/40 hover:border-primary hover:bg-secondary font-body font-semibold text-base px-8 py-6"
              >
                <a href="#bundles">Bundle &amp; Save {OFFER.discountPct}%</a>
              </Button>
            </div>

            {holidayBannerActive() && (
              <p className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 mb-6 font-body text-sm text-primary">
                <Gift className="w-4 h-4" />
                Order by {HOLIDAY.label} for Christmas delivery
              </p>
            )}

            <ul className="flex flex-col sm:flex-row flex-wrap gap-x-6 gap-y-2 justify-center lg:justify-start">
              {TRUST_ITEMS.map(({ icon: Icon, label }) => (
                <li key={label} className="flex items-center gap-2 text-sm text-muted-foreground font-body justify-center lg:justify-start">
                  <Icon className="w-4 h-4 text-primary flex-shrink-0" />
                  <span>{label}</span>
                </li>
              ))}
            </ul>
          </motion.div>

          {/* Visual */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, delay: 0.1, ease: "easeOut" }}
            className="order-1 lg:order-2 relative"
          >
            <div className="absolute inset-x-10 inset-y-16 bg-gold/15 blur-3xl rounded-full" aria-hidden="true" />
            <img
              src={heroLineup}
              alt="The Pillar and The Monolith puzzle boxes — The Monolith opened to show the maze mechanism inside"
              className="relative mx-auto w-auto max-h-[230px] sm:max-h-[400px] lg:max-h-[540px] drop-shadow-2xl"
              // React 18 only passes the lowercase attribute through to the DOM
              {...{ fetchpriority: "high" }}
            />
          </motion.div>
        </div>
      </div>
    </section>
  );
};
