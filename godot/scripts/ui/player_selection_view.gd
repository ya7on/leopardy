class_name PlayerSelectionView
extends VBoxContainer
## This view shows the players in the game.

## The signal gives the ID of the selected player in this game.
signal player_selected(player_id: String)

@export var player_card_scene: PackedScene
@export var players: VBoxContainer
@export var message_label: Label
@export var hint: Label
@export var confirm: Button

var _markers: Dictionary[String, Button] = {}
var _pawns: Dictionary[String, PawnFollower] = {}
var _cards: Dictionary[String, Button] = {}
var _item: Item
var _selected := ""


func _ready() -> void:
	GameState.user_updated.connect(_refresh.unbind(2))
	GameState.player_updated.connect(_refresh.unbind(2))
	GameState.effects_updated.connect(_refresh)


## The item type determines if the current player can select their own pawn.
func select_targets(item: Item) -> void:
	for card: Button in _cards.values():
		card.queue_free()
	_cards.clear()
	_item = item
	_selected = ""
	for player: Player in GameState.players.values():
		if player.user_id == Supabase.auth.session.user.id and item.target_mode == "other_player":
			continue
		var card: Button = player_card_scene.instantiate()
		card.pressed.connect(_select.bind(player.id))
		players.add_child(card)
		_cards[player.id] = card
	message_label.visible = _cards.is_empty()
	_refresh()


## The markers and the list use the same selection.
func mark_pawns(layer: Control, pawns: Dictionary[String, PawnFollower]) -> void:
	_pawns = pawns
	for id: String in _cards:
		var marker := Button.new()
		marker.theme_type_variation = &"Target"
		marker.text = str(_markers.size() + 1)
		marker.custom_minimum_size = Vector2(40, 40)
		marker.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
		marker.pressed.connect(_select.bind(id))
		layer.add_child(marker)
		_markers[id] = marker
	_refresh()


## The window removes the markers when the player returns to the cards.
func clear_markers() -> void:
	for marker: Button in _markers.values():
		marker.queue_free()
	_markers.clear()


func _process(_delta: float) -> void:
	if _markers.is_empty() or not is_visible_in_tree():
		return
	var camera := get_viewport().get_camera_3d()
	var placed: Array[Rect2] = []
	for id: String in _markers:
		var marker := _markers[id]
		var point := camera.unproject_position(_pawns[id].pawn.global_position)
		var rect := Rect2(point - Vector2(20, 40), marker.size)
		for other in placed:
			if rect.intersects(other):
				rect.position.x = other.end.x + 4
		marker.position = rect.position
		placed.append(rect)


func _select(id: String) -> void:
	_selected = id
	_refresh()


func _refresh() -> void:
	if not _item:
		return
	hint.text = (tr("ITEM_" + _item.kind.to_upper()) + "\n" + tr("GAME_TARGET_HINT"))
	confirm.disabled = _selected.is_empty()
	confirm.text = "INVENTORY_APPLY"
	for id: String in _cards:
		var player := GameState.players[id]
		var label := GameState.player_name(id)
		if id in _markers:
			var marker := _markers[id]
			label = marker.text + ".  " + label
			marker.theme_type_variation = &"ChosenTarget" if _selected == id else &"Target"
		if player.user_id == Supabase.auth.session.user.id:
			label += " " + tr("PLAYER_SELF")
		var card := _cards[id]
		var coins := _item.target_mode == "other_player"
		var current := GameState.dice_effect(id)
		var effect := "4–6" if _item.kind == "golden_dice" else "1–3"
		if coins:
			var action := "TARGET_TAKE" if _item.kind == "magnet" else "TARGET_PENALTY"
			effect = tr(action) % mini(5, player.coins)
			label += "   ·   " + tr("GAME_COINS") % player.coins
		elif current == _item.kind:
			effect = tr("TARGET_ACTIVE") % effect
		elif current:
			effect = tr("TARGET_REPLACE") % effect
		card.text = label + "\n" + effect
		card.theme_type_variation = &"Button" if _selected == id else &"Ticket"
		if id == _selected:
			confirm.text = tr("INVENTORY_APPLY") + "   ·   " + GameState.player_name(id)
			if coins and player.coins == 0:
				hint.text = "TARGET_NO_COINS"
			elif current == _item.kind:
				hint.text = "TARGET_REPEAT"


func _confirm() -> void:
	if _selected in _cards:
		player_selected.emit(_selected)
