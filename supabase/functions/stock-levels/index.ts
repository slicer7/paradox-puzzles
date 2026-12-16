// Public, read-only: available-to-sell counts for active products, keyed by variant ID.
// Returns nothing private — only the numbers the storefront shows shoppers.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { API_VERSION, SHOP_DOMAIN, getAccessToken } from '../_shared/shopify-admin.ts'

const CACHE_MS = 30_000
let cached: { at: number; stock: Record<string, number> } | null = null

async function loadStock(): Promise<Record<string, number>> {
  const token = await getAccessToken()
  const res = await fetch(
    `https://${SHOP_DOMAIN}/admin/api/${API_VERSION}/products.json?status=active&limit=250&fields=id,variants`,
    { headers: { 'X-Shopify-Access-Token': token } },
  )
  if (!res.ok) throw new Error(`Shopify ${res.status}`)
  const body = await res.json() as {
    products: Array<{ variants: Array<{ id: number; inventory_management: string | null; inventory_quantity: number }> }>
  }
  const stock: Record<string, number> = {}
  for (const product of body.products ?? []) {
    for (const v of product.variants ?? []) {
      // Untracked variants have no meaningful count; leave them out rather than report 0.
      if (v.inventory_management !== 'shopify' || typeof v.inventory_quantity !== 'number') continue
      stock[`gid://shopify/ProductVariant/${v.id}`] = Math.max(0, v.inventory_quantity)
    }
  }
  return stock
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  try {
    if (!cached || Date.now() - cached.at > CACHE_MS) cached = { at: Date.now(), stock: await loadStock() }
    return new Response(JSON.stringify({ stock: cached.stock }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (err) {
    console.error('stock-levels failed', err instanceof Error ? err.message : 'unknown error')
    return new Response(JSON.stringify({ error: 'Stock unavailable' }), {
      status: 502,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
