class_name GamesScreen
extends VBoxContainer
## Displays the signed-in user's games in server order.

## Emitted with the displayed name of the selected game.
signal game_selected(game_name: String)

@export var game_card_scene: PackedScene


## Loads the game names for the current session.
func load_games(functions: SupabaseFunctions) -> void:
	var result := await functions.invoke("list-games")
	if result.error != null:
		$Message.text = "GAMES_FAILED"
		return

	var response := ListGamesResponse.new(result.data)
	if response.games.is_empty():
		$Message.text = "GAMES_EMPTY"
		return

	for game: Game in response.games:
		var card: Button = game_card_scene.instantiate()
		card.text = tr("GAMES_UNNAMED") if game.name.is_empty() else game.name
		card.pressed.connect(game_selected.emit.bind(card.text))
		$Scroll/Cards.add_child(card)
	$Message.hide()
	$Scroll.show()
