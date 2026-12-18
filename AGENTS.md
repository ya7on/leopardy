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

- Keep modules small and focused. The static site lives in `frontend/public/`.
- For Edge Functions, keep one file per entity in `supabase/functions/_shared/repo/`.
  Group its row types, input types and SQL query functions in that file.
  Use namespace imports so callers can write `players.move(db, { playerId, steps })`.
  Give each query with parameters beyond `db` a named input type. Call `query`
  from `db.ts` and return models directly.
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
- Keep the PR current with `main` and require passing CI before merging.
  Only merge or enable auto-merge at the user's explicit request.
