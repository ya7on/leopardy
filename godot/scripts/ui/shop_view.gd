class_name ShopView
extends VBoxContainer
## This view shows the name and price of each catalog item that has a price.

## The view emits this signal when the user selects an item in the shop.
signal item_selected(item_id: String)

@export var item_card_scene: PackedScene
@export var items: HBoxContainer
@export var message_label: Label
@export var balance: Label

var _cards: Dictionary[String, ItemCard] = {}


func _ready() -> void:
	GameState.player_updated.connect(_update_balance)
	for item: Item in GameState.items.values():
		if item.price == null:
			continue
		var card: ItemCard = item_card_scene.instantiate()
		_cards[item.id] = card
		card.display(item)
		card.action.pressed.connect(func() -> void: item_selected.emit(item.id))
		items.add_child(card)
		card.deal(0.0)
		message_label.hide()
	for player: Player in GameState.players.values():
		_update_balance(null, player)


func _update_balance(_previous: Player, player: Player) -> void:
	if player.user_id != Supabase.auth.session.user.id:
		return
	balance.text = tr("GAME_PAWN_COINS") % player.coins
	for id: String in _cards:
		var item := GameState.items[id]
		var card := _cards[id]
		var format_key := "SHOP_BUY_ONE" if item.price == 1 else "SHOP_BUY"
		card.action.text = tr(format_key) % item.price
		card.action.disabled = player.coins < item.price
		if card.action.disabled:
			var missing := tr("GAME_MORE_COINS") % (item.price - player.coins)
			card.action.text = tr("GAME_COINS") % item.price + "  ·  " + missing
