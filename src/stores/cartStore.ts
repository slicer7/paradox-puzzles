import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { CHRISTMAS_SALE, christmasSaleActive } from '@/lib/offers';
import {
  ShopifyProduct,
  storefrontApiRequest,
  CART_QUERY,
  CART_CREATE_MUTATION,
  CART_DISCOUNT_CODES_UPDATE_MUTATION,
  CART_LINES_ADD_MUTATION,
  CART_LINES_UPDATE_MUTATION,
  CART_LINES_REMOVE_MUTATION,
  formatCheckoutUrl,
  isCartNotFoundError,
  cartDiscountTotal,
  confirmedLine,
} from '@/lib/shopify';

export interface CartItem {
  lineId: string | null;
  product: ShopifyProduct;
  variantId: string;
  variantTitle: string;
  price: { amount: string; currencyCode: string };
  quantity: number;
  selectedOptions: Array<{ name: string; value: string }>;
}

/** What Shopify confirmed for one add or quantity change. */
export interface CartChangeResult {
  variantId: string;
  label: string;
  requested: number;
  /** Boxes Shopify accepted, never more than requested. */
  confirmed: number;
  /** Why confirmed is short: not enough stock, or the request itself failed. */
  reason?: 'stock' | 'error';
  /** Boxes that were in a saved cart Shopify no longer has. */
  expiredBoxes: string[];
}

/** "The Monolith (Blue)" */
export function boxLabel(item: Pick<CartItem, 'product' | 'selectedOptions'>): string {
  const options = item.selectedOptions.map((o) => o.value).filter((v) => v !== 'Default Title');
  return options.length ? `${item.product.node.title} (${options.join(', ')})` : item.product.node.title;
}

interface CartStore {
  items: CartItem[];
  cartId: string | null;
  checkoutUrl: string | null;
  isLoading: boolean;
  isSyncing: boolean;
  /** Discount Shopify has actually applied to this cart (dollars). 0 until a sync. */
  shopifyDiscount: number;
  /** Whether the cart side panel is open (not persisted). */
  isCartOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  addItem: (item: Omit<CartItem, 'lineId'>) => Promise<CartChangeResult>;
  /** Add several items (e.g. a mixed bundle) one after another, then refresh totals once. */
  addItems: (items: Array<Omit<CartItem, 'lineId'>>) => Promise<CartChangeResult[]>;
  /** Resolves to null when there was nothing to report (item removed or unknown). */
  updateQuantity: (variantId: string, quantity: number) => Promise<CartChangeResult | null>;
  removeItem: (variantId: string) => Promise<void>;
  clearCart: () => void;
  syncCart: () => Promise<void>;
  getCheckoutUrl: () => string | null;
}

type ConfirmedLine = { lineId: string | null; quantity: number };
type LineResult = { success: true; line: ConfirmedLine } | { success: false; cartNotFound?: boolean };

async function createShopifyCart(item: Omit<CartItem, 'lineId'>): Promise<{ cartId: string; checkoutUrl: string; line: ConfirmedLine } | null> {
  const data = await storefrontApiRequest(CART_CREATE_MUTATION, {
    input: { lines: [{ quantity: item.quantity, merchandiseId: item.variantId }], discountCodes: christmasSaleActive() ? [CHRISTMAS_SALE.code] : [] },
  });

  if (data?.data?.cartCreate?.userErrors?.length > 0) {
    console.error('Cart creation failed:', data.data.cartCreate.userErrors);
    return null;
  }

  const cart = data?.data?.cartCreate?.cart;
  if (!cart?.checkoutUrl) return null;

  return { cartId: cart.id, checkoutUrl: formatCheckoutUrl(cart.checkoutUrl), line: confirmedLine(cart, item.variantId) };
}

function readLineResult(payload: { cart?: Parameters<typeof confirmedLine>[0]; userErrors?: Parameters<typeof isCartNotFoundError>[0] } | undefined, variantId: string): LineResult {
  const userErrors = payload?.userErrors || [];
  if (isCartNotFoundError(userErrors)) return { success: false, cartNotFound: true };
  if (userErrors.length > 0 || !payload?.cart) {
    console.error('Cart change failed:', userErrors);
    return { success: false };
  }
  return { success: true, line: confirmedLine(payload.cart, variantId) };
}

