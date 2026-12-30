import { beforeEach, describe, expect, it, vi } from "vitest";
import { useCartStore, type CartItem } from "./cartStore";
import { cartNotice } from "@/lib/cartNotice";
import * as shopify from "@/lib/shopify";

vi.mock("sonner", () => ({ toast: { error: vi.fn(), info: vi.fn() } }));
vi.mock("@/lib/shopify", async (original) => ({ ...(await original<typeof shopify>()), storefrontApiRequest: vi.fn() }));

const request = vi.mocked(shopify.storefrontApiRequest);
const box = (id: string, title = "The Monolith", color = "Blue", quantity = 1) =>
  ({
    product: { node: { title } },
    variantId: id,
    variantTitle: color,
    price: { amount: "29.99", currencyCode: "USD" },
    quantity,
    selectedOptions: [{ name: "Color", value: color }],
  }) as unknown as Omit<CartItem, "lineId">;

// Shapes below copy Shopify's real answers.
const cart = (id: string, lines: Record<string, number>) => ({
  id,
  checkoutUrl: "https://shop.example/checkout",
  totalQuantity: Object.values(lines).reduce((a, b) => a + b, 0),
  lines: { edges: Object.entries(lines).map(([v, quantity]) => ({ node: { id: `line-${v}`, quantity, merchandise: { id: v } } })) },
});
const added = (c: unknown, message?: string) => ({ data: { cartLinesAdd: { cart: c, userErrors: message ? [{ field: ["cartId"], message }] : [] } } });
const created = (c: unknown) => ({ data: { cartCreate: { cart: c, userErrors: [] } } });
const saveCart = (...items: ReturnType<typeof box>[]) =>
  useCartStore.setState({ cartId: "saved", checkoutUrl: "https://shop.example/old", items: items.map((i) => ({ ...i, lineId: `line-${i.variantId}` })) });
const quantities = () => Object.fromEntries(useCartStore.getState().items.map((i) => [i.variantId, i.quantity]));

beforeEach(() => {
  request.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
  useCartStore.getState().clearCart();
});

describe("adding boxes to the cart", () => {
  it("starts a new cart and still adds the box when the saved cart has expired", async () => {
    saveCart(box("old", "The Pillar", "Gold"));
    request.mockResolvedValueOnce(added(null, "The specified cart does not exist.")).mockResolvedValueOnce(created(cart("new", { blue: 1 })));
    const result = await useCartStore.getState().addItem(box("blue"));
    expect(result.confirmed).toBe(1);
    expect(useCartStore.getState().cartId).toBe("new");
    expect(quantities()).toEqual({ blue: 1 });
    expect(cartNotice([result])?.description).toContain("The Pillar (Gold)");
  });

  it("names a sold-out box that Shopify accepts with a quantity of 0", async () => {
    request.mockResolvedValueOnce(created(cart("new", { purple: 0 })));
    const result = await useCartStore.getState().addItem(box("purple", "The Monolith", "Purple"));
    expect(result.confirmed).toBe(0);
    expect(useCartStore.getState().items).toEqual([]);
    expect(cartNotice([result])).toEqual({ title: "1 box could not be added", description: "The Monolith (Purple): sold out." });
  });

  it("keeps the accepted boxes of a mixed bundle and reports only the missing one", async () => {
    request
      .mockResolvedValueOnce(created(cart("new", { blue: 1 })))
      .mockResolvedValueOnce(added(cart("new", { blue: 1, gray: 0 })))
      .mockResolvedValueOnce({ data: { cart: cart("new", { blue: 1 }) } });
    const results = await useCartStore.getState().addItems([box("blue"), box("gray", "The Monolith", "Gray")]);
    expect(quantities()).toEqual({ blue: 1 });
    expect(cartNotice(results)?.description).toBe("The Monolith (Gray): sold out.");
  });

  it("reports how many were added when Shopify caps the quantity at stock", async () => {
    saveCart(box("blue", "The Monolith", "Blue", 4));
    request.mockResolvedValueOnce(added(cart("saved", { blue: 5 })));
    const result = await useCartStore.getState().addItem(box("blue", "The Monolith", "Blue", 3));
    expect(result.confirmed).toBe(1);
    expect(quantities()).toEqual({ blue: 5 });
    expect(cartNotice([result])?.title).toBe("2 boxes could not be added");
  });

  it("keeps the saved cart when only the box no longer exists", async () => {
    saveCart(box("blue"));
    request.mockResolvedValueOnce(added(null, "The merchandise with id gid://shopify/ProductVariant/1 does not exist."));
    const result = await useCartStore.getState().addItem(box("gone"));
    expect(result.confirmed).toBe(0);
    expect(quantities()).toEqual({ blue: 1 });
  });

  it("keeps the saved cart and reports the box when the request fails", async () => {
    saveCart(box("blue"));
    request.mockRejectedValueOnce(new Error("offline"));
    const result = await useCartStore.getState().addItem(box("gray"));
    expect(result).toMatchObject({ confirmed: 0, reason: "error" });
    expect(quantities()).toEqual({ blue: 1 });
  });

  it("does not let a late check of the expired cart wipe the new one", async () => {
    saveCart(box("old"));
    let answer!: (v: unknown) => void;
    request.mockReturnValueOnce(new Promise((r) => (answer = r)) as never);
    const sync = useCartStore.getState().syncCart();
    request.mockResolvedValueOnce(added(null, "The specified cart does not exist.")).mockResolvedValueOnce(created(cart("new", { blue: 1 })));
    await useCartStore.getState().addItem(box("blue"));
    answer({ data: { cart: null } });
    await sync;
    expect(quantities()).toEqual({ blue: 1 });
  });

  it("says nothing when every box was added", async () => {
    request.mockResolvedValueOnce(created(cart("new", { blue: 2 })));
    expect(cartNotice([await useCartStore.getState().addItem(box("blue", "The Monolith", "Blue", 2))])).toBeNull();
  });
});

describe("changing a quantity in the cart", () => {
  it("shows the quantity Shopify allowed", async () => {
    saveCart(box("blue", "The Monolith", "Blue", 5));
    request.mockResolvedValueOnce({ data: { cartLinesUpdate: { cart: cart("saved", { blue: 5 }), userErrors: [] } } });
    const result = await useCartStore.getState().updateQuantity("blue", 6);
    expect(quantities()).toEqual({ blue: 5 });
    expect(cartNotice([result!], "update")?.title).toBe("Only 5 of The Monolith (Blue) available");
  });
});
