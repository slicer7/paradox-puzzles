import { describe, expect, it } from "vitest";
import { bundleTotal, christmasSaleActive, holidayBannerActive, tierFor, bundleQuantityTiers } from "./offers";

const duringSale = new Date("2026-12-14T12:00:00-05:00");

describe("Christmas promotion", () => {
  it("shows only single and 2+ quantity tiers during Christmas", () => {
    expect(bundleQuantityTiers(duringSale)).toEqual([1, 2]);
    expect(bundleQuantityTiers(new Date("2026-12-25T23:59:59-05:00"))).toEqual([1, 2]);
  });
  it("restores the separate 3+ quantity tier after Christmas", () => {
    expect(bundleQuantityTiers(new Date("2026-12-26T00:00:00-05:00"))).toEqual([1, 2, 3]);
  });
  it("takes 50% off everything, including a single box", () => {
    expect(bundleTotal(20, 1, duringSale)).toEqual({ discount: 10, total: 10 });
    expect(bundleTotal(60, 3, duringSale)).toEqual({ discount: 30, total: 30 });
  });
  it("runs through Christmas Day and expires immediately afterwards", () => {
    expect(christmasSaleActive(new Date("2026-12-25T23:59:59-05:00"))).toBe(true);
    expect(christmasSaleActive(new Date("2026-12-26T00:00:00-05:00"))).toBe(false);
    expect(christmasSaleActive(new Date("2026-12-14T04:01:59Z"))).toBe(false);
    expect(tierFor(3, new Date("2026-12-26T00:00:00-05:00")).discountPct).toBe(10);
  });
  it("ends the Christmas delivery banner after December 17", () => {
    expect(holidayBannerActive(new Date("2026-12-17T23:59:59-05:00"))).toBe(true);
    expect(holidayBannerActive(new Date("2026-12-18T00:00:00-05:00"))).toBe(false);
  });
  it("does not give single-box orders free shipping during the sale", () => {
    expect(tierFor(1, duringSale)).toEqual({ freeShipping: false, discountPct: 50 });
    expect(tierFor(2, duringSale)).toEqual({ freeShipping: true, discountPct: 50 });
  });
});