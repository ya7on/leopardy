class_name GameScreen
extends Node3D
## Loads the selected game and displays its field.


## Loads the game before showing the field. A failed request stops the game.
func open(game_id: String) -> void:
	UI.show_loading()
	var game := await Supabase.functions.invoke("get-game", {"gameId": game_id})
	if game.error != null:
		ProcessHelpers.fatal("GAME_LOAD_FAILED")
		return

	var my_player := await Supabase.functions.invoke("get-my-player", {"gameId": game_id})
	if my_player.error != null:
		ProcessHelpers.fatal("GAME_LOAD_FAILED")
		return

	var players := await Supabase.functions.invoke("list-players", {"gameId": game_id})
	if players.error != null:
		ProcessHelpers.fatal("GAME_LOAD_FAILED")
		return

	GameState.clear()
	GameState.update_player_private(PlayerPrivate.new(my_player.data))
	GameState.update_game(Game.new(game.data.game))
	for entry in players.data.players:
		GameState.upsert_player(Player.new(entry))

	UI.hide_loading()
	show()


## Hides the field without unloading the scene.
func close() -> void:
	hide()
