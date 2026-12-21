class_name Main
extends Node
## Switches between sign-in, the games list and the selected game.


func _on_signed_in(functions: SupabaseFunctions) -> void:
	$AuthScreen.hide()
	$GamesScreen.functions = functions
	$GamesScreen.show()
	$GamesScreen.load_games()


func _on_game_selected(_game_id: String) -> void:
	$GamesScreen.hide()
	$GameScreen.show()
