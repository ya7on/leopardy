# Code map

- `project.godot` sets the main scene and the compatibility renderer.
- `scenes/main.tscn` instantiates `AuthScreen` at startup.
- `scenes/auth/auth_screen.tscn` contains the email and password form.
- `translations/translations.csv` supplies Russian and English UI strings.
- `scripts/` holds GDScript files. See [code style](code-style.md).
- `assets/sources/` holds editable originals and `assets/exports/` holds game assets.
- `export_presets.cfg` defines the HTML5 export.
