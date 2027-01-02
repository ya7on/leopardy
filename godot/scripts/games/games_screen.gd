class_name GamesScreen
extends Control
## The screen shows the games of the current user in the sequence from the server.

## The screen emits this signal when the user selects, creates or joins a game.
signal game_selected(game_id: String)

@export var game_card_scene: PackedScene

@export_category("UI")
@export var name_input: LineEdit
@export var board_picker: OptionButton
@export var create_button: Button
@export var code_input: LineEdit
@export var message_label: Label
@export var retry_button: Button
@export var scroll: ScrollContainer
@export var cards: VBoxContainer


## The screen schedules the cards for deletion.
## Then it requests the games of the current user and the available boards.
func open() -> void:
	code_input.clear()
	name_input.clear()
	message_label.hide()
	scroll.hide()
	for card in cards.get_children():
		card.queue_free()
	show()
	_load_games()
	_load_boards()


## The screen hides the list. It keeps the cards until the screen opens again.
func close() -> void:
	hide()


func _load_boards() -> void:
	board_picker.clear()
	board_picker.disabled = true
	create_button.disabled = true
	UI.show_loading()
	var result := await Supabase.functions.invoke("list-boards")
	UI.hide_loading()
	if result.error != null:
		board_picker.text = "GAMES_BOARDS_FAILED"
		return
	if result.data.boards.is_empty():
		board_picker.text = "GAMES_BOARDS_EMPTY"
		return

	for board in result.data.boards:
		board_picker.add_item(tr("BOARD_ISLAND") if board.name == "Default board" else board.name)
		board_picker.set_item_metadata(board_picker.item_count - 1, board.id)
	board_picker.disabled = false
	create_button.disabled = false


func _create_game() -> void:
	if create_button.disabled:
		return
	var body := {"boardId": board_picker.get_selected_metadata()}
	var game_name := name_input.text.strip_edges()
	if not game_name.is_empty():
		body.name = game_name

	UI.show_loading()
	var result := await Supabase.functions.invoke("create-game", body)
	UI.hide_loading()
	if result.error != null:
		if result.status == 400:
			UI.show_error("GAMES_NAME_INVALID")
		else:
			UI.show_error("GAMES_CREATE_FAILED")
		return

	game_selected.emit(result.data.game.id)


func _join_game() -> void:
	var body := {"kind": "code", "code": code_input.text}
	UI.show_loading()
	var result := await Supabase.functions.invoke("join-game", body)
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
		var status := tr("STATUS_LOBBY")
		if game.state.type == "finished":
			status = tr("STATUS_FINISHED")
		elif game.state.type == "player_turn":
			status = tr("GAME_ROUND") % int(game.state.round)
		card.text += "   ·   " + status + "   ·   " + game.join_code
		card.pressed.connect(func() -> void: game_selected.emit(game.id))
		cards.add_child(card)
	scroll.show()
