# Development

## Run locally

Use Godot 4.8, Docker, Node.js 24 and Make.

The [Makefile](../Makefile) gives the versions of the Supabase CLI and Deno.
It runs the two tools with `npx`.

1. Start Docker.
2. From the repository root, run `make start`.
   This command starts local Supabase and applies pending migrations and [seeds](../supabase/seeds/).
3. Open [project.godot](../godot/project.godot) in Godot.
4. Press F5.
5. If the sign-in form opens, enter a [display name](supabase/architecture.md#user-metadata).
   Press **Sign in as guest**.
6. In **My games**, select **Default board**.
7. Press **Create**. The screen shows the board and your pawn.
8. On a second client with a different account, enter the join code and press **Join**.
9. On the first client, wait until the board shows the two pawns. Press **Start game**.

For anonymous sign-in with local Supabase Auth, only a display name is necessary.
For `POST /auth/v1/signup`, send `{"data": {"display_name": "Leo"}}` without an email address or a password.

After a change to `auth.enable_anonymous_sign_ins` in [config.toml](../supabase/config.toml), run `npx --yes supabase@3.6.0 stop`.
Then run `make start`.

F5 and debug exports use the `.debug` settings for local Supabase at `http://127.0.0.1:54321`.
The itch.io build uses the hosted Supabase project with HTTPS.
Users can read the exported settings.

Keep secret keys and service role keys out of the client.

## Checks

Run commands from the repository root.
For Supabase checks and the manual Godot tests, start Docker.
Select the checks for the change.

[CI](../.github/workflows/ci.yml) runs for pull requests and manual runs.
The `godot` and `supabase` jobs run independently of each other.
A new CI run for a pull request cancels the previous run for the same pull request.
It does not cancel manual runs or runs for other pull requests.
Before a merge into `main`, the pull request branch must include all changes from `main`.
The two checks must give satisfactory results.

### Supabase

Run `make check`.

CI uses the same target.
It runs `make start`, does a type check of the Edge Functions and lints the public schema.
Then it runs the [pgTAP and Deno tests](../supabase/tests/) with local services.

The Deno tests change prices and gift weights in the local catalog. The tests then restore the initial values.

During these tests, do not buy items or roll the die in the same local project.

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

#### Manual test for fatal error reports

1. In a local [release build](#deployment), set `sentry/url` to a local mock server URL.
   Set `supabase/url` to an empty string to cause a startup error.
2. Set the mock server to send HTTP 200 after 0.5 seconds. Start the Web build.
   Make sure that the client shows the alert after the response.
3. Keep the alert open for 3 seconds.
   Before you close it, make sure that the server received one report with level `fatal` and message `SUPABASE_INVALID_URL`.
   Make sure that the call stack includes `res://scripts/supabase/supabase.gd` in the `filename` field.
   Make sure that `in_app` is `true` for each frame with a `res://` path.
   Close the alert. Make sure that the client stops.
4. Set the server to send the response after 5 seconds. Start the build again.
   Make sure that the client shows the alert approximately 2 seconds after the request starts.
   Close the alert. Make sure that the client stops.
5. Make a new release build with an empty `sentry/url`. Start the build and close the alert.
   Make sure that the client sends no request to the mock server.

#### Manual sign-in test

For this test, use a local client with no saved refresh token.
Make sure that local Supabase is in operation.

For the password test, create a local email account with `POST /auth/v1/signup`.
Include `email`, `password` and `"data": {"display_name": "Leo"}` in the request body.

1. For the Russian UI, run `godot --path godot --language ru`.
   For the English UI, run `godot --path godot --language en`.
2. Enter the email address of the local account.
3. Try an incorrect password. The client shows a recoverable error.
4. Close the error message.
5. Sign in with the correct password. The client shows the list of games.

For the guest sign-in test, use a local client with no saved refresh token.

1. Enter `Лео_7` in the **Display name** field.
2. Press **Sign in as guest**. The client shows an empty list of games.
3. Close the client.
4. Start the client again. The client restores the guest session.

#### Manual game start test

Use two local clients with different accounts on local Supabase.

1. On the first client, select **Default board** in **My games**.
2. Press **Create**. Wait until the client shows the board.
3. Make sure that **Start game** is disabled. Read the join code above **Start game**.
   On the other client, enter the join code and press **Join**.
   Wait until this client shows the board.
   The other player sees the same code above **Waiting for the game to start**.
   Make sure that each client shows the two pawns side by side on the start platform.
   Only the creator sees **Start game**.
4. As the creator, press **Start game**.
5. Before a roll, make sure that each client shows the turn label and the game buttons.
   The clients do not show the join code.
   Only the game creator can use **Roll the die**, **Inventory** and **Shop** on the first turn.
6. As the creator, press **Roll the die**.
   Make sure that each client shows the other player's pawn in the center of the start platform.
   Make sure that the pawn of the creator is in the center of its tile.
   Only the other player can use **Roll the die**, **Inventory** and **Shop** on the next turn.
   The other player sees the pawn at close range. The creator sees the map.
7. Continue until one player wins. Make sure that both cameras stay with the winner.

#### Manual test for effect tokens

1. Do steps 1 thru 4 of the [game start test](#manual-game-start-test).
2. Continue until the current player gets a **Cursed die** or has 5 coins.
   If necessary, buy the die in the shop.
3. In **Inventory**, use the die on the current player.
   Make sure that one purple [token](godot/architecture.md#effect-tokens) moves to the pawn.
   The turn menu shows **Curse · 1 roll**.
4. Select **Map**. Make sure that **1–3** shows above the pawn and in the row for that player.
5. Put the pointer on one symbol. Select the other symbol.
   Each symbol must show the same player name and the same effect.
6. Roll the die. Make sure that the result is 1 thru 3.
   Unless the pawn stops on a curse tile, both clients must remove the token and the two symbols.
7. Do steps 2 thru 5 again. As the creator, skip the turn.
   Make sure that both clients remove the token and the two symbols.

#### Manual test for the board and items

1. Start a [game with two players](#manual-game-start-test). Select **Map**.
2. Examine the [board](godot/architecture.md#board-layout) in a wide window and in a narrow window.
   Make sure that the cardboard includes the full path, the start and the finish.
3. On the default board, examine the arrows at positions 2 and 13.
   The destinations are 7 and 8. A portal move gives no bonus at either destination.
4. Use **Cursed die** and then **Golden die** on the same player before a roll.
   Make sure that the gold token replaces the purple token.
   The next roll for that player must give 4, 5 or 6.
5. When a player stops on a curse tile, examine the tokens on both clients.
   Each player must have one purple token for the next turn.
6. For each [item](game/rules.md#purchases-and-gifts), compare the balances on both clients after use.

#### Manual test for pawn scale

Use three local clients with different accounts on local Supabase.

1. Do steps 1 thru 3 of the [game start test](#manual-game-start-test) with two clients.
2. On the third client, enter the same code and press **Join**.
3. In the Godot **Remote** scene tree, examine the **Scale** of each `Pawn` node.
   Make sure that each axis has a value of 0.4.
4. As the creator, press **Start game**.
5. Press **Roll the die**.
6. After the pawn moves, do step 3 again.

#### Manual test for the name of a new player

Use the two local clients from the [game start test](#manual-game-start-test).
For the creator, use a temporary copy of the client.

1. In the copy, put `await get_tree().create_timer(30.0).timeout` at the start of [GameScreen._load_user()](../godot/scripts/game/game_screen.gd).
2. Do steps 1 thru 3 of the [game start test](#manual-game-start-test).
   The 30-second interval starts when the creator's client receives `player.created`.
3. During this interval, press **Start game** as the creator.
4. Press **Roll the die** to move the creator's pawn to a tile.
5. On the creator's client, put the pointer on the pawn at the start.
   Make sure that the label shows **Player #2** or **Игрок №2** and a balance of 0.
6. Keep the pointer on the pawn until the client gets the response.
   Make sure that the label shows the other player's name and a balance of 0.

#### Manual test for events during board load

Use the two local clients from the [game start test](#manual-game-start-test) and the local [game API](game/api.md#edge-functions).
For the creator, use a temporary copy of the client.

1. In the copy, insert `await get_tree().create_timer(30.0).timeout` immediately before `GameState.clear()` in [GameScreen.open()](../godot/scripts/game/game_screen.gd).
2. Create a game and open it as the creator.
3. During the 30-second interval, get `joinCode` from `list-games` as the creator.
   Join the game on the other client.
4. Before the interval ends, call `start-game`, then `roll-dice`, as the creator.
5. When the board opens, make sure that the creator sees both pawns and **Another player's turn**.
   The creator's pawn is at its new position without a walk animation.
   The camera shows the other player.
6. On the other client, press **Roll the die**.
   Make sure that both clients show the pawn movement and the change to the creator's camera.

### Documentation

Compare descriptions and commands with their sources.
Examine relative links and heading anchors.
After a file move, also examine the links to the file at its new location.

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
Use different origins for debug and release builds. Then the two builds use different storage for saved sessions.

## Deployment

For a local release build, make `godot/override.cfg` with the settings for the target project.
Set `url` and `publishable_key` in the `[supabase]` section.
For error reports, set `url` in the `[sentry]` section to the Sentry envelope URL.
Git ignores this file. The HTML5 preset includes it in the build.

### Deploy the prototype to GitHub Pages

The [Prototype workflow](../.github/workflows/prototype.yml) publishes the HTML5 game to [GitHub Pages](https://ya7on.github.io/leopardy/) only on pushes to `prototype`.
In the `prototype` environment, permit deployments only from the `prototype` branch.
Use the production values of `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` from the `itch.io` environment.
In `prototype`, set the `SENTRY_ENVELOPE_URL` secret to the envelope URL for the prototype Sentry project.
The HTML5 build includes this URL with its public key.
If the secret is missing or empty, the job stops before export.

### Deploy to itch.io

The [Itch Deploy workflow](../.github/workflows/itch-deploy.yml) runs only for pushes to `main` with changes in `godot/`.
GitHub Actions puts deployments to itch.io in the `itch-deploy` queue.
Only one deployment in this queue can be in progress at a time.

The `deploy` job writes the public Sentry and Supabase settings to `godot/override.cfg`.
If one of the three variables is missing or empty, the job stops before export.
The job uses the first seven characters of the commit SHA for `application/config/version` and the version on itch.io.
It makes an HTML5 release build from the commit on `main`.
Then it uses Butler to publish this build to the `html5` channel on itch.io.
If the build is the same as the last build on this channel, Butler does not upload it again.

For a project at `https://username.itch.io/game-slug`, use these settings in the `itch.io` environment on GitHub.

| Name | Type | Value |
| --- | --- | --- |
| `ITCH_USERNAME` | Variable | `username` |
| `ITCH_PROJECT` | Variable | `game-slug` |
| `SENTRY_ENVELOPE_URL` | Variable | Sentry envelope URL with the public key |
| `SUPABASE_URL` | Variable | HTTPS URL of the Supabase project |
| `SUPABASE_PUBLISHABLE_KEY` | Variable | Publishable key of the Supabase project |
| `BUTLER_API_KEY` | Secret | Your itch.io API key |

On itch.io, set the project type to **HTML**.
After the first upload, select **Playable in browser** for the [`html5` channel](https://itch.io/docs/butler/pushing.html).

If you run the Itch Deploy workflow again for a previous push, it can publish the game from that commit.

To try the deployment again, select the last push to `main` with changes in `godot/`.
Run the Itch Deploy workflow again for that push.

### Deploy Supabase

The [Supabase Deploy workflow](../.github/workflows/supabase-deploy.yml) starts manually or on a push to `main` with changes in `supabase/`.
Only the `main` branch has access to the `supabase` environment.
GitHub Actions runs one deployment at a time in the `supabase-deploy` queue.
The itch.io deployment runs independently.

**CAUTION** Use this workflow only for the development project.
Each deployment removes all game data, even if only the tests change.
The `--prune` option removes remote Edge Functions that are missing from the commit.

Use these settings in the `supabase` environment on GitHub.

| Name | Type | Value |
| --- | --- | --- |
| `SUPABASE_PROJECT_ID` | Variable | ID of the development project |
| `SUPABASE_CLI_VERSION` | Variable | Supabase CLI version from the [Makefile](../Makefile) |
| `SUPABASE_ACCESS_TOKEN` | Secret | Supabase access token for the development project only |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | Variable | Base URL of the Grafana Cloud OTLP endpoint, without `/v1/logs` |
| `GRAFANA_OTLP_AUTH` | Secret | Full value of the `Authorization` header (`Basic <base64>`), without `Authorization=` |

For a scoped Supabase access token, the `edge_functions_secrets_write` permission is necessary for `secrets set`.
The `logs:write` permission is necessary for the Grafana Cloud token.

1. In GitHub, give only the `main` branch access to the `supabase` environment.
2. In the [Supabase GitHub integration](https://supabase.com/docs/guides/deployment/branching/github-integration), turn off **Deploy to production** to prevent two deployments.
3. Compare `SUPABASE_PROJECT_ID` with the ID of the development project in the Supabase Dashboard.
4. In the Supabase Dashboard, turn on anonymous sign-in for the development project.
5. For a manual deployment, select **Supabase Deploy** in GitHub Actions. Select **Run workflow** for `main`.

The job uses `secrets set` to write the two Grafana values to the Edge Function secrets.
If a value in the table is empty or `secrets set` returns an error, the job stops before the database reset.
The `db reset` command removes the user schemas and runs the [migrations](../supabase/migrations/) and [seeds](../supabase/seeds/).
Then the job runs `functions deploy --prune`.
The workflow does not change the Auth settings.

To deploy the current version again, start a new manual deployment from `main`.
If you run an old job again, it can remove newer Edge Functions.

For local development, put each new seed in a new SQL file.
A change to the contents alone does not run the SQL again with `make start`.

#### Set up email accounts

1. Enable email sign-in.
2. Create each email account with a confirmed email address and a [display name](supabase/architecture.md#user-metadata).
   For `POST /auth/v1/signup`, include `"data": {"display_name": "Leo"}` in the request body.
3. Examine `private.role_permissions` for the two [permissions](supabase/architecture.md#roles-and-permissions) of the `admin` role.
   If a permission is missing, run the [role seed](../supabase/seeds/rbac.sql) in the target database.

The role seed does not give the `admin` role to a user.

### Give a user access to a game

1. Select a board with one or more tiles at positive positions.
2. If a new game is necessary, create a row in `public.games`.
   Use the selected `board_id` and keep `started_at` at `NULL`.
   Set `created_by` to the Auth UUID of the game creator.
   Set `join_code` to a [join code](game/api.md#edge-functions) that no other game has.
   Set `state` to `{"type":"lobby"}`.
3. Select the game on this board.
4. If the user is not a player in this game, add a row to `public.players`.
   For this row, use the game ID in `game_id` and the Auth UUID in `user_id`.

### Start a game

1. Sign in as the game creator.
2. Make sure that the game has two or more players and that the creator is one of them.
   Make sure that `startedAt` is `null`.
3. Send [`start-game`](game/api.md#edge-functions) with the game ID in `gameId`.
4. Examine `game.startedAt` in the response for the start time.
