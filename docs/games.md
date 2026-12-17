# Games and players

## Game timing

The [games migration](../supabase/migrations/20261217000000_games.sql) creates
`public.games`. PostgreSQL generates a UUID when the caller omits `id`.
Supply `starts_at` as an instant in the past, present or future. Both timestamps
use `TIMESTAMPTZ`. Include a UTC offset or `Z` when passing timestamps as text.

A game starts as soon as its start time arrives. To find games in progress, use

```sql
SELECT id, starts_at
FROM public.games
WHERE starts_at <= NOW() AND finished_at IS NULL;
```

Leave `finished_at` empty until the game ends. Record the actual finish time
at or after `starts_at`. No scheduled job or stored status is needed.

## Players

The [players migration](../supabase/migrations/20261217000100_players.sql)
stores one row per game and Auth user in `public.players`. The primary key
is `(game_id, user_id)`. Inserting a player sets `joined_at` to `NOW()` by
default. A user starts each game on cell zero with zero coins.

`position` is the current cell on a linear board, counting from zero.
The database enforces a nonnegative position and coin balance. The schema
does not yet define the last cell. Foreign keys prevent deletion of a game
or Auth user while any player row references it.

Both tables have row level security enabled. The `anon` and `authenticated`
roles have no direct access to either table.
