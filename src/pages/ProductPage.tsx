import { useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { useEffect } from "react";
import { fetchProductByHandle } from "@/lib/shopify";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { ReviewsSection } from "@/components/ReviewsSection";
import { MediaGallery, SolutionVideo, productMedia } from "@/components/MediaGallery";
import { BundlePicker, BundleStickyBar, useBundle } from "@/components/BundlePicker";
import { DifficultyLadder } from "@/components/DifficultyLadder";
import { ProductRating, DifficultyMeter } from "@/components/Rating";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { ArrowLeft, Loader2, ShieldCheck, Lock, Clock, Gift, Package } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import { trackViewContent } from "@/lib/fbq";
import { getDifficulty, getSolveTime, solveTimeLabel } from "@/lib/difficulty";
import { HOLIDAY, holidayBannerActive } from "@/lib/offers";
import { useProducts } from "@/hooks/useProducts";
import { getAverageRating, reviewsForProduct, useAllReviews } from "@/data/reviews";
import type { ShopifyProduct } from "@/lib/shopify";

const ProductPage = () => {
  const { handle } = useParams<{ handle: string }>();

  const { data: product, isLoading: productLoading, error } = useQuery({
    queryKey: ["product", handle],
    queryFn: () => fetchProductByHandle(handle!),
    enabled: !!handle,
    staleTime: 30_000,
    refetchInterval: 30_000,
  });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [handle]);

  useEffect(() => {
    const variant = product?.variants.edges[0]?.node;
    if (!product || !variant) return;
    trackViewContent({ id: variant.id, name: product.title, price: variant.price.amount, currency: variant.price.currencyCode });
  }, [product]);

  if (productLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="pt-32 container mx-auto px-4 text-center py-20">
          <h1 className="font-display text-3xl text-foreground mb-4">Product not found</h1>
          <Link to="/" className="text-primary hover:text-gold-light transition-colors font-body">
            Return to home
          </Link>
        </div>
        <Footer />
      </div>
    );
  }

  return <ProductView product={product} />;
};

