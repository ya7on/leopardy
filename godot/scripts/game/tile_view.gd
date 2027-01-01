class_name TileView
extends Node3D
## In [code]_ready()[/code], the tile uses [code]kind[/code] to select the face color.

@export_category("Appearance")
@export var symbol: Label3D
@export var face_material: StandardMaterial3D
@export var bonus_color := Color("#55C98B")
@export var penalty_color := Color("#EF6461")
@export var gift_color := Color("#F5BC42")

var kind: String


## The board and the roll preview use the same symbols.
static func symbol_for(tile_kind: String) -> String:
	return {"bonus": "+5", "penalty": "−5", "gift": "?"}[tile_kind]


func _ready() -> void:
	symbol.text = symbol_for(kind)
	match kind:
		"bonus":
			face_material.albedo_color = bonus_color
		"penalty":
			face_material.albedo_color = penalty_color
		"gift":
			face_material.albedo_color = gift_color
