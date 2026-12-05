import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { LazyVideo } from "./LazyVideo";

// Exploded-view renders made from the real CAD files (public/videos).
// Add a new box here when its render exists.
const EXPLODED = [
  { handle: "the-pillar", title: "The Pillar", parts: 8 },
  { handle: "the-monolith", title: "The Monolith", parts: 8 },
];

export const InsideLook = () => (
  <section className="py-16 md:py-24 bg-background">
    <div className="container mx-auto px-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.6 }}
        className="text-center mb-10 md:mb-14"
      >
        <p className="kicker mb-3">See Inside</p>
        <h2 className="font-display text-3xl md:text-5xl font-bold text-gradient-gold mb-4">
          Engineered, not just printed
        </h2>
        <p className="font-body text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
          Hidden mazes, threaded locks, and secret keys — every box is a real mechanism
          designed from scratch. Here's what's waiting under the surface.
        </p>
      </motion.div>

      <div className="grid grid-cols-2 gap-3 sm:gap-6 max-w-3xl mx-auto">
        {EXPLODED.map(({ handle, title, parts }, i) => (
          <motion.div
            key={handle}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: i * 0.1 }}
          >
            <Link to={`/product/${handle}`} className="group block">
              <div className="rounded-2xl overflow-hidden border border-border/60 bg-card group-hover:border-primary/60 transition-colors">
                <LazyVideo
                  src={`/videos/${handle}-exploded.mp4`}
                  poster={`/videos/${handle}-exploded-poster.webp`}
                  label={`Exploded view of ${title} showing its ${parts} parts`}
                  className="w-full aspect-[4/5] object-cover"
                />
              </div>
              <p className="mt-3 text-center font-display text-base sm:text-lg font-semibold text-foreground group-hover:text-primary transition-colors">
                {title}
              </p>
              <p className="text-center font-body text-xs sm:text-sm text-muted-foreground">{parts} interlocking parts</p>
            </Link>
          </motion.div>
        ))}
      </div>
    </div>
  </section>
);
