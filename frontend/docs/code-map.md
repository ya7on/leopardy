# Code map

- `project.godot` defines the viewport, renderer and entry scene.
- `scenes/main.tscn` lays out the Leopardy title screen.
- `scripts/night_sky.gd` draws the night sky and landscape.
- `assets/exports/leopard.svg` is the project icon and the title screen mascot.
- `export_presets.cfg` exports HTML5 to `build/web/index.html`.
- `export-web.sh` imports the project and builds the release with Godot 4.8.
- `vercel-build.sh` installs the editor and Web template for Vercel.
- `vercel.json` configures the web build and static output directory.
- `../.github/workflows/ci.yml` checks GDScript and exports HTML5.
