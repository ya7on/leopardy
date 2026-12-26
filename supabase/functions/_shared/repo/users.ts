import type { QueryExecutor } from '../db.ts'

export type UserRow = {
  id: string
  display_name: string
}

type ListInput = { ids?: string[] }

export async function list(db: QueryExecutor, { ids }: ListInput = {}): Promise<UserRow[]> {
  const { rows } = await db.query<UserRow>(`
    SELECT id, raw_user_meta_data ->> 'display_name' AS display_name
    FROM auth.users
    WHERE deleted_at IS NULL
      AND ($1::UUID[] IS NULL OR id = ANY($1))
    ORDER BY created_at, id
  `, [ids])
  return rows
}