async function addLineToShopifyCart(cartId: string, item: Omit<CartItem, 'lineId'>): Promise<LineResult> {
  const data = await storefrontApiRequest(CART_LINES_ADD_MUTATION, {
    cartId,
    lines: [{ quantity: item.quantity, merchandiseId: item.variantId }],
  });
  return readLineResult(data?.data?.cartLinesAdd, item.variantId);
}

async function updateShopifyCartLine(cartId: string, lineId: string, variantId: string, quantity: number): Promise<LineResult> {
  const data = await storefrontApiRequest(CART_LINES_UPDATE_MUTATION, {
    cartId,
    lines: [{ id: lineId, quantity }],
  });
  return readLineResult(data?.data?.cartLinesUpdate, variantId);
}

async function removeLineFromShopifyCart(cartId: string, lineId: string): Promise<{ success: boolean; cartNotFound?: boolean }> {
  const data = await storefrontApiRequest(CART_LINES_REMOVE_MUTATION, {
    cartId,
    lineIds: [lineId],
  });

  const userErrors = data?.data?.cartLinesRemove?.userErrors || [];
  if (isCartNotFoundError(userErrors)) return { success: false, cartNotFound: true };
  if (userErrors.length > 0) {
    console.error('Remove line failed:', userErrors);
    return { success: false };
  }
  return { success: true };
}

/** The cart's items with this one set to the quantity Shopify confirmed (none left: dropped). */
function withConfirmedLine(items: CartItem[], item: Omit<CartItem, 'lineId'>, line: ConfirmedLine): CartItem[] {
  if (line.quantity <= 0) return items.filter((i) => i.variantId !== item.variantId);
  const next = { lineId: line.lineId, quantity: line.quantity };
  return items.some((i) => i.variantId === item.variantId)
    ? items.map((i) => (i.variantId === item.variantId ? { ...i, ...next } : i))
    : [...items, { ...item, ...next }];
}

