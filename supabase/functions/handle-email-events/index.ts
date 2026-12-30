import { createClient } from 'npm:@supabase/supabase-js@2'
import { createEmailWebhookHandler } from 'npm:@lovable.dev/email-js@0.17.0'

const supabaseUrl = Deno.env.get('SUPABASE_URL')
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

function client(): ReturnType<typeof createClient> {
  if (!supabaseUrl || !supabaseServiceKey) {
    throw new Error('Server configuration error')
  }
  return createClient(supabaseUrl, supabaseServiceKey)
}

interface DeliveryEvent {
  event_id: string
  data: { recipient: string; message_id?: string | null }
}

type SuppressionReason = 'bounce' | 'complaint' | 'unsubscribe'

// Mirrors the strings the legacy suppression handler stored.
const STATUS_BY_REASON = {
  bounce: 'bounced',
  complaint: 'complained',
  unsubscribe: 'suppressed',
} as const

const MESSAGE_BY_REASON = {
  bounce: 'Permanent bounce — email address is invalid or rejected',
  complaint: 'Spam complaint — recipient marked email as spam',
  unsubscribe: 'Recipient unsubscribed',
} as const

// Records the outcome in the store's own tables. Lovable already blocks sends
// to these recipients server-side; these rows are a record, never a gate.
async function recordSuppression(
  event: DeliveryEvent,
  reason: SuppressionReason,
): Promise<void> {
  const supabase = client()
  const email = event.data.recipient.toLowerCase()

  const { error: suppressError } = await supabase
    .from('suppressed_emails')
    .upsert({ email, reason, metadata: null }, { onConflict: 'email' })

  if (suppressError) {
    console.error('Failed to upsert suppressed email', {
      code: suppressError.code,
      message: suppressError.message,
      event_id: event.event_id,
    })
    throw suppressError
  }

  const { error: logError } = await supabase
    .from('email_send_log')
    .insert({
      message_id: event.data.message_id ?? null,
      template_name: 'system',
      recipient_email: email,
      status: STATUS_BY_REASON[reason],
      error_message: MESSAGE_BY_REASON[reason],
      metadata: null,
    })

  if (logError) {
    console.error('Failed to insert email_send_log', {
      code: logError.code,
      message: logError.message,
      event_id: event.event_id,
    })
    throw logError
  }
}

const handler = createEmailWebhookHandler({
  apiKey: Deno.env.get('LOVABLE_API_KEY')!,
  on: {
    'email.bounced': async (event) => {
      await recordSuppression(event, 'bounce')
    },
    'email.complaint': async (event) => {
      await recordSuppression(event, 'complaint')
    },
    'email.unsubscribed': async (event) => {
      await recordSuppression(event, 'unsubscribe')
    },
  },
})

Deno.serve((req) => handler(req))
