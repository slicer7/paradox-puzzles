import { toast } from "sonner";

const SHOPIFY_API_VERSION = '2026-10';
const SHOPIFY_STORE_PERMANENT_DOMAIN = 'smepzx-ym.myshopify.com';
const SHOPIFY_STOREFRONT_URL = `https://${SHOPIFY_STORE_PERMANENT_DOMAIN}/api/${SHOPIFY_API_VERSION}/graphql.json`;
const SHOPIFY_STOREFRONT_TOKEN = 'a97596458feb0faf507c5e9917ab0abd';

export interface ShopifyProduct {
  node: {
    id: string;
    title: string;
    description: string;
    handle: string;
    productType: string;
    tags?: string[];
    priceRange: {
      minVariantPrice: {
        amount: string;
        currencyCode: string;
      };
    };
    images: {
      edges: Array<{
        node: {
          url: string;
          altText: string | null;
        };
      }>;
    };
    media?: {
      edges: Array<{ node: ShopifyMedia }>;
    };
    variants: {
      edges: Array<{
        node: {
          id: string;
          title: string;
          price: {
            amount: string;
            currencyCode: string;
          };
          availableForSale: boolean;
          quantityAvailable?: number | null;
          selectedOptions: Array<{
            name: string;
            value: string;
          }>;
        };
      }>;
    };
    options: Array<{
      name: string;
      values: string[];
    }>;
  };
}

/** A product photo or video as returned by the Storefront API `media` connection. */
export interface ShopifyMedia {
  mediaContentType: "IMAGE" | "VIDEO" | "EXTERNAL_VIDEO" | "MODEL_3D";
  alt: string | null;
  image?: { url: string; altText: string | null } | null;
  sources?: Array<{ url: string; mimeType: string; height: number; width: number }>;
  previewImage?: { url: string } | null;
  embedUrl?: string;
}

/** Media whose alt text is this marker are spoilers: shown only behind "Stuck? Watch the solution". */
export const SOLUTION_MEDIA_ALT = "solution-video";

const MEDIA_FIELDS = `
  media(first: 20) {
    edges {
      node {
        mediaContentType
        alt
        previewImage { url }
        ... on MediaImage { image { url altText } }
        ... on Video { sources { url mimeType height width } }
        ... on ExternalVideo { embedUrl }
      }
    }
  }
`;

export async function storefrontApiRequest(query: string, variables: Record<string, unknown> = {}, inventoryFallback = false) {
  const response = await fetch(SHOPIFY_STOREFRONT_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Shopify-Storefront-Access-Token': SHOPIFY_STOREFRONT_TOKEN
    },
    body: JSON.stringify({
      query,
      variables,
    }),
  });

  if (response.status === 402) {
    toast.error("Shopify: Payment required", {
      description: "Shopify API access requires an active billing plan."
    });
    return;
  }

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }

  const data = await response.json();

  // Some storefront tokens cannot read inventory. Keep the catalog usable without inventing counts.
  if (inventoryFallback && data.errors?.some((e: { extensions?: { code?: string }; path?: string[] }) =>
    e.extensions?.code === 'ACCESS_DENIED' && e.path?.includes('quantityAvailable'))) {
    return storefrontApiRequest(query.replace(/\bquantityAvailable\b/g, ''), variables);
  }
  
  if (data.errors) {
    throw new Error(`Error calling Shopify: ${data.errors.map((e: { message: string }) => e.message).join(', ')}`);
  }

  return data;
}

const STOREFRONT_QUERY = `
  query GetProducts($first: Int!) {
    products(first: $first, sortKey: CREATED_AT, reverse: true) {
      edges {
        node {
          id
          title
          description
          handle
          productType
          tags
          priceRange {
            minVariantPrice {
              amount
              currencyCode
            }
          }
          images(first: 10) {
            edges {
              node {
                url
                altText
              }
            }
          }
          variants(first: 10) {
            edges {
              node {
                id
                title
                price {
                  amount
                  currencyCode
                }
                availableForSale
                quantityAvailable
                selectedOptions {
                  name
                  value
                }
              }
            }
          }
          options {
            name
            values
          }
        }
      }
    }
  }
`;

const PRODUCT_BY_HANDLE_QUERY = `
  query GetProductByHandle($handle: String!) {
    product(handle: $handle) {
      id
      title
      description
      handle
      tags
      ${MEDIA_FIELDS}
      priceRange {
        minVariantPrice {
          amount
          currencyCode
        }
      }
      images(first: 10) {
        edges {
          node {
            url
            altText
          }
        }
      }
      variants(first: 10) {
        edges {
          node {
            id
            title
            price {
              amount
              currencyCode
            }
            availableForSale
            quantityAvailable
            selectedOptions {
              name
              value
            }
          }
        }
      }
      options {
        name
        values
      }
    }
  }
`;

type VariantEdges = ShopifyProduct['node']['variants'];

/**
 * The storefront token cannot read inventory counts, so fill them in from the store's own app.
 * Shopify's availableForSale stays the source of truth for sold out; a failed lookup leaves counts unknown.
 */
