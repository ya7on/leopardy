class_name PlayerSelectionView
extends VBoxContainer
## This view shows the players in the game.

## The signal gives the ID of the selected player in this game.
signal player_selected(player_id: String)

@export var player_card_scene: PackedScene

@export var players: VBoxContainer
@export var message_label: Label

var _cards: Dictionary[String, Button] = {}


func _ready() -> void:
	GameState.user_updated.connect(_on_user_updated)


## The item type determines if the current player can select their own pawn.
func select_targets(include_self: bool) -> void:
	var number := 0
	for player: Player in GameState.players.values():
		number += 1
		var local: bool = player.user_id == Supabase.auth.session.user.id
		if local and not include_self:
			continue

		var card: Button = player_card_scene.instantiate()
		var user: User = GameState.users.get(player.user_id)
		card.text = user.display_name if user else tr("PLAYER_PICKER_UNKNOWN") % number
		if local:
			card.text += " " + tr("PLAYER_SELF")
		card.pressed.connect(func() -> void: player_selected.emit(player.id))
		players.add_child(card)
		_cards[player.user_id] = card

	message_label.visible = _cards.is_empty()


func _on_user_updated(_previous: User, current: User) -> void:
	if current.id in _cards:
		_cards[current.id].text = current.display_name
