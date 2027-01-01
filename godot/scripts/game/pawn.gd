class_name Pawn
extends Node3D
## In [code]_ready()[/code], the pawn uses the player ID to select its shape and color.

@export_category("Appearance")
@export var shapes: Array[PackedScene]
@export var colors: Array[Color]

@export_category("UI")
@export var player_info: Label3D
@export var curse: Label3D

var player_id: String
var pawn_color: Color

var _shape: PawnShape
var _player_name: String
var _coins: int


func _ready() -> void:
	var id_hash := player_id.hash()
	var color_index := (id_hash & 0xFFFF) % colors.size()
	var shape_index := (id_hash >> 16) % shapes.size()

	_shape = shapes[shape_index].instantiate()
	pawn_color = colors[color_index]
	_shape.set_color(pawn_color)
	add_child(_shape)
	idle()


## This method changes the name on the label and keeps the balance.
func set_player_name(player_name: String) -> void:
	_player_name = player_name
	_update_player_info()


## This method changes the balance on the label and keeps the name.
func set_coins(coins: int) -> void:
	_coins = coins
	_update_player_info()


## This method starts the animation for a pawn that does not move.
func idle() -> void:
	_shape.play(&"idle")


## This method starts the animation for a pawn that moves along the road.
func walk() -> void:
	_shape.play(&"walk")


func _update_player_info() -> void:
	player_info.text = _player_name + "\n" + tr("GAME_PAWN_COINS") % _coins
