/** Unknown inventory is not zero: never fabricate a count when Shopify withholds it. */
export function stockLabel(variant: { availableForSale: boolean; quantityAvailable?: number | null }): string {
  if (!variant.availableForSale) return "Sold out";
  if (typeof variant.quantityAvailable === "number" && variant.quantityAvailable > 0) {
    return `${variant.quantityAvailable} in stock`;
  }
  return "In stock";
}