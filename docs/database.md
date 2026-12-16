# Database workflow

The [declarative schema](../supabase/schemas/) describes the current application
objects. Each file contains one object and its access rules. For example, edit
[`authorize.sql`](../supabase/schemas/public/functions/authorize.sql) to change
the permission check. Supabase manages the underlying Auth schema.

## Change the schema

1. Edit the relevant SQL files in `supabase/schemas/`. Keep grants and RLS
   settings next to the object. Add or update pgTAP tests in `supabase/tests/`.
2. From the repository root, run `make migration name=change_authorize` with a
   descriptive name. The pinned Supabase CLI compares the declarations with
   [migration history](../supabase/migrations/) and writes the difference
   without applying it. Edits made only in Studio are invisible to this step.
3. Review the generated SQL, especially drops and privilege changes. Keep data
   changes in versioned migrations. For example, the
   [RBAC migration](../supabase/migrations/20261216000000_tournament_rbac.sql)
   inserts the initial `player` → `game.play` mapping. Schema diffs omit rows.
4. Run `make check`. It applies pending migrations locally, checks for any
   remaining schema differences, lints the public schema and runs the tests.
   CI runs the same command and fails if a schema change lacks a migration.
5. Commit the declarations, migration and tests together. Keep deployed
   migrations intact. Apply pending migrations through the project's Supabase
   deployment process. CI and Vercel do not update the hosted database.

See [Supabase declarative database schemas](https://supabase.com/docs/guides/local-development/declarative-database-schemas)
for the `pg-delta` workflow and its limitations.
