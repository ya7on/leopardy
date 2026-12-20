class_name GamesScreen
extends VBoxContainer
## Displays the signed-in user's games in server order.


## Loads the game names for the current session.
func load_games(functions: SupabaseFunctions) -> void:
	var result := await functions.invoke("list-games")
	if result.error != null or not result.data.get("games") is Array:
		$Message.text = "GAMES_FAILED"
		return

	var games: Array = result.data.games
	if games.is_empty():
		$Message.text = "GAMES_EMPTY"
		return

	for game in games:
		$List.add_item(game.name if game.name else tr("GAMES_UNNAMED"))
	$Message.hide()
	$List.show()
