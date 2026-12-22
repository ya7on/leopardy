# Development

## Run locally

Use Godot 4.8, Docker, Node.js 24 and Make. Run commands from the repository root
with Docker running. The [Makefile](../Makefile) pins the Supabase CLI and Deno
versions and runs them through `npx`.

1. Run `make start` to start local Supabase and apply pending migrations and seeds.
2. Open [project.godot](../godot/project.godot) in Godot and press F5.
3. Sign in locally with `admin@example.test` and password `pass`. Open **Тестовая игра**
   under **My games** to see the board and your pawn.

The [local account seed](../supabase/seeds/local-users.sql) runs separately from
the [shared seeds](../supabase/config.toml). Running it again restores a missing
`player` role and preserves existing credentials, player progress and game state.
A finished game stays finished.

F5 and debug exports use the `.debug` settings for local Supabase at
`http://127.0.0.1:54321`. Release exports use the hosted project over HTTPS.
Keep secret and service role keys out of the client. Exported settings are readable.

## Checks

Choose the checks that cover the change. [CI](../.github/workflows/ci.yml)
runs `godot` and `supabase` in parallel on pull requests, pushes to `main`
and manual runs. A new push to `main` cancels any unfinished run for an
earlier push to that branch. Pull requests and manual runs are independent.

### Supabase

Run `make check`, the same target CI uses. It runs `make start`,
type-checks Edge Functions, lints the public schema and runs the
[pgTAP and Deno tests](../supabase/tests/) against local services.

### Godot

For script formatting and linting, use `uvx` from uv. For scene or
resource changes, check import and startup. Web export needs matching Godot
export templates.

```sh
uvx --from gdtoolkit==4.5.0 gdformat --check godot/scripts
uvx --from gdtoolkit==4.5.0 gdlint godot/scripts
godot --headless --path godot --import
godot --headless --path godot --quit
mkdir -p godot/build/web
godot --headless --path godot --export-release HTML5
```

For a manual sign-in check, try an incorrect password, then the local credentials.
Expect a recoverable error followed by the games list. Run
`godot --path godot --language ru` to check the Russian UI.

### Documentation

Compare descriptions and commands with their sources. Check relative links and
heading anchors, including inbound links to moved files.

## Preview the Web build

With local Supabase running, build the debug version of the
[HTML5 preset](../godot/export_presets.cfg) and serve it on loopback.

```sh
mkdir -p godot/build/web
godot --headless --path godot --import
godot --headless --path godot --export-debug HTML5
python3 -m http.server 5173 --bind 127.0.0.1 --directory godot/build/web
```

Open the [local preview](http://127.0.0.1:5173/). Rebuild after changing project
settings. Use separate origins for debug and release builds to keep saved sessions apart.

## Deployment

Only pushes to `main` publish to [GitHub Pages](https://ya7on.github.io/leopardy/).
The `godot` job uploads its HTML5 release. Once both checks pass, `deploy`
publishes that build through the `game` environment.

To retry publication, re-run `deploy` on the latest push to `main`. If the artifact
has expired, re-run the entire workflow. Re-running an older push can cancel
a newer run and publish the older build.

Configure Supabase deployment separately in the
[GitHub integration](https://supabase.com/docs/guides/deployment/branching/github-integration).
Use the repository root as the working directory and enable production deployment
from `main`. Verify the migrations and Edge Functions in the target project.
Enable email sign-in and provision confirmed accounts. Check both
[role and permission assignments](supabase/architecture.md#roles-and-permissions).
An account with the `player` role needs that role to grant `game.play`.
The [role seed](../supabase/seeds/rbac.sql) adds the mapping if missing.
