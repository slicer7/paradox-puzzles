import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'

const SHOP_DOMAIN = 'smepzx-ym.myshopify.com'
const API_VERSION = '2025-07'
const OWNER_EMAIL = 'lukeschlegel7@gmail.com'


function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

let cachedToken: { value: string; expiresAt: number } | null = null

async function getAccessToken(): Promise<string> {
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

async function shopify(path: string, init: RequestInit = {}) {
  const token = await getAccessToken()
  const res = await fetch(`https://${SHOP_DOMAIN}/admin/api/${API_VERSION}/${path}`, {
    ...init,
    headers: {
      'X-Shopify-Access-Token': token,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  })
  const text = await res.text()
  let body: unknown = null
  try { body = text ? JSON.parse(text) : null } catch { body = { raw: text } }
  if (!res.ok) {
    throw new Error(`Shopify ${res.status}: ${text.slice(0, 500)}`)
  }
  return body as Record<string, any>
}

async function shopifyGraphql(query: string, variables: Record<string, unknown> = {}) {
  const token = await getAccessToken()
  const res = await fetch(`https://${SHOP_DOMAIN}/admin/api/${API_VERSION}/graphql.json`, {
    method: 'POST',
    headers: { 'X-Shopify-Access-Token': token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  })
  const text = await res.text()
  if (!res.ok) throw new Error(`Shopify GraphQL ${res.status}: ${text.slice(0, 500)}`)
  const body = JSON.parse(text)
  if (body.errors) throw new Error(`Shopify GraphQL: ${JSON.stringify(body.errors).slice(0, 500)}`)
  return body.data as Record<string, any>
}

const productGid = (id: number) => `gid://shopify/Product/${id}`

// Run a mutation; if it fails (e.g. deprecated in this API version) run the fallback instead.
async function gqlWithFallback(
  primary: () => Promise<Record<string, any>>,
  fallback: () => Promise<Record<string, any>>,
): Promise<Record<string, any>> {
  try {
    return await primary()
  } catch (e) {
    console.error('primary mutation failed, trying fallback', e)
    return await fallback()
  }
}

function throwUserErrors(errors: Array<{ message: string }> | undefined) {
  if (errors && errors.length) throw new Error(errors.map((e) => e.message).join(', '))
}

const MEDIA_QUERY = `query ProductMedia($id: ID!) {
  product(id: $id) {
    media(first: 50) {
      edges { node {
        id mediaContentType alt status
        preview { image { url } }
        ... on MediaImage { image { url } }
        ... on Video { sources { url mimeType } }
        ... on ExternalVideo { embedUrl originUrl }
      } }
    }
  }
}`

// Publish a product to every sales channel (Online Store, Lovable/Headless, etc.)
// so the Storefront API can return it.
async function publishToAllChannels(productId: number) {
  const names: string[] = []
  try {
    const data = await shopifyGraphql(`{ publications(first: 25) { edges { node { id name } } } }`)
    const ids: string[] = (data?.publications?.edges ?? []).map((e: any) => e.node.id)
    if (ids.length) {
      const result = await shopifyGraphql(
        `mutation Pub($id: ID!, $input: [PublicationInput!]!) {
          publishablePublish(id: $id, input: $input) { userErrors { field message } }
        }`,
        { id: `gid://shopify/Product/${productId}`, input: ids.map((publicationId) => ({ publicationId })) },
      )
      const errs = result?.publishablePublish?.userErrors ?? []
      if (errs.length) throw new Error(errs.map((e: any) => e.message).join(', '))
      return (data?.publications?.edges ?? []).map((e: any) => e.node.name)
    }
  } catch (e) {
    console.error('graphql publish unavailable, falling back to REST', e)
  }

  // Fallback (no read_publications scope): publish via REST
  await shopify(`products/${productId}.json`, {
    method: 'PUT',
    body: JSON.stringify({ product: { id: productId, status: 'active', published: true } }),
  })
  names.push('Online Store')
  let manualRequired = false
  try {
    await shopify(`product_listings/${productId}.json`, {
      method: 'PUT',
      body: JSON.stringify({ product_listing: { product_id: productId } }),
    })
    names.push('App sales channel')
  } catch (e) {
    manualRequired = true
    console.error('product_listings publish failed', e)
  }
  if (manualRequired) {
    throw new Error(
      'Product set to active, but this app is not allowed to publish to sales channels. In Shopify admin open the product > Publishing, and check every sales channel (Online Store + the headless/custom app used by the site).',
    )
  }
  return names
}



Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  if (!supabaseUrl || !serviceKey || !anonKey) return json({ error: 'Server misconfigured' }, 500)

  const authHeader = req.headers.get('Authorization') ?? ''
  const jwt = authHeader.replace(/^Bearer\s+/i, '')
  if (!jwt) return json({ error: 'Not authenticated' }, 401)

  const authClient = createClient(supabaseUrl, anonKey)
  const { data: userData, error: userErr } = await authClient.auth.getUser(jwt)
  const user = userData?.user
  if (userErr || !user) return json({ error: 'Not authenticated' }, 401)

  const admin = createClient(supabaseUrl, serviceKey)

  // Role check. Admin roles are granted by the owner account (or in SQL) only —
  // no self-service bootstrap from this publicly reachable endpoint.
  const { data: isAdminData } = await admin.rpc('has_role', { _user_id: user.id, _role: 'admin' })
  if (!isAdminData) return json({ error: 'Not authorized' }, 403)

  const isOwner = (user.email ?? '').toLowerCase() === OWNER_EMAIL

  let payload: Record<string, any>
  try { payload = await req.json() } catch { return json({ error: 'Invalid JSON body' }, 400) }

  const action = String(payload.action ?? '')

  try {
    switch (action) {
      case 'whoami':
        return json({ email: user.email, isAdmin: true, isOwner })

      case 'list_admins': {
        const { data: roles, error } = await admin
          .from('user_roles')
          .select('user_id, created_at')
          .eq('role', 'admin')
        if (error) return json({ error: error.message }, 500)
        const { data: usersPage } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 })
        const byId = new Map((usersPage?.users ?? []).map((u) => [u.id, u.email ?? '']))
        const admins = (roles ?? []).map((r) => ({
          user_id: r.user_id as string,
          email: byId.get(r.user_id as string) ?? '(unknown)',
          created_at: r.created_at as string,
          is_owner: (byId.get(r.user_id as string) ?? '').toLowerCase() === OWNER_EMAIL,
        }))
        return json({ admins, isOwner })
      }

      case 'add_admin': {
        if (!isOwner) return json({ error: 'Only the main admin can manage admins' }, 403)
        const targetEmail = String(payload.email ?? '').trim().toLowerCase()
        if (!targetEmail || !targetEmail.includes('@')) return json({ error: 'Enter a valid email' }, 400)
        const { data: usersPage } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 })
        const target = (usersPage?.users ?? []).find((u) => (u.email ?? '').toLowerCase() === targetEmail)
        if (!target) {
          return json({ error: 'No account with that email yet. Ask them to sign in once at /admin/login first.' }, 404)
        }
        const { error } = await admin
          .from('user_roles')
          .upsert({ user_id: target.id, role: 'admin' }, { onConflict: 'user_id,role' })
        if (error) return json({ error: error.message }, 500)
        return json({ success: true })
      }

      case 'remove_admin': {
        if (!isOwner) return json({ error: 'Only the main admin can manage admins' }, 403)
        const targetId = String(payload.user_id ?? '')
        if (!targetId) return json({ error: 'Missing user id' }, 400)
        const { data: targetUser } = await admin.auth.admin.getUserById(targetId)
        if ((targetUser?.user?.email ?? '').toLowerCase() === OWNER_EMAIL) {
          return json({ error: 'The main admin cannot be removed' }, 400)
        }
        const { error } = await admin.from('user_roles').delete().eq('user_id', targetId).eq('role', 'admin')
        if (error) return json({ error: error.message }, 500)
        return json({ success: true })
      }


      case 'list_products': {
        const data = await shopify('products.json?limit=100')
        return json({ products: data.products ?? [] })
      }

      case 'get_product': {
        const id = Number(payload.id)
        if (!id) return json({ error: 'Missing product id' }, 400)
        const data = await shopify(`products/${id}.json`)
        return json({ product: data.product })
      }

      // Creating and deleting products was removed on purpose: new boxes are added by the
      // developer directly in Shopify, so a stolen admin session can't wipe the catalog.

      case 'publish_product': {
        const id = Number(payload.id)
        if (!id) return json({ error: 'Missing product id' }, 400)
        const channels = await publishToAllChannels(id)
        return json({ success: true, channels })
      }


      case 'update_product': {
        const id = Number(payload.id)
        if (!id) return json({ error: 'Missing product id' }, 400)
        const p = payload.product ?? {}
        const fields: Record<string, unknown> = { id }
        if (typeof p.title === 'string') fields.title = p.title
        if (typeof p.description === 'string') fields.body_html = p.description
        if (typeof p.tags === 'string') fields.tags = p.tags
        if (typeof p.product_type === 'string') fields.product_type = p.product_type
        if (p.status === 'active' || p.status === 'draft') fields.status = p.status
        const data = await shopify(`products/${id}.json`, {
          method: 'PUT',
          body: JSON.stringify({ product: fields }),
        })
        return json({ product: data.product })
      }

      case 'update_variant': {
        const variantId = Number(payload.variant_id)
        if (!variantId) return json({ error: 'Missing variant id' }, 400)
        const v: Record<string, unknown> = { id: variantId }
        if (payload.price != null) v.price = String(payload.price)
        if (payload.compare_at_price != null) v.compare_at_price = String(payload.compare_at_price) || null
        const data = await shopify(`variants/${variantId}.json`, {
          method: 'PUT',
          body: JSON.stringify({ variant: v }),
        })
        return json({ variant: data.variant })
      }

      case 'add_image': {
        const id = Number(payload.id)
        if (!id) return json({ error: 'Missing product id' }, 400)
        const image: Record<string, unknown> = { alt: payload.alt ?? '' }
        if (payload.attachment) {
          image.attachment = String(payload.attachment)
          if (payload.filename) image.filename = String(payload.filename)
        } else if (payload.src) {
          image.src = String(payload.src)
        } else {
          return json({ error: 'Provide an image file or URL' }, 400)
        }
        const data = await shopify(`products/${id}/images.json`, {
          method: 'POST',
          body: JSON.stringify({ image }),
        })
        return json({ image: data.image })
      }

      case 'delete_image': {
        const id = Number(payload.id)
        const imageId = Number(payload.image_id)
        if (!id || !imageId) return json({ error: 'Missing ids' }, 400)
        await shopify(`products/${id}/images/${imageId}.json`, { method: 'DELETE' })
        return json({ success: true })
      }

      case 'reorder_images': {
        const id = Number(payload.id)
        const order: number[] = Array.isArray(payload.image_ids) ? payload.image_ids.map(Number) : []
        if (!id || order.length === 0) return json({ error: 'Missing ids' }, 400)
        const images = order.map((imageId, index) => ({ id: imageId, position: index + 1 }))
        const data = await shopify(`products/${id}.json`, {
          method: 'PUT',
          body: JSON.stringify({ product: { id, images } }),
        })
        return json({ product: data.product })
      }

      // ---------- Media (photos + videos) via the GraphQL Admin API ----------

      case 'list_media': {
        const id = Number(payload.id)
        if (!id) return json({ error: 'Missing product id' }, 400)
        const data = await shopifyGraphql(MEDIA_QUERY, { id: productGid(id) })
        const media = (data?.product?.media?.edges ?? []).map((e: any) => {
          const n = e.node
          return {
            id: n.id as string,
            type: n.mediaContentType as string,
            alt: (n.alt ?? '') as string,
            status: n.status as string,
            preview: n.image?.url ?? n.preview?.image?.url ?? null,
            videoUrl: n.sources?.find((s: any) => s.mimeType === 'video/mp4')?.url ?? n.sources?.[0]?.url ?? null,
            embedUrl: n.embedUrl ?? null,
          }
        })
        return json({ media })
      }

      case 'stage_upload': {
        // Returns a signed target the browser uploads the file to directly (videos are too
        // large to pass through this function).
        const filename = String(payload.filename ?? '')
        const mimeType = String(payload.mimeType ?? '')
        const fileSize = String(payload.fileSize ?? '')
        const resource = payload.resource === 'IMAGE' ? 'IMAGE' : 'VIDEO'
        if (!filename || !mimeType || !fileSize) return json({ error: 'Missing file details' }, 400)
        const data = await shopifyGraphql(
          `mutation Stage($input: [StagedUploadInput!]!) {
            stagedUploadsCreate(input: $input) {
              stagedTargets { url resourceUrl parameters { name value } }
              userErrors { field message }
            }
          }`,
          { input: [{ filename, mimeType, fileSize, resource, httpMethod: 'POST' }] },
        )
        throwUserErrors(data?.stagedUploadsCreate?.userErrors)
        const target = data?.stagedUploadsCreate?.stagedTargets?.[0]
        if (!target) throw new Error('Shopify did not return an upload target')
        return json({ target })
      }

      case 'create_media': {
        // originalSource: a staged resourceUrl (VIDEO/IMAGE) or a YouTube/Vimeo link (EXTERNAL_VIDEO)
        const id = Number(payload.id)
        const originalSource = String(payload.originalSource ?? '')
        const type = String(payload.mediaContentType ?? '')
        if (!id || !originalSource || !['VIDEO', 'IMAGE', 'EXTERNAL_VIDEO'].includes(type)) {
          return json({ error: 'Missing media details' }, 400)
        }
        const media = [{ originalSource, mediaContentType: type, alt: String(payload.alt ?? '') }]
        await gqlWithFallback(
          async () => {
            const d = await shopifyGraphql(
              `mutation Add($productId: ID!, $media: [CreateMediaInput!]!) {
                productCreateMedia(productId: $productId, media: $media) {
                  media { id }
                  mediaUserErrors { field message }
                }
              }`,
              { productId: productGid(id), media },
            )
            throwUserErrors(d?.productCreateMedia?.mediaUserErrors)
            return d
          },
          async () => {
            const d = await shopifyGraphql(
              `mutation Add($product: ProductUpdateInput!, $media: [CreateMediaInput!]) {
                productUpdate(product: $product, media: $media) { userErrors { field message } }
              }`,
              { product: { id: productGid(id) }, media },
            )
            throwUserErrors(d?.productUpdate?.userErrors)
            return d
          },
        )
        return json({ success: true })
      }

      case 'delete_media': {
        const id = Number(payload.id)
        const mediaId = String(payload.media_id ?? '')
        if (!id || !mediaId) return json({ error: 'Missing ids' }, 400)
        await gqlWithFallback(
          async () => {
            const d = await shopifyGraphql(
              `mutation Del($productId: ID!, $mediaIds: [ID!]!) {
                productDeleteMedia(productId: $productId, mediaIds: $mediaIds) {
                  deletedMediaIds
                  mediaUserErrors { field message }
                }
              }`,
              { productId: productGid(id), mediaIds: [mediaId] },
            )
            throwUserErrors(d?.productDeleteMedia?.mediaUserErrors)
            return d
          },
          async () => {
            const d = await shopifyGraphql(
              `mutation Del($fileIds: [ID!]!) { fileDelete(fileIds: $fileIds) { userErrors { field message } } }`,
              { fileIds: [mediaId] },
            )
            throwUserErrors(d?.fileDelete?.userErrors)
            return d
          },
        )
        return json({ success: true })
      }

      case 'reorder_media': {
        // moves: [{ id, newPosition }] — newPosition 0 makes it the main (default) media
        const id = Number(payload.id)
        const moves = Array.isArray(payload.moves) ? payload.moves : []
        if (!id || moves.length === 0) return json({ error: 'Missing moves' }, 400)
        const d = await shopifyGraphql(
          `mutation Reorder($id: ID!, $moves: [MoveInput!]!) {
            productReorderMedia(id: $id, moves: $moves) { job { id } mediaUserErrors { field message } }
          }`,
          {
            id: productGid(id),
            moves: moves.map((m: any) => ({ id: String(m.id), newPosition: String(Number(m.newPosition) || 0) })),
          },
        )
        throwUserErrors(d?.productReorderMedia?.mediaUserErrors)
        return json({ success: true })
      }

      case 'update_media_alt': {
        const id = Number(payload.id)
        const mediaId = String(payload.media_id ?? '')
        const alt = String(payload.alt ?? '')
        if (!id || !mediaId) return json({ error: 'Missing ids' }, 400)
        await gqlWithFallback(
          async () => {
            const d = await shopifyGraphql(
              `mutation Alt($productId: ID!, $media: [UpdateMediaInput!]!) {
                productUpdateMedia(productId: $productId, media: $media) { mediaUserErrors { field message } }
              }`,
              { productId: productGid(id), media: [{ id: mediaId, alt }] },
            )
            throwUserErrors(d?.productUpdateMedia?.mediaUserErrors)
            return d
          },
          async () => {
            const d = await shopifyGraphql(
              `mutation Alt($files: [FileUpdateInput!]!) { fileUpdate(files: $files) { userErrors { field message } } }`,
              { files: [{ id: mediaId, alt }] },
            )
            throwUserErrors(d?.fileUpdate?.userErrors)
            return d
          },
        )
        return json({ success: true })
      }

      case 'list_reviews': {
        const cols = 'id, product_handle, product_title, reviewer_name, rating, title, text, status, created_at'
        let res: { data: any; error: any } = await admin
          .from('product_reviews')
          .select(`${cols}, product_handles`)
          .order('created_at', { ascending: false })
          .limit(200)
        if (res.error && /product_handles/i.test(res.error.message)) {
          res = await admin.from('product_reviews').select(cols).order('created_at', { ascending: false }).limit(200)
        }
        if (res.error) return json({ error: res.error.message }, 500)
        return json({ reviews: res.data ?? [] })
      }

      case 'set_review_status': {
        const reviewId = String(payload.review_id ?? '')
        const status = String(payload.status ?? '')
        if (!reviewId || !['approved', 'rejected', 'pending'].includes(status)) {
          return json({ error: 'Invalid review update' }, 400)
        }
        const { error } = await admin
          .from('product_reviews')
          .update({ status, approved_at: status === 'approved' ? new Date().toISOString() : null })
          .eq('id', reviewId)
        if (error) return json({ error: error.message }, 500)
        return json({ success: true })
      }

      case 'delete_review': {
        const reviewId = String(payload.review_id ?? '')
        if (!reviewId) return json({ error: 'Missing review id' }, 400)
        const { error } = await admin.from('product_reviews').delete().eq('id', reviewId)
        if (error) return json({ error: error.message }, 500)
        return json({ success: true })
      }


      default:
        return json({ error: 'Unknown action' }, 400)
    }
  } catch (e) {
    console.error('admin-store error', e)
    return json({ error: e instanceof Error ? e.message : 'Unexpected error' }, 500)
  }
})