export const useCartStore = create<CartStore>()(
  persist(
    (set, get) => ({
      items: [],
      cartId: null,
      checkoutUrl: null,
      isLoading: false,
      isSyncing: false,
      shopifyDiscount: 0,
      isCartOpen: false,
      openCart: () => set({ isCartOpen: true }),
      closeCart: () => set({ isCartOpen: false }),

      addItems: async (newItems) => {
        // Merge duplicates so each variant is a single cart line
        const merged = new Map<string, Omit<CartItem, 'lineId'>>();
        for (const it of newItems) {
          const prev = merged.get(it.variantId);
          merged.set(it.variantId, prev ? { ...prev, quantity: prev.quantity + it.quantity } : it);
        }
        const results: CartChangeResult[] = [];
        for (const it of merged.values()) {
          results.push(await get().addItem(it));
        }
        await get().syncCart();
        return results;
      },

      addItem: async (item) => {
        const result: CartChangeResult = {
          variantId: item.variantId,
          label: boxLabel(item),
          requested: item.quantity,
          confirmed: 0,
          expiredBoxes: [],
        };

        set({ isLoading: true });
        try {
          const { cartId } = get();
          if (cartId) {
            const added = await addLineToShopifyCart(cartId, item);
            if (added.success) {
              const items = get().items;
              const before = items.find((i) => i.variantId === item.variantId)?.quantity ?? 0;
              result.confirmed = Math.min(item.quantity, Math.max(0, added.line.quantity - before));
              set({ items: withConfirmedLine(items, item, added.line) });
              if (result.confirmed < item.quantity) result.reason = 'stock';
              return result;
            }
            if (!('cartNotFound' in added && added.cartNotFound)) {
              result.reason = 'error';
              return result;
            }
            // The saved cart is gone. Its boxes may already have been ordered, so name them instead of re-adding them.
            result.expiredBoxes = get().items.map(boxLabel);
            get().clearCart();
          }

          const created = await createShopifyCart(item);
          if (!created) {
            result.reason = 'error';
            return result;
          }
          result.confirmed = Math.min(item.quantity, created.line.quantity);
          if (result.confirmed < item.quantity) result.reason = 'stock';
          if (result.confirmed > 0) {
            set({
              cartId: created.cartId,
              checkoutUrl: created.checkoutUrl,
              items: withConfirmedLine([], item, created.line),
            });
          }
        } catch (error) {
          console.error('Failed to add item:', error);
          result.reason = 'error';
        } finally {
          set({ isLoading: false });
        }
        return result;
      },

      updateQuantity: async (variantId, quantity) => {
        if (quantity <= 0) {
          await get().removeItem(variantId);
          return null;
        }
        
        const { items, cartId, clearCart } = get();
        const item = items.find(i => i.variantId === variantId);
        if (!item?.lineId || !cartId) return null;

        const result: CartChangeResult = { variantId, label: boxLabel(item), requested: quantity, confirmed: item.quantity, expiredBoxes: [] };
        set({ isLoading: true });
        try {
          const updated = await updateShopifyCartLine(cartId, item.lineId, variantId, quantity);
          if (updated.success) {
            result.confirmed = updated.line.quantity;
            if (result.confirmed < quantity) result.reason = 'stock';
            set({ items: withConfirmedLine(get().items, item, updated.line) });
          } else {
            result.reason = 'error';
            if ('cartNotFound' in updated && updated.cartNotFound) {
              result.confirmed = 0;
              result.expiredBoxes = get().items.map(boxLabel);
              clearCart();
            }
          }
        } catch (error) {
          console.error('Failed to update quantity:', error);
          result.reason = 'error';
        } finally {
          set({ isLoading: false });
        }
        return result;
      },

      removeItem: async (variantId) => {
        const { items, cartId, clearCart } = get();
        const item = items.find(i => i.variantId === variantId);
        if (!item?.lineId || !cartId) return;

        set({ isLoading: true });
        try {
          const result = await removeLineFromShopifyCart(cartId, item.lineId);
          if (result.success) {
            const currentItems = get().items;
            const newItems = currentItems.filter(i => i.variantId !== variantId);
            newItems.length === 0 ? clearCart() : set({ items: newItems });
          } else if (result.cartNotFound) {
            clearCart();
          }
        } catch (error) {
          console.error('Failed to remove item:', error);
        } finally {
          set({ isLoading: false });
        }
      },

      clearCart: () => set({ items: [], cartId: null, checkoutUrl: null, shopifyDiscount: 0 }),
      getCheckoutUrl: () => {
        const url = get().checkoutUrl;
        return url ? formatCheckoutUrl(url) : null;
      },

      syncCart: async () => {
        const { cartId, isSyncing, clearCart } = get();
        if (!cartId || isSyncing) return;

        set({ isSyncing: true });
        try {
          let data = await storefrontApiRequest(CART_QUERY, { id: cartId });
          if (!data) return;
          let cart = data?.data?.cart;
          if (cart) {
            const currentCodes: string[] = (cart.discountCodes ?? []).map((d: { code: string }) => d.code);
            const desiredCodes = christmasSaleActive() ? [CHRISTMAS_SALE.code] : currentCodes.filter((code) => code.toUpperCase() !== CHRISTMAS_SALE.code);
            if (JSON.stringify(currentCodes) !== JSON.stringify(desiredCodes)) {
              const result = await storefrontApiRequest(CART_DISCOUNT_CODES_UPDATE_MUTATION, { cartId, discountCodes: desiredCodes });
              if (result?.data?.cartDiscountCodesUpdate?.userErrors?.length) {
                throw new Error("Unable to apply the Christmas discount");
              }
              data = await storefrontApiRequest(CART_QUERY, { id: cartId });
              cart = data?.data?.cart;
            }
          }
          // An add may have replaced an expired cart while this was loading; never wipe the new one.
          if (get().cartId !== cartId) return;
          if (!cart || cart.totalQuantity === 0) clearCart();
          else set({ shopifyDiscount: cartDiscountTotal(cart) });
        } catch (error) {
          console.error('Failed to sync cart with Shopify:', error);
        } finally {
          set({ isSyncing: false });
        }
      }
    }),
    {
      name: 'shopify-cart-smepzx',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ items: state.items, cartId: state.cartId, checkoutUrl: state.checkoutUrl }),
    }
  )
);
