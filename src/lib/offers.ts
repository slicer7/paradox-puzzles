/**
 * Store-wide bundle offer. These numbers are DISPLAY ONLY — the actual discount is
 * applied by the Shopify automatic discounts (see README "Bundle discounts").
 * Keep the two in sync if you change the deal.
 */
export const OFFER = {
  freeShippingQty: 2,
  discountQty: 3,
  discountPct: 10,
} as const;

/** Christmas sale ends at the end of Christmas Day, US Eastern time. */
export const CHRISTMAS_SALE = {
  discountPct: 50,
  code: "CHRISTMAS50",
  startsAt: new Date("2026-12-14T04:02:00Z"),
  endsAt: new Date("2026-12-25T23:59:59-05:00"),
} as const;

export function christmasSaleActive(now = new Date()): boolean {
  return now >= CHRISTMAS_SALE.startsAt && now <= CHRISTMAS_SALE.endsAt;
}

/** The largest displayed tier also allows customers to choose more boxes. */
export function bundleQuantityTiers(now = new Date()): number[] {
  return christmasSaleActive(now) ? [1, 2] : [1, 2, 3];
}

export function offerDescription(now = new Date()): string {
  return christmasSaleActive(now)
    ? "Limited time: 50% off everything through Christmas"
    : `Free shipping on ${OFFER.freeShippingQty}+ boxes · ${OFFER.discountPct}% off ${OFFER.discountQty}+ — mix & match`;
}

/** Christmas delivery cutoff. The banner hides itself once this has passed. */
export const HOLIDAY = {
  cutoff: new Date("2026-12-17T23:59:59-05:00"),
  label: "Dec 17",
  showFrom: new Date("2026-11-01T00:00:00-05:00"),
} as const;

export function holidayBannerActive(now = new Date()): boolean {
  return now >= HOLIDAY.showFrom && now <= HOLIDAY.cutoff;
}

export interface Tier {
  freeShipping: boolean;
  discountPct: number;
}

export function tierFor(qty: number, now = new Date()): Tier {
  return {
    freeShipping: qty >= OFFER.freeShippingQty,
    discountPct: qty > 0 && christmasSaleActive(now) ? CHRISTMAS_SALE.discountPct : qty >= OFFER.discountQty ? OFFER.discountPct : 0,
  };
}

/** "Add 1 more box for free shipping" style nudge, or null once the best tier is reached. */
export function nextTierNudge(qty: number): string | null {
  if (qty < OFFER.freeShippingQty) {
    const n = OFFER.freeShippingQty - qty;
    return `Add ${n} more box${n > 1 ? "es" : ""} to unlock free shipping`;
  }
  if (christmasSaleActive()) return null;
  if (qty < OFFER.discountQty) {
    const n = OFFER.discountQty - qty;
    return `Add ${n} more box${n > 1 ? "es" : ""} to save ${OFFER.discountPct}%`;
  }
  return null;
}

/** Estimated price after the bundle discount (before shipping/tax). */
export function bundleTotal(subtotal: number, qty: number, now = new Date()): { discount: number; total: number } {
  const pct = tierFor(qty, now).discountPct;
  const discount = Math.round(subtotal * pct) / 100;
  return { discount, total: Math.round((subtotal - discount) * 100) / 100 };
}
