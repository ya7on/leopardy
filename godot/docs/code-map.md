# Code map

- `project.godot` sets the main scene, renderer, production Supabase settings
  and local debug overrides.
- `scenes/main.tscn` and `scripts/main.gd` connect the sign-in form to Supabase
  and invoke `get-me` after sign-in.
- `scenes/auth/auth_screen.tscn` and `scripts/auth/auth_screen.gd` handle
  email and password input and show the result.
- `scripts/supabase/supabase.gd` creates the client. In the same directory,
  `auth.gd` handles password sign-in and keeps the session in memory.
  `functions.gd` calls Edge Functions with the current access token.
- `translations/translations.csv` supplies Russian and English UI strings.
- `scripts/` holds GDScript files. See [code style](code-style.md).
- `assets/sources/` holds editable originals and `assets/exports/` holds game assets.
- `export_presets.cfg` defines the HTML5 export.
