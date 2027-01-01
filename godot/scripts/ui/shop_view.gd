class_name ShopView
extends VBoxContainer
## This view shows the name and price of each catalog item that has a price.

## The view emits this signal when the user selects an item in the shop.
signal item_selected(item_id: String)

@export var item_card_scene: PackedScene

@export var items: VBoxContainer
@export var message_label: Label

var _cards: Dictionary[String,Button] = {}


func _ready() -> void:
	GameState.player_updated.connect(_update_balance)
	for item: Item in GameState.items.values():
		if item.price == null:
			continue

		var card: Button = item_card_scene.instantiate()
		_cards[item.id] = card
		card.pressed.connect(func() -> void: item_selected.emit(item.id))
		items.add_child(card)
		message_label.hide()
	for player: Player in GameState.players.values():
		_update_balance(null, player)


func _update_balance(_previous: Player, player: Player) -> void:
	if player.user_id != Supabase.auth.session.user.id:
		return
	for id: String in _cards:
		var item := GameState.items[id]
		var card := _cards[id]
		var item_name := tr("ITEM_" + item.kind.to_upper())
		var format_key := "SHOP_ITEM_ONE" if item.price == 1 else "SHOP_ITEM"
		card.text = tr(format_key) % [item_name, item.price]
		card.text += "\n" + tr("HELP_" + item.kind.to_upper())
		card.disabled = player.coins < item.price
		if card.disabled:
			card.text += "\n" + tr("GAME_MORE_COINS") % (item.price - player.coins)
