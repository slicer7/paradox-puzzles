import { motion } from "framer-motion";
import { ShieldCheck } from "lucide-react";
import { useProducts } from "@/hooks/useProducts";
import { useAllReviews, getAverageRating } from "@/data/reviews";
import { Stars } from "@/components/Rating";
import { ReviewCard } from "@/components/ReviewsSection";

/** Store-wide reviews on the homepage (newest first). */
export const HomeReviews = () => {
  const { reviews } = useAllReviews();
  const { data: products } = useProducts();
  const titles = Object.fromEntries((products ?? []).map((p) => [p.node.handle, p.node.title]));
  const average = getAverageRating(reviews);

  return (
    <section id="reviews" className="py-16 md:py-24 bg-background scroll-mt-24">
      <div className="container mx-auto px-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mb-10"
        >
          <p className="kicker mb-3">Reviews</p>
          <h2 className="font-display text-3xl md:text-5xl font-bold text-gradient-gold mb-4">
            What solvers say
          </h2>
          {average !== null && (
            <div className="inline-flex items-center gap-2">
              <Stars value={average} size="md" />
              <span className="font-body text-muted-foreground">
                {average.toFixed(1)} out of 5 · {reviews.length} review{reviews.length !== 1 ? "s" : ""}
              </span>
            </div>
          )}
        </motion.div>

        {reviews.length === 0 ? (
          <div className="max-w-xl mx-auto rounded-2xl border border-border/60 bg-card p-8 text-center">
            <p className="font-body text-foreground font-medium mb-2">We're a new workshop — reviews are on the way.</p>
            <p className="font-body text-sm text-muted-foreground mb-4">
              Already solved one? Leave a review on its product page.
            </p>
            <p className="inline-flex items-center gap-2 font-body text-sm text-muted-foreground">
              <ShieldCheck className="w-4 h-4 text-primary" />
              Every order is covered by our 30-day money-back guarantee.
            </p>
          </div>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 max-w-6xl mx-auto">
            {reviews.slice(0, 6).map((r) => (
              <ReviewCard key={r.id} review={r} titles={titles} />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
};
