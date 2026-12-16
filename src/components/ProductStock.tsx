import type { ShopifyProduct } from "@/lib/shopify";
import { stockLabel } from "@/lib/stock";
import { cn } from "@/lib/utils";

/** Stock is Shopify's available-to-sell inventory, not its physical on-hand total. */
export const ProductStock = ({ product, selectedVariantId }: {
  product: ShopifyProduct["node"];
  selectedVariantId?: string;
}) => (
  <ul aria-label={`${product.title} stock`} className="flex flex-wrap gap-2 font-body">
    {product.variants.edges.map(({ node: variant }) => {
      const available = variant.availableForSale;
      return (
        <li
          key={variant.id}
          className={cn(
            "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-base leading-tight",
            available
              ? "border-primary/50 bg-primary/10 text-foreground"
              : "border-border bg-muted/40 text-muted-foreground",
            selectedVariantId === variant.id && "ring-1 ring-primary ring-offset-1 ring-offset-background",
          )}
        >
          <span
            aria-hidden="true"
            className={cn("h-2 w-2 shrink-0 rounded-full", available ? "bg-primary" : "bg-muted-foreground/60")}
          />
          {variant.title !== "Default Title" && <span>{variant.title}</span>}
          <span className={cn("font-semibold", available ? "text-primary" : "line-through")}>
            {stockLabel(variant)}
          </span>
        </li>
      );
    })}
  </ul>
);
