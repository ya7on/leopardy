class_name GamesScreen
extends Control
## Displays the signed-in user's games in server order.

## Emitted when the selected game's board is ready.
signal game_selected(game: Game, board: GetBoardResponse)

@export var game_card_scene: PackedScene

var functions: SupabaseFunctions


## Loads the game names for the current session.
func load_games() -> void:
	%Retry.hide()
	UI.show_loading()
	var result := await functions.invoke("list-games")
	UI.hide_loading()
	if result.error != null:
		%Retry.show()
		%Retry.grab_focus()
		UI.show_error("GAMES_FAILED")
		return

	var response := ListGamesResponse.new(result.data)
	if response.games.is_empty():
		%Message.show()
		return

	for game: Game in response.games:
		var card: Button = game_card_scene.instantiate()
		card.text = tr("GAMES_UNNAMED") if game.name.is_empty() else game.name
		card.pressed.connect(func() -> void: _load_board(game))
		%Cards.add_child(card)
	%Scroll.show()


func _fit_panel() -> void:
	if not %Scroll.visible:
		return
	var height: float = $Padding.get_combined_minimum_size().y
	height += %Inset.get_combined_minimum_size().y
	$Padding.custom_maximum_size.y = clampf(height, 300.0, 556.0)


func _load_board(game: Game) -> void:
	UI.show_loading()
	var result := await functions.invoke("get-board", {"boardId": game.board_id})
	UI.hide_loading()
	if result.error != null:
		UI.show_error("BOARD_FAILED")
		return

	game_selected.emit(game, GetBoardResponse.new(result.data))
