# Development

## Run locally

Use Godot 4.8, Docker, Node.js 24 and Make.
The [Makefile](../Makefile) gives the versions of the Supabase CLI and Deno.
It runs the two tools with `npx`.

1. Start Docker.
2. From the repository root, run `make start`.
   This command starts local Supabase and applies pending migrations and seeds.
3. Open [project.godot](../godot/project.godot) in Godot.
4. Press F5.
5. Sign in locally with `admin@example.test` and the password `pass`.
6. In **My games**, open **Тестовая игра**. The screen shows the board and your pawn.

The [local account seed](../supabase/seeds/local-users.sql) runs independently of the [shared seeds](../supabase/config.toml).
If the `player` role is missing, the next seed operation restores it.
The seed keeps the existing credentials, player progress and game state.
A completed game does not start again.

F5 and debug exports use the `.debug` settings for local Supabase at `http://127.0.0.1:54321`.
Release exports use the hosted project with HTTPS.
Users can read the exported settings. Keep secret keys and service role keys out of the client.

## Checks

Run commands from the repository root with Docker in operation.
Select the checks for the change.

[CI](../.github/workflows/ci.yml) runs the `godot` and `supabase` jobs in parallel for pull requests, pushes to `main` and manual runs.
A new push to `main` cancels a run in progress for a previous push to that branch.
For pull requests and manual runs, each workflow run has a different concurrency group.
These runs do not cancel each other.

### Supabase

Run `make check`. CI uses the same target.
It runs `make start`, does a type check of the Edge Functions and lints the public schema.
Then it runs the [pgTAP and Deno tests](../supabase/tests/) with local services.

### Godot

For script format and lint checks, use `uvx` from uv.
After scene or resource changes, examine the import and startup results.
For Web export, use the export templates for the installed Godot version.

```sh
uvx --from gdtoolkit==4.5.0 gdformat --check godot/scripts
uvx --from gdtoolkit==4.5.0 gdlint godot/scripts
godot --headless --path godot --import
godot --headless --path godot --quit
mkdir -p godot/build/web
godot --headless --path godot --export-release HTML5
```

#### Manual sign-in test

1. Try an incorrect password. The client shows a recoverable error.
2. Try the local credentials. The client shows the list of games.
3. For a test of the Russian UI, run `godot --path godot --language ru`.

### Documentation

Compare descriptions and commands with their sources.
Examine relative links and heading anchors.
After a file move, also examine the links to that file.

## Preview the Web build

With local Supabase in operation, use these commands for the [HTML5 preset](../godot/export_presets.cfg).
They make a debug build and start a server on the loopback address.

```sh
mkdir -p godot/build/web
godot --headless --path godot --import
godot --headless --path godot --export-debug HTML5
python3 -m http.server 5173 --bind 127.0.0.1 --directory godot/build/web
```

Open the [local preview](http://127.0.0.1:5173/).
After a change to project settings, make a new build.
Use different origins for debug and release builds to keep saved sessions apart.

## Deployment

Only pushes to `main` publish the game to [GitHub Pages](https://ya7on.github.io/leopardy/).
The `godot` job uploads the HTML5 release.
After the two checks give satisfactory results, the `deploy` job uses the `game` environment to publish that build.

If you run the workflow again for a previous push to `main`, it can cancel a subsequent run.
It can also publish the build from that previous push.
To try the deployment again, start the `deploy` job again for the last push to `main`.
If the artifact expired, run the full workflow again.

Supabase has a different deployment procedure.

1. In the [GitHub integration](https://supabase.com/docs/guides/deployment/branching/github-integration), set the working directory to the repository root.
2. Enable production deployment from `main`.
3. Examine the migrations and Edge Functions in the target project.
4. Enable email sign-in.
5. Create accounts with confirmed email addresses.
6. Examine the [role and permission assignments](supabase/architecture.md#roles-and-permissions).

For game access, the `player` role must give the account the `game.play` permission.
If this assignment is missing, the [role seed](../supabase/seeds/rbac.sql) adds it.
