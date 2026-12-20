class_name GamesScreen
extends VBoxContainer
## Displays the signed-in user's games in server order.

@export var game_card_scene: PackedScene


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
		var card: Label = game_card_scene.instantiate()
		card.text = game.name if game.name else tr("GAMES_UNNAMED")
		$Scroll/Cards.add_child(card)
	$Message.hide()
	$Scroll.show()
