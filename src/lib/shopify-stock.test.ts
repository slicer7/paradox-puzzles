import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchProducts } from "./shopify";

vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));
afterEach(() => vi.unstubAllGlobals());

describe("Storefront inventory access", () => {
  it("keeps product counts when Shopify grants inventory access", async () => {
    const edges = [{ node: { title: "Box", variants: { edges: [{ node: { quantityAvailable: 4 } }] } } }];
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ data: { products: { edges } } }) });
    vi.stubGlobal("fetch", fetchMock);
    expect(await fetchProducts()).toEqual(edges);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).query).toContain("quantityAvailable");
  });
  it("retries without counts when Shopify denies inventory access", async () => {
    const edges = [{ node: { title: "Box" } }];
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ errors: [{ extensions: { code: "ACCESS_DENIED" }, path: ["products", "quantityAvailable"] }] }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { products: { edges } } }) });
    vi.stubGlobal("fetch", fetchMock);
    expect(await fetchProducts()).toEqual(edges);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).query).not.toContain("quantityAvailable");
  });
  it("does not hide unrelated Shopify errors", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ errors: [{ message: "Invalid query" }] }) }));
    await expect(fetchProducts()).rejects.toThrow("Invalid query");
  });
  it("fills in counts from the store when the storefront withholds them", async () => {
    const edges = [{ node: { title: "Box", variants: { edges: [
      { node: { id: "gid://shopify/ProductVariant/1", availableForSale: true } },
      { node: { id: "gid://shopify/ProductVariant/2", availableForSale: false } },
    ] } } }];
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { products: { edges } } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ stock: { "gid://shopify/ProductVariant/1": 6, "gid://shopify/ProductVariant/2": 0 } }) }));
    const [product] = await fetchProducts();
    expect(product.node.variants.edges.map((e) => e.node.quantityAvailable)).toEqual([6, 0]);
  });
  it("leaves counts unknown when the stock lookup fails", async () => {
    const edges = [{ node: { title: "Box", variants: { edges: [{ node: { id: "gid://shopify/ProductVariant/1", availableForSale: true } }] } } }];
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { products: { edges } } }) })
      .mockResolvedValueOnce({ ok: false, status: 502 }));
    const [product] = await fetchProducts();
    expect(product.node.variants.edges[0].node.quantityAvailable).toBeUndefined();
  });
});