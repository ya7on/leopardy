# Games and players

The [games migration](../supabase/migrations/20261217000000_games.sql) creates
`public.games` and `public.players`.

## Games

PostgreSQL generates a UUID when the caller omits `id`. The display name
(`name`) is optional. Use `NULL` for an unnamed game. Names can repeat.
Leave name validation to the Edge Functions that create or edit games.

Supply `starts_at` as an instant in the past, present or future. Both timestamps
use `TIMESTAMPTZ`. Include a UTC offset or `Z` when passing timestamps as text.

A game starts as soon as its start time arrives. To find games in progress, use

```sql
SELECT id, name, starts_at
FROM public.games
WHERE starts_at <= NOW() AND finished_at IS NULL;
```

Leave `finished_at` empty until the game ends. Record the actual finish time
at or after `starts_at`. No scheduled job or stored status is needed.

## Players

`public.players` stores one row per game and Auth user. The primary key
is `(game_id, user_id)`. A user starts each game on cell zero with zero coins.

`position` is the current cell on a linear board, counting from zero.
The database enforces a nonnegative position and coin balance. The schema
does not yet define the last cell. Foreign keys prevent deletion of a game
or Auth user while any player row references it.

Both tables have row level security enabled. The `anon` and `authenticated`
roles have no direct access to either table.

## Row timestamps

Both tables default `created_at` and `updated_at` to `NOW()` on insert.
`games.created_at` records when the game was created, independently of
`starts_at`. `players.created_at` records when the user joined that game.

Set `updated_at` explicitly in each update. No trigger changes it automatically.

```sql
UPDATE public.players
SET position = $1, coins = $2, updated_at = NOW()
WHERE game_id = $3 AND user_id = $4;
```
