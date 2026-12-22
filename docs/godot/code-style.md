# GDScript conventions

Follow the [Godot style guide](https://docs.godotengine.org/en/stable/tutorials/scripting/gdscript/gdscript_styleguide.html)
and run the [script checks](../development.md#godot). Leopardy uses these conventions.

- Keep scenes in [scenes](../../godot/scenes/) and scripts in
  [scripts](../../godot/scripts/), grouped by feature. Use `snake_case` for
  files and directories and `PascalCase` for classes and nodes.
- Prefer static types for parameters, return values and collections. Use
  `:=` when the initializer makes the type clear. Give reusable types a
  `class_name`, as in [Board](../../godot/scripts/models/board.gd).
- Use short `##` comments to explain the purpose of classes, enums, signals
  and public methods. See [SupabaseAuth](../../godot/scripts/supabase/auth.gd).
- Prefer `@export` for scene dependencies and `@onready` for child nodes.
  Group related exports with `@export_category`, as in
  [Pawn](../../godot/scripts/game/pawn.gd).
- Wire permanent scene signals in the [scene file](../../godot/scenes/main.tscn).
  Connect temporary listeners and dynamically created nodes in code, as with
  [game cards](../../godot/scripts/games/games_screen.gd). Connect each pair once.
- Validate external input where it enters the client, as in the
  [Realtime message parser](../../godot/scripts/supabase/realtime.gd).
  Rely on established types and invariants inside the client.
