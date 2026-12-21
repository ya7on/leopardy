class_name GameScreen
extends Node3D
## Loads the selected game and displays its field.


## Loads the game before showing the field. A failed request stops the game.
func open(game_id: String) -> void:
	UI.show_loading()
	var body := {"gameId": game_id}
	var game := await Supabase.functions.invoke("get-game", body)
	if game.error != null:
		_load_failed()
		return

	var my_player := await Supabase.functions.invoke("get-my-player", body)
	if my_player.error != null:
		_load_failed()
		return

	var players := await Supabase.functions.invoke("list-players", body)
	if players.error != null:
		_load_failed()
		return

	GameState.clear()
	GameState.player_private = PlayerPrivate.new(my_player.data)
	GameState.update_game(Game.new(game.data.game))
	for entry in players.data.players:
		GameState.upsert_player(Player.new(entry))

	UI.hide_loading()
	show()


## Hides the field without unloading the scene.
func close() -> void:
	hide()


func _load_failed() -> void:
	UI.hide_loading()
	OS.alert(tr("GAME_LOAD_FAILED"), tr("ERROR_TITLE"))
	get_tree().quit(1)
