class_name GamesScreen
extends Control
## The screen shows the games of the current user in the sequence from the server.

## The screen emits this signal when the user selects a card
## or [code]join-game[/code] returns a game.
signal game_selected(game_id: String)

@export var game_card_scene: PackedScene

@export_category("UI")
@export var code_input: LineEdit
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


func _join_game() -> void:
	var code := code_input.text.strip_edges()
	var pattern := RegEx.create_from_string("^[A-HJ-NP-Za-hj-np-z2-9]{6}$")
	if not pattern.search(code):
		UI.show_error("GAMES_CODE_INVALID")
		return

	UI.show_loading()
	var result := await Supabase.functions.invoke("join-game", {"kind": "code", "code": code})
	UI.hide_loading()
	if result.error != null:
		match result.status:
			400, 404:
				UI.show_error("GAMES_CODE_INVALID")
			403:
				UI.show_error("GAMES_ALREADY_STARTED")
			_:
				UI.show_error("GAMES_JOIN_FAILED")
		return

	game_selected.emit(result.data.game.id)


func _load_games() -> void:
	retry_button.hide()
	UI.show_loading()
	var result := await Supabase.functions.invoke("list-games")
	UI.hide_loading()
	if result.error != null:
		retry_button.show()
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
