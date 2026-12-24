# Godot assets

For each asset, make a `<type>/<name>/` directory in `godot/assets/sources/` and in `godot/assets/exports/`.

The [sources](../../godot/assets/sources/) directory contains the files that you edit.
The [exports](../../godot/assets/exports/) directory contains the files that Godot uses.

Put each standalone asset in the applicable group (`models/`, `textures/`, `materials/` or `audio/`).
Keep `sources/.gdignore`. Then Godot does not import the source files.

1. Edit the model in Blockbench.
2. Use 16 model units for each meter.
3. Keep the origin at the center of the bottom face.
4. Export the model as binary glTF with the same base name.

For example, export `sources/models/pawn/pawn.bbmodel` to `exports/models/pawn/pawn.glb`.

For new GLB files, Godot uses **Embed as Uncompressed** for embedded images.
Godot keeps these images in the imported scene. It does not make PNG files for them.
If a model has an `.import` file, Godot uses the settings in that file.

## Textures

Edit the texture in Material Maker. Export a PNG file with the same base name.
For example, export `sources/textures/wood/wood.ptex` to `exports/textures/wood/wood.png`.

## Tiles and pawns

Keep the meshes white. Keep the sequence of nodes in `Parts`.

The inherited scenes use the node name and index for material overrides.

| Model | Mesh sequence | Material overrides |
| --- | --- | --- |
| `tile.glb` | `Rim`, `Face` | All [tiles](../../godot/scenes/game/tile.tscn) use the same material for the rim. Each tile has a different material instance for the face. |
| `pawn.glb` | `Base`, `Body`, `Head` | [Classic](../../godot/scenes/game/shapes/classic.tscn) uses one material for all parts of one pawn. |

In the **Appearance** settings of the tile root, set the color for each tile type.

[Pawn](../../godot/scripts/game/pawn.gd) selects a shape and color from the player ID.
A change in the sequence of [shapes or colors](../../godot/scenes/game/pawn.tscn) can change the appearance of a pawn.

## Start and finish

The [field scene](../../godot/scenes/game/game_screen.tscn) uses `start.glb` and `finish.glb` directly.
The two platforms are square cuboids with embedded textures.

Use the checkerboard texture on the top face of the finish platform.
Extend the checkerboard to the edges. Use the noise texture on all other faces of the two platforms.