async function withStockCounts<T extends { variants?: VariantEdges }>(products: T[]): Promise<T[]> {
  const variants = products.flatMap((p) => p?.variants?.edges ?? []).map((e) => e.node);
  if (!variants.some((v) => v.id && typeof v.quantityAvailable !== 'number')) return products;
  try {
    const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/stock-levels`, {
      headers: {
        apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
      },
    });
    if (!res.ok) return products;
    const { stock } = (await res.json()) as { stock?: Record<string, number> };
    if (!stock) return products;
    for (const v of variants) {
      if (typeof v.quantityAvailable !== 'number' && typeof stock[v.id] === 'number') v.quantityAvailable = stock[v.id];
    }
  } catch {
    // Counts stay unknown; the catalog still works.
  }
  return products;
}

export async function fetchProducts(first: number = 12): Promise<ShopifyProduct[]> {
  const data = await storefrontApiRequest(STOREFRONT_QUERY, { first }, true);
  const edges: ShopifyProduct[] = data?.data?.products?.edges || [];
  await withStockCounts(edges.map((e) => e.node));
  return edges;
}

export async function fetchProductByHandle(handle: string): Promise<ShopifyProduct['node'] | null> {
  const data = await storefrontApiRequest(PRODUCT_BY_HANDLE_QUERY, { handle }, true);
  const product: ShopifyProduct['node'] | null = data?.data?.product || null;
  if (product) await withStockCounts([product]);
  return product;
}

// Cart queries & mutations
export const CART_QUERY = `
  query cart($id: ID!) {
    cart(id: $id) {
      id
      totalQuantity
      cost { subtotalAmount { amount } totalAmount { amount } }
      discountAllocations { discountedAmount { amount } }
      discountCodes { code applicable }
      lines(first: 100) { edges { node { discountAllocations { discountedAmount { amount } } } } }
    }
  }
`;

/** Total discount Shopify has applied to the cart (automatic bundle discounts), in dollars. */
export function cartDiscountTotal(cart: {
  discountAllocations?: Array<{ discountedAmount: { amount: string } }>;
  lines?: { edges: Array<{ node: { discountAllocations?: Array<{ discountedAmount: { amount: string } }> } }> };
} | null | undefined): number {
  if (!cart) return 0;
  const sum = (list?: Array<{ discountedAmount: { amount: string } }>) =>
    (list ?? []).reduce((s, d) => s + (parseFloat(d.discountedAmount.amount) || 0), 0);
  const lineDiscounts = (cart.lines?.edges ?? []).reduce((s, e) => s + sum(e.node.discountAllocations), 0);
  return Math.round((sum(cart.discountAllocations) + lineDiscounts) * 100) / 100;
}

export const CART_DISCOUNT_CODES_UPDATE_MUTATION = `
  mutation cartDiscountCodesUpdate($cartId: ID!, $discountCodes: [String!]!) {
    cartDiscountCodesUpdate(cartId: $cartId, discountCodes: $discountCodes) {
      cart { id discountCodes { code applicable } }
      userErrors { field message }
    }
  }
`;

export const CART_CREATE_MUTATION = `
  mutation cartCreate($input: CartInput!) {
    cartCreate(input: $input) {
      cart {
        id
        checkoutUrl
        lines(first: 100) { edges { node { id quantity merchandise { ... on ProductVariant { id } } } } }
      }
      userErrors { field message }
    }
  }
`;

export const CART_LINES_ADD_MUTATION = `
  mutation cartLinesAdd($cartId: ID!, $lines: [CartLineInput!]!) {
    cartLinesAdd(cartId: $cartId, lines: $lines) {
      cart {
        id
        lines(first: 100) { edges { node { id quantity merchandise { ... on ProductVariant { id } } } } }
      }
      userErrors { field message }
    }
  }
`;

export const CART_LINES_UPDATE_MUTATION = `
  mutation cartLinesUpdate($cartId: ID!, $lines: [CartLineUpdateInput!]!) {
    cartLinesUpdate(cartId: $cartId, lines: $lines) {
      cart {
        id
        lines(first: 100) { edges { node { id quantity merchandise { ... on ProductVariant { id } } } } }
      }
      userErrors { field message }
    }
  }
`;

export const CART_LINES_REMOVE_MUTATION = `
  mutation cartLinesRemove($cartId: ID!, $lineIds: [ID!]!) {
    cartLinesRemove(cartId: $cartId, lineIds: $lineIds) {
      cart { id }
      userErrors { field message }
    }
  }
`;

export function formatCheckoutUrl(checkoutUrl: string): string {
  try {
    const url = new URL(checkoutUrl);
    // Force the Shopify-managed domain so checkout works even if the custom
    // domain is not fully configured / blocks embedding.
    url.hostname = SHOPIFY_STORE_PERMANENT_DOMAIN;
    url.searchParams.set('channel', 'online_store');
    return url.toString();
  } catch {
    return checkoutUrl;
  }
}

/** Only the cart itself being gone counts: "The merchandise ... does not exist" must never wipe a good cart. */
export function isCartNotFoundError(userErrors: Array<{ field: string[] | null; message: string }>): boolean {
  return userErrors.some((e) => /\bcart (not found|does not exist)/i.test(e.message));
}

type CartLines = { lines?: { edges: Array<{ node: { id: string; quantity: number; merchandise: { id: string } } }> } } | null | undefined;

/**
 * What Shopify really holds for a variant. It answers "success" for sold-out boxes (a line of 0)
 * and for quantities above stock (capped), so the returned quantity is the only proof of an add.
 */
export function confirmedLine(cart: CartLines, variantId: string): { lineId: string | null; quantity: number } {
  const matches = (cart?.lines?.edges ?? []).map((e) => e.node).filter((n) => n.merchandise.id === variantId);
  return { lineId: matches[0]?.id ?? null, quantity: matches.reduce((sum, n) => sum + n.quantity, 0) };
}
