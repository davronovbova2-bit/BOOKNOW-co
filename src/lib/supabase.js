import { createClient } from '@supabase/supabase-js'

const fallbackSupabaseUrl = 'https://fajwlpczdhhrambxwtvy.supabase.co'
const fallbackSupabasePublishableKey = 'sb_publishable_vr9TSZbinmsBHmagqyns3g_q9doBIzO'

function getSupabaseUrl() {
  const configuredUrl = import.meta.env.VITE_SUPABASE_URL?.trim() || fallbackSupabaseUrl
  if (!configuredUrl) return ''

  const url = new URL(configuredUrl)
  if (url.pathname === '/rest/v1' || url.pathname === '/rest/v1/') {
    url.pathname = ''
  }
  url.search = ''
  url.hash = ''
  return url.toString().replace(/\/$/, '')
}

const supabaseUrl = getSupabaseUrl()
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
  || import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()
  || fallbackSupabasePublishableKey

function fetchRestWithTimeout(input, init = {}) {
  const requestUrl = typeof input === 'string'
    ? input
    : input?.url || input?.toString()
  const method = (init.method || input?.method || 'GET').toUpperCase()
  let pathname = ''
  try {
    pathname = new URL(requestUrl, supabaseUrl).pathname
  } catch {
    return fetch(input, init)
  }

  if (
    !pathname.startsWith('/rest/v1/')
    || !['GET', 'HEAD'].includes(method)
    || typeof AbortController === 'undefined'
  ) {
    return fetch(input, init)
  }

  const controller = new AbortController()
  const sourceSignal = init.signal || input?.signal
  const relayAbort = () => controller.abort(sourceSignal.reason)
  if (sourceSignal?.aborted) controller.abort(sourceSignal.reason)
  else sourceSignal?.addEventListener('abort', relayAbort, { once: true })
  const timeoutId = window.setTimeout(() => controller.abort(), 5000)

  return fetch(input, { ...init, signal: controller.signal }).finally(() => {
    window.clearTimeout(timeoutId)
    sourceSignal?.removeEventListener('abort', relayAbort)
  })
}

export const supabase = supabaseUrl && supabaseKey
  ? createClient(supabaseUrl, supabaseKey, {
      auth: {
        autoRefreshToken: true,
        detectSessionInUrl: true,
        persistSession: true,
      },
      global: { fetch: fetchRestWithTimeout },
    })
  : null

export async function requireSupabaseAuthUser(expectedUserId) {
  if (!supabase) {
    throw new Error(getSupabaseConfigurationError() || 'Supabase sozlanmagan.')
  }
  const { data, error } = await supabase.auth.getSession()
  if (error) throw error
  const sessionUser = data.session?.user
  if (!sessionUser?.id || sessionUser.id !== expectedUserId) {
    throw new Error('Faol kirish sessiyasi topilmadi. Akkauntdan chiqib, qayta kiring.')
  }
  return sessionUser
}

export function getSupabaseConfigurationError() {
  if (!supabaseUrl) return 'VITE_SUPABASE_URL sozlanmagan.'
  if (!supabaseKey) return 'VITE_SUPABASE_PUBLISHABLE_KEY yoki VITE_SUPABASE_ANON_KEY sozlanmagan.'
  return ''
}