const ProductView = ({ product }: { product: ShopifyProduct["node"] }) => {
  const { data: allProducts = [] } = useProducts();
  const bundle = useBundle(product, allProducts);
  const { reviews } = useAllReviews();
  const { gallery, solution } = productMedia(product);
  const difficulty = getDifficulty(product.tags);
  const solveTime = getSolveTime(product.tags);
  const price = product.priceRange.minVariantPrice;
  const mine = reviewsForProduct(reviews, product.handle);
  const avg = getAverageRating(mine);

  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: product.description,
    image: product.images.edges.map((img) => img.node.url),
    brand: { "@type": "Brand", name: "Paradox Puzzles" },
    offers: {
      "@type": "Offer",
      priceCurrency: price.currencyCode,
      price: parseFloat(price.amount).toFixed(2),
      availability: product.variants.edges.some((v) => v.node.availableForSale)
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
    },
    ...(avg !== null
      ? { aggregateRating: { "@type": "AggregateRating", ratingValue: avg.toFixed(1), reviewCount: mine.length } }
      : {}),
  };

  return (
    <div className="min-h-screen bg-background">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }} />
      <Header />

      <main className="pt-32 pb-28 lg:pb-16">
        <div className="container mx-auto px-4">
          <Link
            to="/#collection"
            className="inline-flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors mb-6 font-body text-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            All puzzle boxes
          </Link>

          <div className="grid lg:grid-cols-2 gap-8 lg:gap-14">
            <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.6 }}>
              <div className="lg:sticky lg:top-28">
                <MediaGallery key={product.handle} items={gallery} />
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="space-y-6"
            >
              <div>
                <h1 className="font-display text-4xl md:text-5xl font-bold text-gradient-gold mb-2">{product.title}</h1>
                <ProductRating handle={product.handle} size="md" className="mb-3" />
                <p className="font-display text-2xl font-bold text-foreground">
                  {formatPrice(price.amount, price.currencyCode)}
                </p>
              </div>

              {(difficulty || solveTime || solution) && (
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border border-border/60 bg-card px-4 py-3">
                  {difficulty && (
                    <div className="flex items-center gap-3">
                      <span className="kicker text-[11px]">Difficulty</span>
                      <DifficultyMeter value={difficulty} />
                    </div>
                  )}
                  {solveTime && (
                    <span className="inline-flex items-center gap-1.5 font-body text-sm text-muted-foreground">
                      <Clock className="w-4 h-4 text-primary" />
                      Typical solve {solveTimeLabel(solveTime)}
                    </span>
                  )}
                  <span className="ml-auto flex items-center gap-3">
                    {allProducts.length > 1 && (
                      <a href="#compare" className="font-body text-xs text-primary hover:underline">
                        Compare boxes
                      </a>
                    )}
                    {solution && (
                      <a href="#solution" className="font-body text-xs text-primary hover:underline">
                        Solution video
                      </a>
                    )}
                  </span>
                </div>
              )}

              <p className="font-body text-base md:text-lg text-muted-foreground leading-relaxed">
                {product.description ||
                  "A mysterious puzzle awaits discovery. Each box is crafted with precision and designed to challenge even the most seasoned puzzle enthusiasts."}
              </p>

              <BundlePicker bundle={bundle} product={product} allProducts={allProducts} />

              <ul className="space-y-2.5 rounded-xl border border-border/60 bg-card p-4">
                {holidayBannerActive() && (
                  <li className="flex items-center gap-2.5 text-sm text-primary font-body font-medium">
                    <Gift className="w-4 h-4 flex-shrink-0" />
                    Order by {HOLIDAY.label} for Christmas delivery
                  </li>
                )}
                <li className="flex items-center gap-2.5 text-sm text-muted-foreground font-body">
                  <Package className="w-4 h-4 text-primary flex-shrink-0" />
                  {product.variants.edges.some((v) => v.node.availableForSale)
                    ? "Usually ships the same or next business day"
                    : "Currently sold out"}
                </li>
                <li className="flex items-center gap-2.5 text-sm text-muted-foreground font-body">
                  <ShieldCheck className="w-4 h-4 text-primary flex-shrink-0" />
                  30-day money-back guarantee
                </li>
                <li className="flex items-center gap-2.5 text-sm text-muted-foreground font-body">
                  <Lock className="w-4 h-4 text-primary flex-shrink-0" />
                  Secure checkout powered by Shopify
                </li>
              </ul>

              <Accordion type="single" collapsible className="w-full">
                <AccordionItem value="shipping">
                  <AccordionTrigger className="font-body text-base font-medium hover:text-primary hover:no-underline">
                    Shipping &amp; returns
                  </AccordionTrigger>
                  <AccordionContent className="font-body text-muted-foreground leading-relaxed">
                    We keep boxes in stock, so most orders ship the same or next business day (it can take a little
                    longer during very busy periods). US delivery typically takes 3–5 days after that. Orders of 2 or
                    more boxes ship free; single-box shipping is calculated at checkout. Unopened boxes can be returned within 30 days, and anything that arrives damaged is
                    replaced or refunded — see our{" "}
                    <Link to="/policies/shipping-returns" className="text-primary hover:text-gold-light">
                      full policy
                    </Link>
                    .
                  </AccordionContent>
                </AccordionItem>
                <AccordionItem value="materials">
                  <AccordionTrigger className="font-body text-base font-medium hover:text-primary hover:no-underline">
                    Materials &amp; care
                  </AccordionTrigger>
                  <AccordionContent className="font-body text-muted-foreground leading-relaxed">
                    Printed in durable PLA plastic with precise tolerances, so every mechanism moves smoothly. Keep away
                    from prolonged direct sunlight and heat (like a hot car) to preserve the finish. Contains small parts
                    — not for children under 3.
                  </AccordionContent>
                </AccordionItem>
                <AccordionItem value="maker">
                  <AccordionTrigger className="font-body text-base font-medium hover:text-primary hover:no-underline">
                    Who makes these?
                  </AccordionTrigger>
                  <AccordionContent className="font-body text-muted-foreground leading-relaxed">
                    Every Paradox puzzle is an original design — modeled, printed, and solve-tested in our own workshop,
                    not resold from a catalog.{" "}
                    <a href="/#about" className="text-primary hover:text-gold-light">
                      Read our story
                    </a>
                    .
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </motion.div>
          </div>

          {allProducts.length > 1 && (
            <section id="compare" className="mt-16 max-w-3xl mx-auto scroll-mt-28">
              <DifficultyLadder products={allProducts} highlightHandle={product.handle} />
            </section>
          )}

          {solution && (
            <section id="solution" className="mt-16 max-w-3xl mx-auto scroll-mt-28">
              <h2 className="font-display text-3xl font-bold text-foreground mb-1">Stuck? Watch the solution</h2>
              <p className="font-body text-sm text-muted-foreground mb-4">
                The full walkthrough for {product.title}. Spoiler warning — save it for when you've truly given up.
              </p>
              <SolutionVideo item={solution} title={product.title} />
            </section>
          )}

          <ReviewsSection productHandle={product.handle} productTitle={product.title} />
        </div>
      </main>

      <BundleStickyBar bundle={bundle} />
      <Footer />
    </div>
  );
};

export default ProductPage;
