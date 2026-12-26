class_name PlayerSelectionView
extends VBoxContainer
## This view shows the other players in the game.

## The signal gives the ID of the selected player in this game.
signal player_selected(player_id: String)

@export var player_card_scene: PackedScene

@export var players: VBoxContainer
@export var message_label: Label


func _ready() -> void:
	var number := 0
	for player: Player in GameState.players.values():
		number += 1
		if player.user_id == Supabase.auth.session.user.id:
			continue

		var card: Button = player_card_scene.instantiate()
		var user: User = GameState.users.get(player.user_id)
		card.text = user.username if user else tr("PLAYER_PICKER_UNKNOWN") % number
		card.pressed.connect(_select_player.bind(player.id))
		players.add_child(card)

	message_label.visible = GameState.players.size() == 1


func _select_player(player_id: String) -> void:
	for card in players.get_children():
		if card is Button:
			card.disabled = true
	player_selected.emit(player_id)
