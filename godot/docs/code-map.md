# Code map

- `project.godot` sets the main scene, renderer, production Supabase settings
  and local debug overrides.
- `scenes/main.tscn` and `scripts/main.gd` connect the sign-in form to Supabase.
- `scenes/auth/auth_screen.tscn` and `scripts/auth/auth_screen.gd` handle
  email and password input and show the result.
- `scripts/supabase/supabase.gd` creates the client. Its `auth.gd` sibling
  handles password sign-in and keeps the session in memory.
- `translations/translations.csv` supplies Russian and English UI strings.
- `scripts/` holds GDScript files. See [code style](code-style.md).
- `assets/sources/` holds editable originals and `assets/exports/` holds game assets.
- `export_presets.cfg` defines the HTML5 export.
