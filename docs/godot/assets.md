# Board assets

Edit the `.bbmodel` originals in [assets/sources](../../godot/assets/sources/)
with Blockbench. Keep `.gdignore` there so Godot skips the originals.
Export binary glTF files to [assets/exports](../../godot/assets/exports/)
with the same base names, 16 model units per meter and the origin at the
bottom center.

## Tiles and pawns

Keep the meshes white. The inherited scenes override their materials by
node name and index. Preserve the order under `Parts`.

| Model | Meshes in order | Material overrides |
| --- | --- | --- |
| `tile.glb` | `Rim`, `Face` | [Tile](../../godot/scenes/game/tile.tscn) shares the white rim and gives each face its own material. |
| `classic.glb` | `Base`, `Body`, `Head` | [Classic](../../godot/scenes/game/shapes/classic.tscn) shares one material across all parts of a single pawn. |

Set tile colors by kind in the tile root's **Appearance** settings.
[Pawn](../../godot/scripts/game/pawn.gd) selects a shape and color from
the player ID. Reordering the [shape list or palette](../../godot/scenes/game/pawn.tscn)
can change the appearance of existing players.

## Start and finish

The [field scene](../../godot/scenes/game/game_screen.tscn) uses
`start.glb` and `finish.glb` directly. Keep the same clipped corners on both
platforms and embed their textures in the exports. Map the finish checkerboard
to the top and its white border to the sides.
