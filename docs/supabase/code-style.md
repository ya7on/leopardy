# Supabase code style

Use uppercase for SQL keywords and built-in data types.
Use this rule for migrations, seeds, tests and embedded SQL.
Do not change the case of identifiers and string literals.

## Repository queries

For each entity, keep queries, row types and input types in one [repository file](../../supabase/functions/_shared/repo/).
If the code does not call a method, do not add it.
Import each repository as a namespace. For example, [get-me](../../supabase/functions/get-me/index.ts) uses `rbac`.

- Use `db` of type `QueryExecutor` as the first parameter.
  Put the other parameters in a named input type, for example `ListGrantsInput`.
- Return rows directly. Use named `*Row` types for full rows, partial rows and joins.
  [GrantRow](../../supabase/functions/_shared/repo/rbac.ts) is an example.
  Do not add this suffix to [DTOs](../../supabase/functions/_shared/dto.ts). For example, use `Game`.
- For a scalar result, put the row type directly in `db.query()`.
  Return the value directly. For an example, refer to [isParticipant](../../supabase/functions/_shared/repo/players.ts).

For a read, select the prefix that agrees with the necessary result.
The [tile queries](../../supabase/functions/_shared/repo/tiles.ts) show all three results.

| Prefix | Return type | Result if the query returns no rows |
| --- | --- | --- |
| `get` | `Promise<T>` | Throw `NotFoundError` |
| `find` | `Promise<T \| null>` | Return `null` |
| `list` | `Promise<T[]>` | Return `[]` |
