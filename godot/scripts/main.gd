class_name Main
extends Node
## Switches between sign-in, the games list and the selected game.


func _ready() -> void:
	$AuthScreen.open()


func _on_signed_in(functions: SupabaseFunctions) -> void:
	$AuthScreen.close()
	$GamesScreen.functions = functions
	$GamesScreen.open()


func _on_game_selected(game_id: String) -> void:
	$GamesScreen.close()
	$GameScreen.open(game_id)
