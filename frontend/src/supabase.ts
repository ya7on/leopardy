import { createClient } from '@supabase/supabase-js'

declare const SUPABASE_URL: string
declare const SUPABASE_PUBLISHABLE_KEY: string

export function createSupabase() {
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) return null

  return createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { flowType: 'pkce', detectSessionInUrl: false },
  })
}
