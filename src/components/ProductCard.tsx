import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { ShoppingCart, Loader2, Gift } from "lucide-react";
import { ShopifyProduct } from "@/lib/shopify";
import { useCartStore } from "@/stores/cartStore";
import { formatPrice } from "@/lib/utils";
import { trackAddToCart } from "@/lib/fbq";
import { notifyCartChange } from "@/lib/cartNotice";
import { ProductRating, DifficultyMeter } from "@/components/Rating";
import { getDifficulty, getSolveTime, solveTimeLabel } from "@/lib/difficulty";
import { Clock } from "lucide-react";
import { christmasSaleActive, bundleTotal } from "@/lib/offers";

interface ProductCardProps {
  product: ShopifyProduct;
  index: number;
}

export const ProductCard = ({ product, index }: ProductCardProps) => {
  const addItem = useCartStore(state => state.addItem);
  const isLoading = useCartStore(state => state.isLoading);
  const openCart = useCartStore(state => state.openCart);

  const { node } = product;
  const image = node.images.edges[0]?.node;
  const variant = node.variants.edges[0]?.node;
  const price = node.priceRange.minVariantPrice;
  const difficulty = getDifficulty(node.tags);
  const solveTime = getSolveTime(node.tags);

  const handleAddToCart = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!variant) return;

    const result = await addItem({
      product,
      variantId: variant.id,
      variantTitle: variant.title,
      price: variant.price,
      quantity: 1,
      selectedOptions: variant.selectedOptions || []
    });

    notifyCartChange([result]);
    if (result.confirmed === 0) return;

    trackAddToCart({
      id: variant.id,
      name: node.title,
      price: variant.price.amount,
      currency: variant.price.currencyCode,
      quantity: 1,
    });

    openCart();
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.5, delay: index * 0.08 }}
    >
      <Link to={`/product/${node.handle}`} className="group block">
        <div className="relative overflow-hidden rounded-xl bg-card border border-border/50 transition-all duration-300 group-hover:border-primary/50 group-hover:glow-gold-subtle">
          {/* Image */}
          {christmasSaleActive() && (
            <span className="christmas-ribbon absolute top-3 left-3 z-10 inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-body text-xs font-semibold shadow-lg">
              <Gift className="w-3.5 h-3.5" /> Christmas · 50% off
            </span>
          )}
          <div className="aspect-[4/5] overflow-hidden bg-muted">
            {image ? (
              <img
                src={image.url}
                alt={image.altText || node.title}
                loading="lazy"
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                No image
              </div>
            )}
          </div>

          {/* Content */}
          <div className="p-4 sm:p-5 space-y-3">
            <h3 className="font-display text-lg font-semibold text-foreground group-hover:text-primary transition-colors line-clamp-1">
              {node.title}
            </h3>

            <ProductRating handle={node.handle} />
            {(difficulty || solveTime) && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                {difficulty && <DifficultyMeter value={difficulty} />}
                {solveTime && (
                  <span className="inline-flex items-center gap-1 font-body text-sm text-muted-foreground">
                    <Clock className="w-3.5 h-3.5 text-primary" />
                    {solveTimeLabel(solveTime)}
                  </span>
                )}
              </div>
            )}

            <p className="font-body text-sm text-muted-foreground line-clamp-2 leading-relaxed">
              {node.description || "A mysterious puzzle awaits..."}
            </p>

            <div className="flex items-center justify-between pt-2">
              <span className="font-display text-xl font-bold text-primary">
                {christmasSaleActive() && <span className="block font-body text-sm text-muted-foreground line-through">{formatPrice(price.amount, price.currencyCode)}</span>}
                {formatPrice(bundleTotal(Number(price.amount), 1).total, price.currencyCode)}
              </span>

              <Button
                size="sm"
                onClick={handleAddToCart}
                disabled={isLoading || !variant}
                className="bg-primary text-primary-foreground hover:bg-gold-light font-body font-semibold h-10 px-4"
                aria-label={`Add ${node.title} to cart`}
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <ShoppingCart className="w-4 h-4 mr-2" />
                    Add
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </Link>
    </motion.div>
  );
};
