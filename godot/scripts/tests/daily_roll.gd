extends SceneTree
## Offline regression check for a roll that would overshoot the finish.


func _initialize() -> void:
	_run.call_deferred()


func _run() -> void:
	var functions := RollFunctions.new()
	var state := GameState.new("game", functions, "user:me")
	var screen: GameScreen = load("res://scenes/game/game_screen.tscn").instantiate()
	root.add_child(screen)
	var board := GetBoardResponse.new({"tiles": [{"position": 10, "kind": "bonus"}]})
	screen.show_board(Game.new(functions.game), board, state)
	state.on_subscribed("game:game")
	state.on_subscribed("user:me")

	var tiles := screen.get_node("Path3D/Tiles")
	if tiles.get_child_count() != 2:
		return _fail("The finish must be separate from the last tile")
	if tiles.get_child(0).get_node("Face").material_override == screen.finish_material:
		return _fail("The last bonus tile lost its color")
	if tiles.get_child(1).get_node("Face").material_override != screen.finish_material:
		return _fail("The finish is missing its checkerboard")

	var button: DiceButton = screen.get_node("DiceButton")
	var popup: DiceRollPopup = screen.get_node("DiceRollPopup")
	var pawn: Pawn = screen.get_node("Path3D/Pawn")
	var start := pawn.progress
	button.pressed.emit()
	button.pressed.emit()
	state.on_broadcast_received(
		"game:game", "player.updated", {"player": {"id": "me", "position": 11, "coins": 0}}
	)
	functions.answered.emit({"data": {"value": 3, "position": 11}, "error": null})
	await create_timer(2.5).timeout
	if functions.requests != 1 or not popup.visible or button.visible:
		return _fail("Expected one winning roll, a visible result and a hidden button")
	if pawn.is_walking() or pawn.progress != start:
		return _fail("The early player update moved the pawn before the result faded")
	await create_timer(6.0).timeout
	if popup.visible or not is_equal_approx(pawn.progress_ratio, 1.0):
		return _fail("The pawn must land on position 11 after the roll")
	print("Daily roll passed")
	quit()


func _fail(message: String) -> void:
	push_error(message)
	quit(1)


class RollFunctions:
	extends SupabaseFunctions

	## Completes the pending roll after the simulated player update.
	signal answered(response: Dictionary)

	var requests := 0
	var game := {
		"id": "game",
		"boardId": "board",
		"name": null,
		"startsAt": "2020-01-01T00:00:00Z",
		"finishedAt": null,
	}

	func _init() -> void:
		super(null)

	## Responds locally without a session or network access.
	func invoke(function_name: String, _body: Dictionary = {}) -> Dictionary:
		var data: Dictionary
		match function_name:
			"get-game":
				data = {"game": game}
			"list-players":
				data = {"players": [{"id": "me", "position": 10, "coins": 0}]}
			"get-my-player":
				data = {"playerId": "me", "gameId": "game", "lastRollAt": null}
			"list-items":
				data = {"items": []}
			"daily-roll":
				requests += 1
				return await answered
		return {"data": data, "error": null}
