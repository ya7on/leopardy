# Game timing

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

Row level security is enabled. The `anon` and `authenticated` roles have no
direct access to the table.
