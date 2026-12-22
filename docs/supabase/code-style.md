# Supabase code style

Write SQL keywords and built-in data types in uppercase in migrations,
seeds, tests and embedded SQL. Preserve the case of identifiers and string
literals.

## Repository queries

Keep each entity's queries, row types and input types together in one
[repository file](../../supabase/functions/_shared/repo/). Add only methods
needed by current callers. Import each repository as a namespace, as
[get-me](../../supabase/functions/get-me/index.ts) does with `rbac`.

- Use `QueryExecutor` for the first parameter, `db`. Group any remaining
  parameters in a named input type such as `ListGrantsInput`.
- Return rows directly. Use named `*Row` types for full rows, partial rows
  and joins, such as [GrantRow](../../supabase/functions/_shared/repo/rbac.ts).
  Omit the suffix from [DTOs](../../supabase/functions/_shared/dto.ts) such
  as `Game`.
- For a scalar result, type the row inline in `db.query()` and return the
  value directly, as [isParticipant](../../supabase/functions/_shared/repo/players.ts)
  does.

Name reads by the result the caller expects. The
[tile queries](../../supabase/functions/_shared/repo/tiles.ts) illustrate
all three cases.

| Prefix | Return type | No matching row |
| --- | --- | --- |
| `get` | `Promise<T>` | Throw `NotFoundError` |
| `find` | `Promise<T \| null>` | Return `null` |
| `list` | `Promise<T[]>` | Return `[]` |
