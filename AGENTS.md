# Project guidelines

## Language and documentation

- Use English for all documentation, including `README.md`, `docs/`, and this file,
  as well as code comments and identifiers. Preserve the current UI language.
- Keep the root README focused on current user-facing behavior. Put development
  and architecture notes in `docs/`. Update affected documentation with the code.

## Code organization

- Keep modules small and focused. The static site lives in `frontend/public/`.
- Edit SQL functions and grants in `supabase/schemas/functions/`. Use
  `CREATE OR REPLACE FUNCTION` and `make functions` for local updates.
  Body edits need no migration.
- For structural changes, edit `supabase/schemas/`, run `make migration name=describe_change`
  and commit the reviewed SQL in `supabase/migrations/`. Keep data changes and
  function removals in migrations. See [database workflow](docs/database.md).

## Supabase testing and CI

- Test observable behavior. Add regression tests for bug fixes.
- Use pgTAP in `supabase/tests/` for functions, constraints, triggers, and RLS.
  Cover allowed and denied operations for each policy under the relevant roles.
- Run tests only against local Supabase. Never use production credentials.
- Run `make check` from the repository root after database changes. It starts
  local PostgreSQL, applies migrations and functions, checks the schema,
  lints the public schema, and runs pgTAP and browser tests. Keep CI and local
  checks in the same Makefile target.

## Git workflow

- Use focused Conventional Commits. In the main checkout, only commit, push,
  or open a PR when explicitly requested.
- In a linked worktree, use one branch and PR per task. After checks pass,
  push and open the PR ready for review unless the user requests otherwise.
  Summarize the changes and checks, and push follow-ups to the same branch.
- Keep the PR current with `main` and require passing CI before merging.
  Only merge or enable auto-merge at the user's explicit request.
