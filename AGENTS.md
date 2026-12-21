# Project guidelines

## Collaboration and decision-making

- Treat questions, suggestions, and exploratory discussions as discussion.
  Only modify code when explicitly asked to implement something.
- If the requested approach is technically infeasible or has significant
  limitations, stop and explain why before writing code.
- Present viable alternatives, their trade-offs, and your recommendation.
  Wait for the user's decision before implementing an alternative.
- Do not silently substitute a different implementation approach.
- Ask before introducing new dependencies, architectural abstractions,
  or changes to established patterns.
- Keep implementations as simple as possible. Avoid abstractions for
  hypothetical future requirements.
- Limit changes to the agreed scope. Suggest additional improvements
  separately.

## Language and documentation

- Use English for all documentation, including `README.md`, `docs/`, and this file,
  as well as code comments and identifiers. Preserve the current UI language.
- Write SQL keywords and built-in data types in UPPERCASE, including in migrations,
  tests and embedded SQL. Keep identifiers and string literals in their original case.
- Keep the root README focused on current user-facing behavior. Put development
  and architecture notes in `docs/`. Update affected documentation with the code.

## Code organization

- Keep modules small and focused. The Godot project lives in `godot/`.
  Follow `godot/AGENTS.md` for scenes, scripts and assets.
- For Edge Functions, keep one file per entity in `supabase/functions/_shared/repo/`.
  Group its row types, input types and SQL query functions in that file.
  Use named `*Row` types for objects returned by repository functions,
  including partial rows and joins (e.g. `GameRow`, `GrantRow`). Keep DTO
  names such as `Game` free of the suffix.
  For scalar results, type the row inline in `db.query()` and return the
  value directly (e.g. a boolean or an ID).
  Use namespace imports such as `rbac.listGrants(db, { userId })`.
  Give each query with parameters beyond `db` a named input type.
- Use `pg` from `_shared/db.ts` for all Edge Function SQL. For a single
  statement, use `connect()` and release the client in `finally`.
  Use `transaction()` for atomic steps on one client.
  Call `db.query()` with bound parameters and return models directly.
- Server connections can bypass RLS. Take the caller's ID from verified
  `userClaims.id` and filter user-owned reads and updates by `user_id` in SQL.
  An update may use the primary key alone when a `SELECT ... FOR UPDATE`
  filtered by that `user_id` locked the row in the same transaction. Use the
  key returned by that query. Derive IDs for related writes from scoped
  queries. Never trust an owner ID from the request body.
- Name repository reads by the result the caller expects. Add only the
  methods needed by current callers.
  - `get...` returns `Promise<T>` and throws `NotFoundError` if no row matches.
  - `find...` returns `Promise<T | null>` and resolves to `null` if no row matches.
  - `list...` returns `Promise<T[]>` and resolves to `[]` if no rows match.
- Check for a missing row on writes only when a required write can
  succeed without affecting a row, such as an `UPDATE`. Let exceptions
  propagate through `transaction()` to `withErrors()`. Build HTTP responses
  in the handler or middleware.
- Put schema changes in `supabase/migrations/` so a clean database can reproduce them.

## Supabase testing and CI

- Test observable behavior. Add regression tests for bug fixes.
- Use pgTAP in `supabase/tests/` for functions, constraints, triggers, and RLS.
  Cover allowed and denied operations for each policy under the relevant roles.
- Run tests only against local services, including local Supabase. Mock external
  providers such as Telegram. Never use production credentials.
- Run `make check` from the repository root after database changes. It starts
  local PostgreSQL, lints the public schema, and runs pgTAP. Keep CI and local
  checks in the same Makefile target.

## Git workflow

- Use focused Conventional Commits. In the main checkout, only commit, push,
  or open a PR when explicitly requested.
- In a linked worktree, use one branch and PR per task. After checks pass,
  push and open the PR ready for review unless the user requests otherwise.
  Summarize the changes and checks, and push follow-ups to the same branch.
- After opening a PR, avoid actively waiting for CI. If follow-up is needed,
  schedule a callback to resume work when the checks finish.
- Keep the PR current with `main` and require passing CI before merging.
  Only merge or enable auto-merge at the user's explicit request. When the
  user requests a merge and CI is pending, prefer GitHub auto-merge if it
  waits for the required checks.
