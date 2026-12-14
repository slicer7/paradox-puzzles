import { motion } from "framer-motion";
import { ProductCard } from "./ProductCard";
import { DifficultyLadder } from "./DifficultyLadder";
import { useProducts } from "@/hooks/useProducts";
import { Loader2, Package } from "lucide-react";
import { OFFER, christmasSaleActive, offerDescription } from "@/lib/offers";

export const ProductGrid = () => {
  const { data: products, isLoading, error } = useProducts();

  return (
    <section id="collection" className="py-16 md:py-24 bg-background geometric-pattern scroll-mt-24">
      <div className="container mx-auto px-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center mb-10 md:mb-14"
        >
          <p className="kicker mb-3">The Collection</p>
          <h2 className="font-display text-4xl md:text-5xl font-bold text-gradient-gold mb-4">Puzzle Boxes</h2>
          <p className="font-body text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            {christmasSaleActive() ? offerDescription() : `Pick by difficulty, mix and match — ${OFFER.freeShippingQty} boxes ship free and ${OFFER.discountQty}+ save ${OFFER.discountPct}%.`}
          </p>
        </motion.div>

        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : error ? (
          <div className="text-center py-20 text-destructive">Failed to load products. Please try again.</div>
        ) : products && products.length > 0 ? (
          <>
            <div className="flex flex-wrap justify-center gap-6">
              {products.map((product, index) => (
                <div key={product.node.id} className="w-full sm:w-[300px] lg:w-[320px]">
                  <ProductCard product={product} index={index} />
                </div>
              ))}
            </div>
            {products.length > 1 && <DifficultyLadder products={products} className="mt-10 max-w-3xl mx-auto" />}
          </>
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col items-center justify-center py-20 text-center"
          >
            <Package className="w-16 h-16 text-muted-foreground mb-6" />
            <h3 className="font-display text-2xl font-semibold text-foreground mb-2">New puzzles coming soon</h3>
          </motion.div>
        )}
      </div>
    </section>
  );
};
