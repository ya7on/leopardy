# Code map

- `project.godot` sets the main scene, renderer, production Supabase settings
  and local debug overrides.
- `scenes/main.tscn` and `scripts/main.gd` connect the sign-in form to Supabase
  and invoke `get-me` after sign-in.
- `scenes/auth/auth_screen.tscn` and `scripts/auth/auth_screen.gd` handle
  email and password input and show the result.
- `scripts/supabase/supabase.gd` creates a shared HTTP client. In the same
  directory, `http.gd` sends JSON requests and handles errors, `auth.gd` manages
  the session in memory and `functions.gd` calls Edge Functions with its token.
- `translations/translations.csv` supplies Russian and English UI strings.
- `scripts/` holds GDScript files. See [code style](code-style.md).
- `assets/sources/` holds editable originals and `assets/exports/` holds game assets.
- `export_presets.cfg` defines the HTML5 export.
