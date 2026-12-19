import { createClient, type SupabaseClient } from '@supabase/supabase-js'

declare const SUPABASE_URL: string
declare const SUPABASE_PUBLISHABLE_KEY: string

let client: SupabaseClient | undefined

export function getSupabase() {
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) return null

  client ??= createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { flowType: 'pkce', detectSessionInUrl: false },
  })
  return client
}
