class_name GamesScreen
extends Control
## Displays the signed-in user's games in server order.

## Emitted when the user selects a game.
signal game_selected(game_id: String)

@export var game_card_scene: PackedScene

var functions: SupabaseFunctions


## Clears old cards and requests the current user's games.
func open() -> void:
	%Message.hide()
	%Scroll.hide()
	for card in %Cards.get_children():
		card.queue_free()
	show()
	_load_games()


## Hides the list and keeps its cards until the next opening.
func close() -> void:
	hide()


func _load_games() -> void:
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
		card.pressed.connect(func() -> void: game_selected.emit(game.id))
		%Cards.add_child(card)
	%Scroll.show()


func _fit_panel() -> void:
	if not %Scroll.visible:
		return
	var height: float = $Padding.get_combined_minimum_size().y
	height += %Inset.get_combined_minimum_size().y
	$Padding.custom_maximum_size.y = clampf(height, 300.0, 556.0)
