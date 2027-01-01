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


func _ready() -> void:
	symbol.text = {"bonus": "+5", "penalty": "−5", "gift": "?"}[kind]
	match kind:
		"bonus":
			face_material.albedo_color = bonus_color
		"penalty":
			face_material.albedo_color = penalty_color
		"gift":
			face_material.albedo_color = gift_color
