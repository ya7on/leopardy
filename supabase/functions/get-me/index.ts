import 'npm:pg@8.23.1'
import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { PostgresPoolError, withSupabase } from 'npm:@supabase/server@1.10.0'
import { withPostgresClient } from 'npm:@supabase/server@1.10.0/middleware/postgres'
import { loadGrants } from './grants.ts'

type GetMeResponse = {
  id: string
  roles: string[]
  permissions: string[]
}

export default {
  fetch: pipeline(
    [withSupabase({ auth: 'user' }), withPostgresClient()],
    async (_req, { postgres, userClaims }): Promise<Response> => {
      if (!userClaims) return new Response(null, { status: 401 })

      try {
        const { roles, permissions } = await loadGrants(postgres)
        const body: GetMeResponse = { id: userClaims.id, roles, permissions }
        return Response.json(body, { headers: { 'Cache-Control': 'no-store' } })
      } catch (error) {
        const code = error instanceof Error && 'code' in error && typeof error.code === 'string'
          ? error.code
          : 'UNKNOWN'
        const status = error instanceof PostgresPoolError ? 503 : 500
        console.error('get-me: failed to load permissions', { code, status })
        return Response.json({ error: 'Could not load permissions' }, { status })
      }
    },
  ),
}
