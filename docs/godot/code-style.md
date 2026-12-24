# GDScript conventions

Use the [Godot style guide](https://docs.godotengine.org/en/stable/tutorials/scripting/gdscript/gdscript_styleguide.html).
Do the [script checks](../development.md#godot).

## Files and names

- Put scenes in [scenes](../../godot/scenes/). Put scripts in [scripts](../../godot/scripts/).
  In each directory, keep the files for each feature together.
- Use `snake_case` for files and directories. Use `PascalCase` for classes and nodes.

## Types and comments

We recommend static types for parameters, return values and collections.

- If the initializer makes the type clear, use `:=`.
- Give each type that you can use again a `class_name`. For an example, refer to [Board](../../godot/scripts/models/board.gd).
- Use short `##` comments to give the function of classes, enums, signals and public methods.
  For examples, refer to [SupabaseAuth](../../godot/scripts/supabase/auth.gd).

## Scenes and signals

- Use `@export` for scene dependencies.
- For references to nodes in the scene, use `@export` with the node type.
  Select each node in the Inspector.
- When a script makes a node, keep a reference to that node.
- Do not use node paths or scene unique names in GDScript.
  This includes `$Child`, `%NodeName` and `get_node("Child")`.
- Use `@export_category` to put related exports in one group. For an example, refer to [Pawn](../../godot/scripts/game/pawn.gd).
- Connect permanent signals in the [scene file](../../godot/scenes/main.tscn).
- Connect temporary listeners and dynamic nodes in code.
  For an example, refer to [game cards](../../godot/scripts/games/games_screen.gd).
  Connect each pair only one time.

## Input

Validate external input where the client receives it.
For an example, refer to the [Realtime message parser](../../godot/scripts/supabase/realtime.gd).
In the client, use the types and invariants of the project.
