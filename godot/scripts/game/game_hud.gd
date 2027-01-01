class_name GameHud
extends CanvasLayer
## The controls use the current turn and the game creator ID.

## The signal gives the request name and the data for the current turn.
signal requested(action: String, body: Dictionary, error: String)
## The signal follows selection of the map or the pawn camera.
signal view_changed
## The signal follows selection of the game list.
signal exited
## The signal follows selection of a new game on the same board.
signal replayed

@export_category("Status")
@export var roster_scroll: ScrollContainer
@export var roster: VBoxContainer
@export var player_row: PackedScene
@export var player_count: Label
@export var history: PanelContainer
@export var notes: VBoxContainer
@export var preview: RollPreview
@export var balance: Label
@export var title: Label
@export var detail: Label
@export var notice: Label
@export var camera_button: Button
@export var skip: Button
@export var confirm_timer: Timer

@export_category("Actions")
@export var dock: PanelContainer
@export var lobby: HBoxContainer
@export var start: Button
@export var actions: HBoxContainer
@export var inventory: Button
@export var roll: Button
@export var shop: Button

@export_category("Result")
@export var result: Control
@export var outcome: Label
@export var winner: Label
@export var scores_scroll: ScrollContainer
@export var scores: Label

var _rows: Dictionary[String, PlayerRow] = {}
var _entries: Array[Label] = []
var _player_id: String
var _busy := false
var _fade: Tween
var _skip_turn: Dictionary


## The screen calls this method after it gets the game data.
func open(player_id: String) -> void:
	_player_id = player_id
	GameState.player_updated.connect(_refresh.unbind(2))
	GameState.user_updated.connect(_refresh.unbind(2))
	GameState.inventory_item_updated.connect(_refresh.unbind(2))
	GameState.effects_updated.connect(_refresh)
	set_turn()
	show()


## The method cancels confirmation of a skip when the turn changes.
func set_turn() -> void:
	_cancel_skip()
	_refresh()


## The controls stay disabled during an animation or a request.
func set_busy(value: bool) -> void:
	_busy = value
	_refresh()


func _refresh() -> void:
	if _player_id.is_empty():
		return
	var game := GameState.game
	var state := game.state
	var creator: bool = game.created_by == Supabase.auth.session.user.id
	var active: bool = state.type == "player_turn"
	var mine: bool = state.get("playerId") == _player_id
	var player := GameState.players[_player_id]
	balance.text = tr("GAME_REMAINING") % (GameState.board.tiles.size() + 1 - player.position)
	player_count.text = tr("GAME_PLAYERS") % GameState.players.size()
	for id: String in _rows:
		_rows[id].display(GameState.players[id], id == _player_id)
	roster_scroll.custom_minimum_size.y = mini(_rows.size() * 52 - 6, 315)
	dock.visible = active or state.type == "lobby"
	lobby.visible = state.type == "lobby"
	start.visible = creator
	start.disabled = _busy
	actions.visible = active
	skip.visible = creator and active
	skip.disabled = _busy
	camera_button.disabled = _busy
	roll.disabled = _busy or not mine
	inventory.disabled = _busy or not mine
	shop.disabled = _busy
	inventory.text = tr("GAME_INVENTORY") + "  ·  " + str(GameState.inventory.size())
	if active and _busy and preview.visible:
		return
	preview.visible = active
	if lobby.visible:
		title.text = tr("GAME_JOIN_CODE") % game.join_code
		detail.text = "GAME_READY" if creator else "GAME_WAITING"
	elif active:
		var turn := (
			tr("GAME_YOUR_TURN")
			if mine
			else tr("GAME_TURN") % GameState.player_name(state.playerId)
		)
		title.text = tr("GAME_ROUND") % int(state.round) + "   ·   " + turn
		var cursed := GameState.next_roll_cursed(state.playerId)
		detail.text = "GAME_CURSED" if cursed else "GAME_LEGEND"
		preview.display(GameState.players[state.playerId], cursed)
	else:
		title.text = "STATUS_FINISHED"
		detail.text = GameState.player_name(state.winnerId)


## The color comes from the pawn on the board.
func add_player(id: String, color: Color) -> void:
	var row: PlayerRow = player_row.instantiate()
	row.marker.add_theme_color_override("font_color", color)
	roster.add_child(row)
	_rows[id] = row


## The list keeps the three most recent events in this view.
func record(id: String, message: String) -> void:
	var entry := Label.new()
	entry.text = GameState.player_name(id) + "  ·  " + message
	entry.theme_type_variation = &"Note"
	entry.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	notes.add_child(entry)
	_entries.append(entry)
	if _entries.size() > 3:
		var oldest: Label = _entries.pop_front()
		oldest.queue_free()
	history.show()


## The method shows the result after the last movement.
func finish() -> void:
	var id: String = GameState.game.state.winnerId
	outcome.text = "GAME_WIN" if id == _player_id else "GAME_END"
	winner.text = GameState.player_name(id)
	var rows := PackedStringArray()
	var ranked := GameState.players.values()
	ranked.sort_custom(func(a: Player, b: Player) -> bool: return a.position > b.position)
	for player: Player in ranked:
		var stats := (
			tr("GAME_STATS") % [player.position, GameState.board.tiles.size() + 1, player.coins]
		)
		rows.append(GameState.player_name(player.id) + "   ·   " + stats)
	scores.text = "\n".join(rows)
	scores_scroll.custom_minimum_size.y = mini(rows.size() * 38, 235)
	result.show()
	create_tween().tween_property(result, "modulate:a", 1.0, 0.32).from(0.0)


## Each new message replaces the previous one.
func flash(message: String) -> void:
	if _fade:
		_fade.kill()
	notice.text = message
	notice.show()
	_fade = create_tween()
	_fade.tween_property(notice, "modulate:a", 1.0, 0.12).from(0.0)
	_fade.tween_interval(1.1)
	_fade.tween_property(notice, "modulate:a", 0.0, 0.3)
	_fade.tween_callback(notice.hide)


func _copy_code() -> void:
	DisplayServer.clipboard_set(GameState.game.join_code)
	flash(tr("GAME_COPIED"))


func _send(action: String, error: String) -> void:
	requested.emit(action, {"gameId": GameState.game.id}, error)


func _skip() -> void:
	if _skip_turn.is_empty():
		var game := GameState.game
		_skip_turn = {"gameId": game.id, "round": game.state.round, "playerId": game.state.playerId}
		skip.text = "GAME_SKIP_CONFIRM"
		confirm_timer.start()
		return
	requested.emit("skip-turn", _skip_turn, "GAME_SKIP_FAILED")
	_cancel_skip()


func _cancel_skip() -> void:
	confirm_timer.stop()
	_skip_turn = {}
	skip.text = "GAME_SKIP"


func _open_inventory() -> void:
	_cancel_skip()
	UI.show_inventory()


func _open_shop() -> void:
	_cancel_skip()
	UI.show_shop()


func _change_view() -> void:
	view_changed.emit()


func _exit() -> void:
	exited.emit()


func _again() -> void:
	replayed.emit()
