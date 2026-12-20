class_name GamesScreen
extends VBoxContainer
## Displays the signed-in user's games in server order.

@export var game_card_scene: PackedScene


## Loads the game names for the current session.
func load_games(functions: SupabaseFunctions) -> void:
	var result := await functions.invoke("list-games")
	var response := ListGamesResponse.from_dict(result.data)
	if response == null:
		$Message.text = "GAMES_FAILED"
		return

	if response.games.is_empty():
		$Message.text = "GAMES_EMPTY"
		return

	for game: Game in response.games:
		var card: Label = game_card_scene.instantiate()
		card.text = tr("GAMES_UNNAMED") if game.name.is_empty() else game.name
		$Scroll/Cards.add_child(card)
	$Message.hide()
	$Scroll.show()
