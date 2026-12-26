class_name PlayerPickerPopup
extends ModalPopup
## This window shows the other players in the game. A selection sends one item request.

@export var player_card_scene: PackedScene

@export var players: VBoxContainer
@export var message_label: Label

var inventory_item_id: String


func _ready() -> void:
	var username_counts: Dictionary[String, int] = {}
	for user: User in GameState.users.values():
		if user.id != Supabase.auth.session.user.id:
			username_counts[user.username] = username_counts.get(user.username, 0) + 1

	var number := 0
	for player: Player in GameState.players.values():
		number += 1
		if player.user_id == Supabase.auth.session.user.id:
			continue

		var card: Button = player_card_scene.instantiate()
		var user: User = GameState.users.get(player.user_id)
		if user == null:
			card.text = tr("PLAYER_PICKER_UNKNOWN") % number
		elif username_counts[user.username] > 1:
			card.text = tr("PLAYER_PICKER_NUMBERED") % [user.username, number]
		else:
			card.text = user.username
		card.pressed.connect(_use_item.bind(player.id))
		players.add_child(card)

	message_label.visible = GameState.players.size() == 1


func _use_item(player_id: String) -> void:
	var body := {
		"gameId": GameState.game.id,
		"inventoryItemId": inventory_item_id,
		"target": {"mode": "other_player", "playerId": player_id},
	}
	Supabase.functions.invoke("use-item", body)
	close()
