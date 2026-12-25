import type { QueryExecutor } from '../db.ts'

export type UserRow = {
  id: string
  username: string
}

type ListByIdsInput = { userIds: string[] }

export async function listByIds(db: QueryExecutor, { userIds }: ListByIdsInput): Promise<UserRow[]> {
  const { rows } = await db.query<UserRow>(`
    SELECT id, raw_user_meta_data ->> 'username' AS username
    FROM auth.users
    WHERE id = ANY($1::UUID[]) AND deleted_at IS NULL
    ORDER BY created_at, id
  `, [userIds])
  return rows
}
