import 'npm:pg@8.23.1'
import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { withPostgresClient } from 'npm:@supabase/server@1.10.0/middleware/postgres'
import { withDatabase } from '../_shared/db.ts'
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

      return withDatabase(postgres, 'Could not load permissions', async query => {
        const { roles, permissions } = await loadGrants(query)
        const body: GetMeResponse = { id: userClaims.id, roles, permissions }
        return Response.json(body, { headers: { 'Cache-Control': 'no-store' } })
      })
    },
  ),
}
