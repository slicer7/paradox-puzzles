export const SHOP_DOMAIN = 'smepzx-ym.myshopify.com'
export const API_VERSION = '2025-07'

let cachedToken: { value: string; expiresAt: number } | null = null

/** Admin API token for the store's own app; cached until shortly before it expires. */
export async function getAccessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value

  const clientId = Deno.env.get('SHOPIFY_CLIENT_ID')
  const clientSecret = Deno.env.get('SHOPIFY_CLIENT_SECRET')
  if (!clientId || !clientSecret) {
    const staticToken = Deno.env.get('SHOPIFY_ACCESS_TOKEN')
    if (staticToken) return staticToken
    throw new Error('Shopify credentials not configured')
  }

  const res = await fetch(`https://${SHOP_DOMAIN}/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: clientId,
      client_secret: clientSecret,
    }),
  })
  const text = await res.text()
  if (!res.ok) throw new Error(`Shopify token ${res.status}: ${text.slice(0, 300)}`)
  const data = JSON.parse(text) as { access_token: string; expires_in?: number }
  cachedToken = {
    value: data.access_token,
    expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
  }
  return cachedToken.value
}
