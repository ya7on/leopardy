// Deno needs an explicit import for the middleware's optional Postgres driver.
import 'npm:pg@8.23.1'
import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { withPostgresClient } from 'npm:@supabase/server@1.10.0/middleware/postgres'

type Grant = { role: string; permission: string | null }

export default {
  fetch: pipeline(
    [withSupabase({ auth: 'user' }), withPostgresClient()],
    async (_req, { postgres, userClaims }) => {
      if (!userClaims) return new Response(null, { status: 401 })

      // RLS scopes both tables to the caller. Keep roles that grant no permissions.
      let grants: Grant[]
      try {
        grants = await postgres.query`
          select ur.role, rp.permission
          from private.user_roles ur
          left join private.role_permissions rp using (role)
        `
      } catch {
        return Response.json({ error: 'Could not load permissions' }, { status: 500 })
      }

      const roles = new Set<string>()
      const permissions = new Set<string>()
      for (const { role, permission } of grants) {
        roles.add(role)
        if (permission !== null) permissions.add(permission)
      }

      return Response.json({
        id: userClaims.id,
        roles: [...roles].sort(),
        permissions: [...permissions].sort(),
      }, { headers: { 'Cache-Control': 'no-store' } })
    },
  ),
}
