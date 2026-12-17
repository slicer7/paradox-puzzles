import type { ShopifyProduct } from "@/lib/shopify";

/** Only unavailable options need a notice; available inventory counts stay private. */
export const ProductStock = ({ product }: {
  product: ShopifyProduct["node"];
}) => {
  const soldOut = product.variants.edges.filter(({ node }) => !node.availableForSale);
  if (!soldOut.length) return null;

  return (
    <ul aria-label={`${product.title} stock`} className="space-y-1 font-body text-base font-semibold text-primary">
      {soldOut.map(({ node: variant }) => (
        <li key={variant.id}>
          {variant.title === "Default Title" ? "This box" : variant.title} is out of stock
        </li>
      ))}
    </ul>
  );
};
