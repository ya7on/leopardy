# Godot assets

Under `godot/assets/`, give each asset its own `<type>/<name>/` directory in
both [sources](../../godot/assets/sources/) and [exports](../../godot/assets/exports/).
Group standalone assets by type (`models/`, `textures/`, `materials/`, `audio/`).
Keep `sources/.gdignore` so Godot skips the editable originals.

Edit models in Blockbench and export binary glTF with the same base name at
16 model units per meter. Keep the origin at the bottom center. For example,
export `sources/models/pawn/pawn.bbmodel` to `exports/models/pawn/pawn.glb`.

## Textures

Edit standalone textures in Material Maker and save the graph as
`sources/textures/<name>/<name>.ptex`. Export to a temporary directory with
the **Godot / Godot 4 Standard** preset. For a standalone color texture, copy
`<name>_albedo.png` to `exports/textures/<name>/<name>.png`.

Verify the exported dimensions. For tileable textures, check both horizontal
and vertical seams in a 2 × 2 repeat.

## Tiles and pawns

Keep the meshes white. The inherited scenes override their materials by
node name and index. Preserve the order under `Parts`.

| Model | Meshes in order | Material overrides |
| --- | --- | --- |
| `tile.glb` | `Rim`, `Face` | [Tile](../../godot/scenes/game/tile.tscn) shares the white rim and gives each face its own material. |
| `pawn.glb` | `Base`, `Body`, `Head` | [Classic](../../godot/scenes/game/shapes/classic.tscn) shares one material across all parts of a single pawn. |

Set tile colors by kind in the tile root's **Appearance** settings.
[Pawn](../../godot/scripts/game/pawn.gd) selects a shape and color from
the player ID. Reordering the [shape list or palette](../../godot/scenes/game/pawn.tscn)
can change the appearance of existing players.

## Start and finish

The [field scene](../../godot/scenes/game/game_screen.tscn) uses
`start.glb` and `finish.glb` directly. Keep the same clipped corners on both
platforms and embed their textures in the exports. Map the finish checkerboard
to the top and its white border to the sides.
