# Code map

- `project.godot` defines the viewport, renderer and entry scene.
- `scenes/main.tscn` lays out the Leopardy title screen.
- `scenes/auth_panel.tscn` and `scripts/auth_panel.gd` handle the sign-in
  form and session state through Godot's JavaScriptBridge.
- `web/auth.ts` owns Supabase Auth and exposes `window.leopardyAuth`.
- `web/build.mjs` copies the Supabase browser SDK and writes the public
  configuration alongside the compiled bridge.
- `web/auth.test.mjs` tests the exported bridge with a simulated Auth client.
- `scripts/night_sky.gd` draws the night sky and landscape.
- `assets/exports/leopard.svg` is the project icon and the title screen mascot.
- `export_presets.cfg` exports HTML5 to `build/web/index.html`.
- `export-web.sh` builds the TypeScript bridge and exports the Godot 4.8 project.
- `vercel-build.sh` installs the editor and Web template for Vercel.
- `vercel.json` configures the web build and static output directory.
- `../.github/workflows/ci.yml` checks GDScript, exports HTML5 and tests the bridge.
