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


func _select(id: String) -> void:
	_selected = id
	_refresh()


func _refresh() -> void:
	if not _item:
		return
	hint.text = (
		tr("ITEM_" + _item.kind.to_upper()) + "   ·   " + tr("HELP_" + _item.kind.to_upper())
	)
	confirm.disabled = _selected.is_empty()
	confirm.text = "INVENTORY_APPLY"
	for id: String in _cards:
		var player := GameState.players[id]
		var label := GameState.player_name(id)
		if player.user_id == Supabase.auth.session.user.id:
			label += " " + tr("PLAYER_SELF")
		var card := _cards[id]
		var effect := "1–3"
		if _item.kind == "magnet":
			effect = tr("TARGET_TAKE") % mini(5, player.coins)
			label += "   ·   " + tr("GAME_COINS") % player.coins
		elif GameState.next_roll_cursed(id):
			effect = tr("TARGET_CURSED")
		card.text = label + "   ·   " + effect
		card.theme_type_variation = &"Button" if _selected == id else &"Ticket"
		if id == _selected:
			confirm.text = tr("INVENTORY_APPLY") + "   ·   " + GameState.player_name(id)
			if _item.kind == "magnet" and player.coins == 0:
				hint.text = "TARGET_NO_COINS"
			elif _item.kind == "cursed_dice" and GameState.next_roll_cursed(id):
				hint.text = "TARGET_REPEAT"


func _confirm() -> void:
	if _selected in _cards:
		player_selected.emit(_selected)
