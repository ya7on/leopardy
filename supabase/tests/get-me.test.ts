import assert from 'node:assert/strict'
import { Client } from 'npm:pg@8.23.1'
import { getMe } from '../functions/get-me/index.ts'

Deno.test('get-me keeps roles without permissions and merges overlapping grants', async () => {
  const { DB_URL } = await new Response(Deno.stdin.readable).json()
  assert.equal(new URL(DB_URL).hostname, '127.0.0.1')
  const client = new Client({ connectionString: DB_URL })
  await client.connect()
  try {
    await client.query(`
      CREATE TEMP TABLE user_roles (role TEXT);
      CREATE TEMP TABLE role_permissions (role TEXT, permission TEXT);
      INSERT INTO user_roles VALUES ('player');
    `)
    const postgres = {
      async queryRaw(sql: string, params?: unknown[]) {
        return (await client.query(sql.replaceAll('private.', 'pg_temp.'), params)).rows
      },
    }

    const before = await getMe('user', postgres)
    assert.equal(before.status, 200)
    assert.deepEqual(await before.json(), { id: 'user', roles: ['player'], permissions: [] })

    await client.query(`
      INSERT INTO user_roles VALUES ('moderator');
      INSERT INTO role_permissions VALUES
        ('player', 'game.play'), ('moderator', 'game.play'), ('moderator', 'game.manage');
    `)
    const after = await getMe('user', postgres)
    assert.equal(after.status, 200)
    assert.deepEqual(await after.json(), {
      id: 'user',
      roles: ['moderator', 'player'],
      permissions: ['game.manage', 'game.play'],
    })
  } finally {
    await client.end()
  }
})
