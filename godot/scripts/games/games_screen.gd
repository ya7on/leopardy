class_name GamesScreen
extends Control
## Displays the signed-in user's games in server order.

## Emitted when the user selects a game card.
signal game_selected(game_id: String)

@export var game_card_scene: PackedScene

var _selected_card: Button


## Loads the game names for the current session.
func load_games(functions: SupabaseFunctions) -> void:
	var result := await functions.invoke("list-games")
	if result.error != null:
		%Message.text = "GAMES_FAILED"
		return

	var response := ListGamesResponse.new(result.data)
	if response.games.is_empty():
		%Message.text = "GAMES_EMPTY"
		return

	for game: Game in response.games:
		var card: Button = game_card_scene.instantiate()
		card.text = tr("GAMES_UNNAMED") if game.name.is_empty() else game.name
		card.pressed.connect(func() -> void:
			_selected_card = card
			game_selected.emit(game.id)
		)
		%Cards.add_child(card)
	%Message.hide()
	%Scroll.show()


## Replaces the list with a progress message while the selection opens.
func show_loading(message: String) -> void:
	%Scroll.hide()
	%Message.size_flags_vertical = Control.SIZE_EXPAND_FILL
	%Message.text = message
	%Message.show()


## Restores the list and keyboard focus for another selection.
func show_error(message: String) -> void:
	%Message.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	%Message.text = message
	%Scroll.show()
	_selected_card.grab_focus.call_deferred()


func _fit_panel() -> void:
	if not %Scroll.visible:
		return
	var height: float = $Padding.get_combined_minimum_size().y
	height += %Inset.get_combined_minimum_size().y
	$Padding.custom_maximum_size.y = clampf(height, 300.0, 556.0)
