class_name GamesScreen
extends Control
## The screen shows the games of the current user in the sequence from the server.

## The screen emits this signal when the user selects a game.
signal game_selected(game_id: String)

@export var game_card_scene: PackedScene

@export_category("UI")
@export var message_label: Label
@export var retry_button: Button
@export var scroll: ScrollContainer
@export var cards: VBoxContainer


## The screen schedules the cards for deletion.
## Then it sends a [code]list-games[/code] request for the current user.
func open() -> void:
	message_label.hide()
	scroll.hide()
	for card in cards.get_children():
		card.queue_free()
	show()
	_load_games()


## The screen hides the list. It keeps the cards until the screen opens again.
func close() -> void:
	hide()


func _load_games() -> void:
	retry_button.hide()
	UI.show_loading()
	var result := await Supabase.functions.invoke("list-games")
	UI.hide_loading()
	if result.error != null:
		retry_button.show()
		retry_button.grab_focus()
		UI.show_error("GAMES_FAILED")
		return

	var response := ListGamesResponse.new(result.data)
	if response.games.is_empty():
		message_label.show()
		return

	for game: Game in response.games:
		var card: Button = game_card_scene.instantiate()
		card.text = tr("GAMES_UNNAMED") if game.name.is_empty() else game.name
		card.pressed.connect(func() -> void: game_selected.emit(game.id))
		cards.add_child(card)
	scroll.show()
