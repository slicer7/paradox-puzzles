import { createClient } from 'npm:@supabase/supabase-js@2'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { z } from 'npm:zod@3.23.8'
import { TEMPLATES } from '../_shared/transactional-email-templates/registry.ts'
import { sendTemplateEmail } from '../_shared/transactional-email-templates/send-email.ts'

function jsonResponse(data: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function generateToken(): string {
  const bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('')
}

const BodySchema = z.object({
  productHandle: z.string().trim().min(1).max(200),
  productTitle: z.string().trim().min(1).max(300),
  // Every box the reviewer got (multi-select). Falls back to productHandle.
  productHandles: z.array(z.string().trim().min(1).max(200)).max(20).optional(),
  productTitles: z.array(z.string().trim().min(1).max(300)).max(20).optional(),
  reviewerName: z.string().trim().max(100).optional().default(''),
  reviewerEmail: z.string().trim().email().max(255).optional().or(z.literal('')),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(200).optional().default(''),
  text: z.string().trim().min(1).max(4000),
  siteOrigin: z.string().trim().url().max(255),
})

const DEFAULT_ORIGIN = 'https://www.paradoxpuzzlebox.com'
// Only our own sites may appear in the approve/reject links.
function safeOrigin(input: string): string {
  try {
    const u = new URL(input)
    const h = u.hostname
    const ok =
      (u.protocol === 'https:' &&
        (h === 'paradoxpuzzlebox.com' ||
          h === 'www.paradoxpuzzlebox.com' ||
          h === 'paradoxpuzzlebox.lovable.app' ||
          h === 'id-preview--dfe818bf-2525-4d51-8288-4d765817c7e4.lovable.app')) ||
      (u.protocol === 'http:' && h === 'localhost')
    return ok ? u.origin : DEFAULT_ORIGIN
  } catch {
    return DEFAULT_ORIGIN
  }
}

// The review-submission template carries its own fixed recipient (the store owner).
const OWNER_EMAIL = TEMPLATES['review-submission'].to ?? ''

// Audit row for the owner notification. Lovable owns delivery and suppression;
// this table is the store's own record and never gates a send.
async function logSend(
  supabase: ReturnType<typeof createClient>,
  messageId: string,
  status: 'sent' | 'suppressed' | 'failed',
  errorMessage: string | null,
): Promise<void> {
  const { error } = await supabase.from('email_send_log').insert({
    message_id: messageId,
    template_name: 'review-submission',
    recipient_email: OWNER_EMAIL,
    status,
    error_message: errorMessage,
  })
  if (error) {
    console.error('Failed to write email send log', {
      code: error.code,
      message: error.message,
      event_id: messageId,
    })
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })
  if (req.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405)

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !serviceKey) return jsonResponse({ error: 'Server misconfigured' }, 500)

  let raw: unknown
  try { raw = await req.json() } catch { return jsonResponse({ error: 'Invalid JSON' }, 400) }
  const parsed = BodySchema.safeParse(raw)
  if (!parsed.success) return jsonResponse({ error: parsed.error.flatten().fieldErrors }, 400)

  const b = parsed.data
  const reviewerName = b.reviewerName || 'Anonymous'
  const reviewerEmail = b.reviewerEmail || null
  const token = generateToken()

  const supabase = createClient(supabaseUrl, serviceKey)

  const handles = Array.from(new Set(b.productHandles?.length ? b.productHandles : [b.productHandle]))
  const titles = b.productTitles?.length ? b.productTitles : [b.productTitle]
  const productTitle = titles.join(', ').slice(0, 300)

  const row = {
    product_handle: handles[0],
    product_title: productTitle,
    reviewer_name: reviewerName,
    reviewer_email: reviewerEmail,
    rating: b.rating,
    title: b.title || null,
    text: b.text,
    action_token: token,
  }

  let { data: inserted, error: insertError } = await supabase
    .from('product_reviews')
    .insert({ ...row, product_handles: handles })
    .select('id')
    .maybeSingle()

  // Older database without the product_handles column: save the single-box version.
  if (insertError && /product_handles/i.test(insertError.message ?? '')) {
    ;({ data: inserted, error: insertError } = await supabase
      .from('product_reviews')
      .insert(row)
      .select('id')
      .maybeSingle())
  }

  if (insertError || !inserted) {
    console.error('Failed to insert review', insertError)
    return jsonResponse({ error: 'Failed to save review' }, 500)
  }

  const origin = safeOrigin(b.siteOrigin)
  const approveUrl = `${origin}/review-action?token=${token}&action=approve`
  const rejectUrl = `${origin}/review-action?token=${token}&action=reject`

  const idempotencyKey = `review-${inserted.id}`

  try {
    const result = await sendTemplateEmail('review-submission', OWNER_EMAIL, {
      templateData: {
        productTitle,
        productHandle: handles.join(', '),
        reviewerName,
        reviewerEmail: reviewerEmail ?? '',
        rating: b.rating,
        title: b.title ?? '',
        text: b.text,
        submittedAt: new Date().toISOString(),
        approveUrl,
        rejectUrl,
      },
      idempotencyKey,
    })

    if (result.sent) {
      await logSend(supabase, idempotencyKey, 'sent', null)
    } else if (result.reason === 'recipient_suppressed') {
      // Expected outcome: the owner address bounced, complained, or unsubscribed.
      await logSend(supabase, idempotencyKey, 'suppressed', null)
    }
    // This feature never schedules sends, so a 'scheduled' result cannot occur.
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error('Failed to send notification email', {
      code: (error as { code?: string }).code,
      message,
      event_id: idempotencyKey,
    })
    await logSend(supabase, idempotencyKey, 'failed', message.slice(0, 1000))
    // Review is saved; owner can still approve via DB if needed.
  }

  return jsonResponse({ success: true, id: inserted.id })
})
