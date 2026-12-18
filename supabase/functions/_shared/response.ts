import { corsHeaders } from 'npm:@supabase/supabase-js@2.120.1/cors'

export function jsonResponse(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { ...corsHeaders, 'Cache-Control': 'no-store' },
  })
}
