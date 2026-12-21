class_name GameScreen
extends Node3D
## Loads the selected game and displays its field.


## Shows the field on success. On failure the games list stays open for retry.
func open(game_id: String) -> bool:
	UI.show_loading()
	var loaded := await _load_game(game_id)
	UI.hide_loading()
	if not loaded:
		UI.show_error("GAME_LOAD_FAILED")
		return false

	show()
	return true


## Hides the field without unloading the scene.
func close() -> void:
	hide()


func _load_game(game_id: String) -> bool:
	var body := {"gameId": game_id}
	var game := await Supabase.functions.invoke("get-game", body)
	if game.error != null:
		return false

	var my_player := await Supabase.functions.invoke("get-my-player", body)
	if my_player.error != null:
		return false

	var players := await Supabase.functions.invoke("list-players", body)
	if players.error != null:
		return false

	GameState.clear()
	GameState.my_player_id = my_player.data.playerId
	GameState.update_game(Game.new(game.data.game))
	for entry in players.data.players:
		GameState.upsert_player(Player.new(entry))
	return true
