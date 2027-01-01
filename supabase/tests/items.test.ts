import assert from 'node:assert/strict'
import { getDatabase } from '../functions/_shared/db.ts'
import * as items from '../functions/_shared/repo/items.ts'
import './local-supabase.ts'

Deno.test('items.findRandomDrop gives each item its share of the weight range', async () => {
  await getDatabase().transaction(async tx => {
    await tx.query('SAVEPOINT original_weights')
    await tx.query(`
      UPDATE public.items SET drop_weight = CASE kind WHEN 'cursed_dice' THEN 1 WHEN 'magnet' THEN 3 END
    `)
    const { rows: catalog } = await tx.query<items.ItemRow>('SELECT * FROM public.items ORDER BY kind')

    // The two calls to SETSEED give the test query and findRandomDrop the same sequence of random numbers.
    await tx.query('SELECT SETSEED(0.5)')
    const { rows: draws } = await tx.query(`
      SELECT RANDOM(1::BIGINT, 4::BIGINT)::INTEGER AS draw FROM generate_series(1, 32)
    `)
    await tx.query('SELECT SETSEED(0.5)')
    for (const { draw } of draws) {
      assert.deepEqual(await items.findRandomDrop(tx), draw === 1 ? catalog[0] : catalog[1])
    }

    await tx.query('UPDATE public.items SET drop_weight = NULL')
    assert.equal(await items.findRandomDrop(tx), null)
    await tx.query('ROLLBACK TO SAVEPOINT original_weights')
  })
})
