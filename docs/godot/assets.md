# Godot assets

For each asset in `godot/assets/`, make a `<type>/<name>/` directory in these two locations.

- [sources](../../godot/assets/sources/) contains the files that you edit.
- [exports](../../godot/assets/exports/) contains the files that Godot uses.

Put each asset that stands alone in the applicable group (`models/`, `textures/`, `materials/` or `audio/`).
Keep `sources/.gdignore` to prevent Godot from importing the source files.

1. Edit the model in Blockbench.
2. Use 16 model units per meter.
3. Keep the origin at the center of the bottom face.
4. Export the model as binary glTF with the same base name.

For example, export `sources/models/pawn/pawn.bbmodel` to `exports/models/pawn/pawn.glb`.

## Textures

Edit the texture in Material Maker. Export a PNG file with the same base name.
For example, export `sources/textures/wood/wood.ptex` to `exports/textures/wood/wood.png`.

## Tiles and pawns

Keep the meshes white. Keep the sequence of nodes in `Parts`.
The inherited scenes use the node name and index for material overrides.

| Model | Mesh sequence | Material overrides |
| --- | --- | --- |
| `tile.glb` | `Rim`, `Face` | [Tile](../../godot/scenes/game/tile.tscn) uses a shared white rim. Each face has its own material. |
| `pawn.glb` | `Base`, `Body`, `Head` | [Classic](../../godot/scenes/game/shapes/classic.tscn) uses one material for all parts of one pawn. |

In the **Appearance** settings of the tile root, set the color for each tile kind.
[Pawn](../../godot/scripts/game/pawn.gd) selects a shape and color from the player ID.
A change in the order of the [shapes or colors](../../godot/scenes/game/pawn.tscn) can change the pawns of existing players.

## Start and finish

The [field scene](../../godot/scenes/game/game_screen.tscn) uses `start.glb` and `finish.glb` directly.
The two platforms are square cuboids with embedded textures.

Use the checkerboard texture on the top face of the finish platform.
Extend the checkerboard to the edges. Use the noise texture on all other faces of the two platforms.
