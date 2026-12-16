# Database workflow

Use Node.js, Docker and the PostgreSQL client (`psql`). Run `make check` from
the repository root to start local Supabase, apply migrations and functions,
check the schema, lint it and run pgTAP and the browser tests.

## SQL functions

Edit the [function files](../supabase/schemas/functions/) and their tests.
Run `make functions` to refresh a running local database, or `make check` for
the full suite. Commit the SQL and tests. Body changes need no migration.

Each file contains `CREATE OR REPLACE FUNCTION` and its grants. Numeric prefixes
put dependencies first. Local checks and deployment run all files with `psql`
in one transaction. A failure rolls back the whole function update. Migrations
that completed before that transaction remain applied.

Deleting a file leaves its function in an existing database. Use a versioned
migration to retire old signatures when removing or renaming a function,
changing argument types or replacing a return type. Account for dependent
objects before dropping a function.

## Tables, types and data

1. Edit the [schema declarations](../supabase/schemas/). Keep RLS and grants
   with the object. Generate structural migrations before editing functions
   that depend on the new structure.
2. Run `make migration name=describe_change` and review the generated SQL in
   [migrations](../supabase/migrations/). Keep deployed migrations intact.
   Write data changes such as the initial `player` → `game.play` mapping in
   versioned migrations.
3. Update pgTAP tests and run `make check`. Commit the declarations, migrations
   and tests together.

Use the Make targets for [declarative sync](https://supabase.com/docs/guides/local-development/declarative-database-schemas).
The [wrapper](../supabase/sync-schema.sh) adds current functions to a temporary
copy of migration history for comparison. This keeps body edits out of generated
migrations while CI still detects missing structural changes. Running raw
`supabase db schema declarative sync` would include the functions.

## Deployment

Set the GitHub Actions repository secret `SUPABASE_DB_URL` to the target
project's PostgreSQL session pooler URI from Supabase Connect. Use a URL-encoded
password and require TLS (`sslmode=require`). Keep it out of the frontend.

After checks pass on a push to `main`, GitHub Actions runs `make deploy` for
the current branch head. It pushes pending migrations and then applies all
functions, even when there are no new migrations. A missing secret skips
deployment with a warning. After configuring it, push to `main` or rerun the
latest main push workflow. Pull requests only run local checks.

A plain `supabase db push` or `db reset` only installs the migration history.
Follow a local reset with `make functions`. Vercel only builds the site.
