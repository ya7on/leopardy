class_name Main
extends Node
## This node opens the sign-in screen, the game list and the game screen.

@export_category("Screens")
@export var auth_screen: AuthScreen
@export var games_screen: GamesScreen
@export var game_screen_scene: PackedScene


func _ready() -> void:
	auth_screen.open()


func _on_signed_in() -> void:
	auth_screen.close()
	games_screen.open()


func _on_game_selected(game_id: String) -> void:
	games_screen.close()
	var game_screen: GameScreen = game_screen_scene.instantiate()
	game_screen.hide()
	add_child(game_screen)
	game_screen.open(game_id)
