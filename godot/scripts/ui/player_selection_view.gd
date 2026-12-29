class_name PlayerSelectionView
extends VBoxContainer
## This view shows the other players in the game.

## The signal gives the ID of the selected player in this game.
signal player_selected(player_id: String)

@export var player_card_scene: PackedScene

@export var players: VBoxContainer
@export var message_label: Label

var _cards: Dictionary[String, Button] = {}


func _ready() -> void:
	var number := 0
	for player: Player in GameState.players.values():
		number += 1
		if player.user_id == Supabase.auth.session.user.id:
			continue

		var card: Button = player_card_scene.instantiate()
		var user: User = GameState.users.get(player.user_id)
		card.text = user.display_name if user else tr("PLAYER_PICKER_UNKNOWN") % number
		card.pressed.connect(func() -> void: player_selected.emit(player.id))
		players.add_child(card)
		_cards[player.user_id] = card

	message_label.visible = GameState.players.size() == 1
	GameState.user_updated.connect(_on_user_updated)


func _on_user_updated(_previous: User, current: User) -> void:
	if current.id in _cards:
		_cards[current.id].text = current.display_name
