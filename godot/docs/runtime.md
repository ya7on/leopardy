# Runtime

Open `godot/project.godot` in Godot 4.8 and press F5. The main scene
contains a single empty node. A blank window is expected.

## Web export

Install the matching Godot Web export templates. From the repository root,
run the following commands.

```sh
mkdir -p godot/build/web
godot --headless --path godot --import
godot --headless --path godot --export-release HTML5
python3 -m http.server 5173 --bind 127.0.0.1 --directory godot/build/web
```

Open [the local preview](http://127.0.0.1:5173/). The export runs without
an application server, Node.js or a Supabase connection.
