import { useState } from "react";
import { motion } from "framer-motion";
import { Star, PenLine, ShieldCheck, Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useProducts } from "@/hooks/useProducts";
import { getAverageRating, reviewsForProduct, useAllReviews, type Review } from "@/data/reviews";
import { Stars } from "@/components/Rating";
import { cn } from "@/lib/utils";

/** One review with the boxes it covers. Shared by product pages and the homepage. */
export const ReviewCard = ({ review, titles }: { review: Review; titles: Record<string, string> }) => (
  <li className="rounded-xl border border-border/60 bg-card p-5 sm:p-6 list-none">
    <div className="flex items-center justify-between gap-4 mb-2">
      <Stars value={review.rating} />
      <span className="font-body text-xs text-muted-foreground">
        {new Date(review.date).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" })}
      </span>
    </div>
    {review.title && <h3 className="font-body font-semibold text-foreground mb-1">{review.title}</h3>}
    <p className="font-body text-sm text-muted-foreground leading-relaxed mb-3 whitespace-pre-line">{review.text}</p>
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <p className="font-body text-sm text-foreground font-medium">— {review.name}</p>
      <div className="flex flex-wrap gap-1.5">
        {review.productHandles.map((h) => (
          <span
            key={h}
            className="rounded-full border border-primary/30 bg-primary/5 px-2 py-0.5 font-body text-[11px] text-primary"
          >
            Reviewed: {titles[h] ?? h}
          </span>
        ))}
      </div>
    </div>
  </li>
);

const WriteReviewDialog = ({ currentHandle }: { currentHandle: string }) => {
  const { data: products } = useProducts();
  const [open, setOpen] = useState(false);
  const [boxes, setBoxes] = useState<string[]>([currentHandle]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const toggleBox = (handle: string) =>
    setBoxes((prev) => (prev.includes(handle) ? prev.filter((h) => h !== handle) : [...prev, handle]));

  const titleOf = (h: string) => products?.find((p) => p.node.handle === h)?.node.title ?? h;

  const handleSubmit = async () => {
    if (!text.trim() || boxes.length === 0) return;
    setSubmitting(true);
    try {
      const { error } = await supabase.functions.invoke("submit-review", {
        body: {
          productHandle: boxes[0],
          productTitle: titleOf(boxes[0]),
          productHandles: boxes,
          productTitles: boxes.map(titleOf),
          reviewerName: name.trim(),
          reviewerEmail: email.trim(),
          rating,
          title: title.trim(),
          text: text.trim(),
          siteOrigin: window.location.origin,
        },
      });
      if (error) throw error;
      toast.success("Thanks — your review was sent!", { description: "We'll read it and publish it soon." });
      setOpen(false);
      setName("");
      setEmail("");
      setTitle("");
      setText("");
      setRating(5);
      setBoxes([currentHandle]);
    } catch (err) {
      console.error("Review submit failed", err);
      toast.error("Couldn't send review", { description: "Please try again in a moment." });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="border-border hover:border-primary/60 font-body font-medium">
          <PenLine className="w-4 h-4 mr-2" />
          Write a review
        </Button>
      </DialogTrigger>
      <DialogContent className="bg-card border-border sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display">Write a review</DialogTitle>
          <DialogDescription className="font-body">
            We read every review and publish the genuine ones on the site.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label className="font-body">Which box(es) did you get?</Label>
            <div className="flex flex-wrap gap-2">
              {(products ?? []).map(({ node }) => {
                const on = boxes.includes(node.handle);
                const img = node.images.edges[0]?.node;
                return (
                  <button
                    key={node.handle}
                    type="button"
                    onClick={() => toggleBox(node.handle)}
                    aria-pressed={on}
                    className={cn(
                      "inline-flex items-center gap-2 rounded-full border pl-1 pr-3 py-1 font-body text-sm transition-colors",
                      on ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:border-primary/50",
                    )}
                  >
                    {img && <img src={img.url} alt="" className="w-7 h-7 rounded-full object-cover" />}
                    {node.title}
                    {on && <Check className="w-3.5 h-3.5" />}
                  </button>
                );
              })}
            </div>
            {boxes.length === 0 && <p className="font-body text-xs text-destructive">Pick at least one box.</p>}
          </div>

          <div className="space-y-2">
            <Label className="font-body">Your rating</Label>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((i) => (
                <button key={i} type="button" onClick={() => setRating(i)} aria-label={`${i} star${i > 1 ? "s" : ""}`} className="p-1">
                  <Star
                    className={cn(
                      "w-6 h-6 transition-colors",
                      i <= rating ? "fill-primary text-primary" : "text-muted-foreground/40 hover:text-primary/60",
                    )}
                  />
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="review-name" className="font-body">Your name</Label>
              <Input id="review-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Jane D." className="bg-input border-border font-body" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="review-email" className="font-body">Email (optional)</Label>
              <Input id="review-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="bg-input border-border font-body" />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="review-title" className="font-body">Title (optional)</Label>
            <Input id="review-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Best gift ever" className="bg-input border-border font-body" />
          </div>

          <div className="space-y-2">
            <Label htmlFor="review-text" className="font-body">Your review</Label>
            <Textarea
              id="review-text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="How was the puzzle? Who did you gift it to?"
              rows={4}
              className="bg-input border-border font-body"
            />
          </div>
        </div>

        <DialogFooter>
          <Button
            onClick={handleSubmit}
            disabled={!text.trim() || boxes.length === 0 || submitting}
            className="bg-primary text-primary-foreground hover:bg-gold-light font-body font-semibold w-full sm:w-auto"
          >
            {submitting ? "Sending…" : "Send review"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

/** Product-page reviews: every review in the store, filterable to this box. */
export const ReviewsSection = ({ productHandle, productTitle }: { productHandle: string; productTitle: string }) => {
  const { reviews: all } = useAllReviews();
  const { data: products } = useProducts();
  const [filter, setFilter] = useState<"all" | "this">("all");
  const titles = Object.fromEntries((products ?? []).map((p) => [p.node.handle, p.node.title]));
  const mine = reviewsForProduct(all, productHandle);
  const shown = filter === "all" ? all : mine;
  const storeAverage = getAverageRating(all);
  const myAverage = getAverageRating(mine);

  return (
    <motion.section
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.6 }}
      className="mt-16 max-w-3xl mx-auto"
      aria-labelledby="reviews-heading"
      id="reviews"
    >
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-6">
        <div>
          <h2 id="reviews-heading" className="font-display text-3xl font-bold text-foreground">
            Customer Reviews
          </h2>
          {storeAverage !== null && (
            <div className="mt-2 space-y-1">
              <div className="flex items-center gap-2">
                <Stars value={storeAverage} />
                <span className="font-body text-sm text-muted-foreground">
                  {storeAverage.toFixed(1)} across all boxes · {all.length} review{all.length !== 1 ? "s" : ""}
                </span>
              </div>
              {myAverage !== null && (
                <p className="font-body text-sm text-muted-foreground">
                  {productTitle}: {myAverage.toFixed(1)} from {mine.length}
                </p>
              )}
            </div>
          )}
        </div>
        <WriteReviewDialog currentHandle={productHandle} />
      </div>

      {all.length > 0 && (
        <div className="inline-flex rounded-lg border border-border/60 bg-card p-1 mb-6" role="tablist">
          {(
            [
              ["all", `All boxes (${all.length})`],
              ["this", `${productTitle} (${mine.length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              role="tab"
              aria-selected={filter === key}
              onClick={() => setFilter(key)}
              className={cn(
                "rounded-md px-3 py-1.5 font-body text-sm transition-colors",
                filter === key ? "bg-primary text-primary-foreground font-semibold" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {shown.length === 0 ? (
        <div className="rounded-xl border border-border/60 bg-card p-8 text-center">
          <p className="font-body text-foreground font-medium mb-2">
            {all.length === 0 ? "No reviews yet — be the first." : `No reviews for ${productTitle} yet.`}
          </p>
          <p className="font-body text-sm text-muted-foreground max-w-md mx-auto leading-relaxed mb-4">
            We're a new workshop and every review helps. Solved it? Gifted it? Tell us how it went.
          </p>
          <p className="inline-flex items-center gap-2 font-body text-sm text-muted-foreground">
            <ShieldCheck className="w-4 h-4 text-primary" />
            Every purchase is covered by our 30-day money-back guarantee.
          </p>
        </div>
      ) : (
        <ul className="space-y-4">
          {shown.map((review) => (
            <ReviewCard key={review.id} review={review} titles={titles} />
          ))}
        </ul>
      )}
    </motion.section>
  );
};
