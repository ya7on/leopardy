class_name Main
extends Node
## Switches between sign-in, the games list and the selected game.


func _ready() -> void:
	$AuthScreen.open()


func _on_signed_in() -> void:
	$AuthScreen.close()
	$GamesScreen.open()


func _on_game_selected(game_id: String) -> void:
	if await $GameScreen.open(game_id):
		$GamesScreen.close()
