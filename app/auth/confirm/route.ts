import { type EmailOtpType } from '@supabase/supabase-js'
import { type NextRequest } from 'next/server'
import { createClient } from '@/utils/supabase/server'
import { redirect } from 'next/navigation'
import { captureException } from '@sentry/nextjs'

const ERROR_PATH = '/auth/error'

// Only same-site paths, so the link can't send users to another site ("//evil.com", "/\evil.com")
function safeNext(next: string | null) {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('\\')) {
    return null
  }
  return next
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const token_hash = searchParams.get('token_hash')
  const type = searchParams.get('type') as EmailOtpType | null
  const next = safeNext(searchParams.get('next')) ?? '/'

  if (token_hash && type) {
    const supabase = await createClient()

    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash,
    })
    if (!error) {
      redirect(next)
    } else {
        captureException(error, { tags: { area: 'auth-confirm', type } })
    }
  }

  redirect(ERROR_PATH)
}