class_name PlayerRow
extends HBoxContainer
## The row identifies the player by name and pawn color.

@export var badge: Button
@export var marker: Label
@export var player_name: Label
@export var stats: Label


## The row shows the position, balance and effect for the next roll.
func display(player: Player, local: bool) -> void:
	var active: bool = GameState.game.state.get("playerId") == player.id
	player_name.text = GameState.player_name(player.id)
	if local:
		player_name.text += " " + tr("PLAYER_SELF")
	if active:
		player_name.text = "› " + player_name.text
	player_name.theme_type_variation = &"ActivePlayer" if active else &"Note"
	stats.text = (
		tr("GAME_STATS") % [player.position, GameState.board.tiles.size() + 1, player.coins]
	)
	badge.visible = not GameState.dice_effect(player.id).is_empty()
