class_name Main
extends Node
## This node opens the sign-in screen, the game list and the game screen.

@export_category("Screens")
@export var auth_screen: AuthScreen
@export var games_screen: GamesScreen
@export var game_screen_scene: PackedScene
@export var island_scene: PackedScene

var _island: Island
var _game_screen: GameScreen


func _ready() -> void:
	_show_island()
	auth_screen.open()


func _show_island() -> void:
	_island = island_scene.instantiate()
	add_child(_island)


func _on_signed_in() -> void:
	auth_screen.close()
	games_screen.open()


func _on_game_selected(game_id: String) -> void:
	games_screen.close()
	if _island:
		_island.queue_free()
	if _game_screen:
		_game_screen.close()
	_game_screen = game_screen_scene.instantiate()
	_game_screen.exited.connect(_on_game_exited)
	_game_screen.game_selected.connect(_on_game_selected)
	add_child(_game_screen)
	_game_screen.open(game_id)


func _on_game_exited() -> void:
	_game_screen.close()
	_show_island()
	games_screen.open()
