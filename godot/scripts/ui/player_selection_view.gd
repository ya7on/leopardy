class_name PlayerSelectionView
extends VBoxContainer
## This view shows the other players in the game.

## The signal gives the ID of the selected player in this game.
signal player_selected(player_id: String)

@export var player_card_scene: PackedScene

@export var players: VBoxContainer
@export var message_label: Label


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
		card.pressed.connect(func() -> void: player_selected.emit(player.id))
		players.add_child(card)

	message_label.visible = GameState.players.size() == 1
