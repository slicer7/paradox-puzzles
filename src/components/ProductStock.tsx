import type { ShopifyProduct } from "@/lib/shopify";
import { stockLabel } from "@/lib/stock";

/** Stock is Shopify's available-to-sell inventory, not its physical on-hand total. */
export const ProductStock = ({ product, selectedVariantId }: {
  product: ShopifyProduct["node"];
  selectedVariantId?: string;
}) => (
  <ul aria-label={`${product.title} stock`} className="flex flex-wrap gap-x-4 gap-y-1 font-body text-sm">
    {product.variants.edges.map(({ node: variant }) => (
      <li key={variant.id} className={variant.availableForSale ? "text-primary" : "text-muted-foreground"}>
        <span className={selectedVariantId === variant.id ? "font-semibold" : undefined}>
          {variant.title !== "Default Title" && `${variant.title}: `}{stockLabel(variant)}
        </span>
      </li>
    ))}
  </ul>
);