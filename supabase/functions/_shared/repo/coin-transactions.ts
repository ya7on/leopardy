import type { QueryExecutor } from '../db.ts'

export type CoinTransactionRow = {
  id: string
  player_id: string
  event_id: string
  amount: number
  created_at: Date
}

type CreateInput = { playerId: string; eventId: string; amount: number }

export async function create(db: QueryExecutor, { playerId, eventId, amount }: CreateInput): Promise<CoinTransactionRow> {
  const { rows } = await db.query<CoinTransactionRow>(`
    INSERT INTO public.coin_transactions (player_id, event_id, amount)
    VALUES ($1, $2, $3)
    RETURNING *
  `, [playerId, eventId, amount])
  return rows[0]
}
