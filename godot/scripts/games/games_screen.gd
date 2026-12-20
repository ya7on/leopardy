class_name GamesScreen
extends VBoxContainer
## Displays the signed-in user's games in server order.

## Emitted when the selected game's board is ready.
signal game_selected(game: Game, board: GetBoardResponse)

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
		card.pressed.connect(_on_card_pressed.bind(game, functions))
		$Scroll/Cards.add_child(card)
	$Message.hide()
	$Scroll.show()


func _on_card_pressed(game: Game, functions: SupabaseFunctions) -> void:
	$Scroll.hide()
	$Message.text = "BOARD_LOADING"
	$Message.show()
	var result := await functions.invoke("get-board", {"boardId": game.board_id})
	if result.error != null:
		$Message.text = "BOARD_FAILED"
		$Scroll.show()
		return

	$Message.hide()
	game_selected.emit(game, GetBoardResponse.new(result.data))
