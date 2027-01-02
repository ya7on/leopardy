class_name TileView
extends Node3D
## In [code]_ready()[/code], the tile uses the tile type to select the face color.

@export_category("Appearance")
@export var symbol: Label3D
@export var face_material: StandardMaterial3D
@export var bonus_color := Color("#55C98B")
@export var penalty_color := Color("#EF6461")
@export var gift_color := Color("#F5BC42")

var tile: Tile


## The board and the roll preview use the same symbols.
static func symbol_for(data: Tile) -> String:
	if data.kind == "portal":
		return "→" + str(data.destination)
	return {"bonus": "+5", "penalty": "−5", "gift": "?", "curse": "1–3"}.get(data.kind, "?")


func _ready() -> void:
	symbol.text = symbol_for(tile)
	match tile.kind:
		"portal":
			face_material.albedo_color = Color("#218ebd")
			symbol.font_size = 60
		"curse":
			face_material.albedo_color = EffectToken.COLORS[EffectToken.Category.NEGATIVE]
			symbol.font_size = 65
		"bonus":
			face_material.albedo_color = bonus_color
		"penalty":
			face_material.albedo_color = penalty_color
		"gift":
			face_material.albedo_color = gift_color
