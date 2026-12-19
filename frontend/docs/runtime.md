# Runtime

The main scene displays the leopard, the Leopardy title and a WIP label.
The centered layout adapts to the viewport. This build has no interactive
controls and makes no Supabase requests.

## Local preview

Open `frontend/project.godot` in Godot 4.8 and run the project. To test
the single-threaded browser export, install the matching export templates
and put the `godot` executable on your PATH. From `frontend/`, run

```sh
bash export-web.sh
python3 -m http.server 5173 --bind 127.0.0.1 --directory build/web
```

Open [the local preview](http://127.0.0.1:5173/) in a WebGL 2 browser.

## Deployment

The Vercel project root is `frontend/`. The build downloads and checks
the Godot release archives, extracts the editor and single-threaded Web
template, then runs the same export script as CI. Vercel serves only
`build/web/`. Old login and game links redirect to the title screen.
