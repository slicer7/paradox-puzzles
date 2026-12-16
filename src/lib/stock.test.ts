import { describe, expect, it } from "vitest";
import { stockLabel } from "./stock";

describe("Shopify stock labels", () => {
  it("shows the available count for each variant", () => {
    expect(stockLabel({ availableForSale: true, quantityAvailable: 7 })).toBe("7 in stock");
    expect(stockLabel({ availableForSale: true, quantityAvailable: 1 })).toBe("1 in stock");
  });
  it("shows sold out when Shopify prevents selling", () => {
    expect(stockLabel({ availableForSale: false, quantityAvailable: 0 })).toBe("Sold out");
  });
  it("never turns an unknown count into zero", () => {
    expect(stockLabel({ availableForSale: true, quantityAvailable: null })).toBe("In stock");
    expect(stockLabel({ availableForSale: true })).toBe("In stock");
  });
  it("does not claim sold out when Shopify allows backorders", () => {
    expect(stockLabel({ availableForSale: true, quantityAvailable: -2 })).toBe("In stock");
  });
});