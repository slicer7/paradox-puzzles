import { motion } from "framer-motion";
import { Boxes, Gift, PartyPopper } from "lucide-react";

const STEPS = [
  {
    icon: Boxes,
    title: "Pick a puzzle",
    text: "Choose by difficulty — from a satisfying 10-minute solve to a real brain-bender.",
  },
  {
    icon: Gift,
    title: "Hide the gift inside",
    text: "Cash, a gift card, concert tickets, jewelry, or a note. The hidden chamber keeps it secret.",
  },
  {
    icon: PartyPopper,
    title: "Watch them earn it",
    text: "Twisting, sliding, and the moment it finally clicks open — that's the best part of the gift.",
  },
];

export const HowItWorks = () => (
  <section className="py-16 md:py-20 bg-secondary/20 border-y border-border/40">
    <div className="container mx-auto px-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.6 }}
        className="text-center mb-10"
      >
        <p className="kicker mb-3">How It Works</p>
        <h2 className="font-display text-3xl md:text-4xl font-bold text-foreground">
          Turn any gift into a challenge
        </h2>
      </motion.div>

      <ol className="grid gap-6 md:grid-cols-3 max-w-5xl mx-auto">
        {STEPS.map(({ icon: Icon, title, text }, i) => (
          <motion.li
            key={title}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: i * 0.1 }}
            className="flex md:flex-col items-start md:items-center gap-4 md:text-center"
          >
            <div className="relative flex-shrink-0">
              <div className="w-14 h-14 rounded-2xl bg-primary/10 border border-primary/30 flex items-center justify-center">
                <Icon className="w-6 h-6 text-primary" />
              </div>
              <span className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-primary text-primary-foreground font-body text-xs font-bold flex items-center justify-center">
                {i + 1}
              </span>
            </div>
            <div>
              <h3 className="font-display text-xl font-semibold text-foreground mb-1">{title}</h3>
              <p className="font-body text-sm text-muted-foreground leading-relaxed">{text}</p>
            </div>
          </motion.li>
        ))}
      </ol>
    </div>
  </section>
);
