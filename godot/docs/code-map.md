# Code map

- `project.godot` sets the main scene, renderer, production Supabase settings
  and local debug overrides.
- `scenes/main.tscn` and `scripts/main.gd` switch from sign-in to the games
  screen and invoke `get-me` after sign-in.
- `scenes/auth/auth_screen.tscn` and `scripts/auth/auth_screen.gd` handle
  email and password input and show sign-in errors.
- `scenes/games/games_screen.tscn` and `scripts/games/games_screen.gd` load
  the user's games with `list-games` and create one `scenes/games/game_card.tscn`
  instance per game in a scrollable column.
- `scripts/models/get_me_response.gd` and `scripts/models/list_games_response.gd`
  convert Edge Function payloads into typed responses. `scripts/models/game.gd`
  maps each game to snake_case fields and keeps UTC timestamps as strings.
- `scripts/supabase/http.gd` sends HTTP requests and returns the status,
  raw response bytes and transport errors.
- `scripts/supabase/supabase.gd` builds project URLs and headers, adds the
  access token when signed in and handles JSON requests and responses.
  In the same directory, `auth.gd` manages the session in memory and
  `functions.gd` invokes Edge Functions.
- `translations/translations.csv` supplies Russian and English UI strings.
- `scripts/` holds GDScript files. See [code style](code-style.md).
- `assets/sources/` holds editable originals and `assets/exports/` holds game assets.
- `export_presets.cfg` defines the HTML5 export.
