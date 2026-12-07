import { describe, expect, it } from "vitest";
import { explodedPlacement, setExplodedTags } from "@/lib/exploded";

describe("exploded-view placement tags", () => {
  it("defaults to second position, visible", () => {
    expect(explodedPlacement("3d-printed, difficulty-3")).toEqual({ position: 1, hidden: false });
    expect(explodedPlacement(null)).toEqual({ position: 1, hidden: false });
  });

  it("reads position and hidden from Shopify tags (string or array, any case)", () => {
    expect(explodedPlacement(["gift", "exploded-pos-0"])).toEqual({ position: 0, hidden: false });
    expect(explodedPlacement("Exploded-Pos-4, difficulty-3")).toEqual({ position: 4, hidden: false });
    expect(explodedPlacement("exploded-hidden")).toEqual({ position: 1, hidden: true });
  });

  it("writes tags without disturbing other tags", () => {
    const tags = "3d-printed, difficulty-3, solve-time-12, exploded-pos-3";
    expect(setExplodedTags(tags, { position: 0, hidden: false })).toBe("3d-printed, difficulty-3, solve-time-12, exploded-pos-0");
    expect(setExplodedTags(tags, { position: 1, hidden: false })).toBe("3d-printed, difficulty-3, solve-time-12");
    expect(setExplodedTags(tags, { position: 2, hidden: true })).toBe("3d-printed, difficulty-3, solve-time-12, exploded-hidden");
  });

  it("round-trips", () => {
    for (const p of [{ position: 0, hidden: false }, { position: 5, hidden: false }, { position: 1, hidden: true }]) {
      expect(explodedPlacement(setExplodedTags("difficulty-2", p))).toEqual(p.hidden ? { position: 1, hidden: true } : p);
    }
  });
});
