import { withSupabase } from 'npm:@supabase/server@1.10.0'

export default {
  fetch: withSupabase({ auth: 'user' }, async (_req, { supabase, userClaims }) => {
    if (!userClaims) return new Response(null, { status: 401 })

    const { data, error } = await supabase.from('my_role_permissions').select('role, permission')
    if (error) return Response.json({ error: 'Could not load permissions' }, { status: 500 })

    const roles = new Set<string>()
    const permissions = new Set<string>()
    for (const { role, permission } of data) {
      roles.add(role)
      if (permission !== null) permissions.add(permission)
    }

    return Response.json({
      id: userClaims.id,
      roles: [...roles].sort(),
      permissions: [...permissions].sort(),
    }, { headers: { 'Cache-Control': 'no-store' } })
  }),
}
