extends SceneTree
## Offline checks for the board inventory and copy selection.

var _functions := InventoryFunctions.new()
var _state := TestState.new("game", _functions, "user:me")
var _button: TextureButton
var _popup: InventoryPopup
var _grid: GridContainer


func _initialize() -> void:
	_run.call_deferred()


func _run() -> void:
	var screen: GameScreen = load("res://scenes/game/game_screen.tscn").instantiate()
	root.add_child(screen)
	var board := GetBoardResponse.new({"tiles": [{"position": 1, "kind": "gift"}]})
	screen.show_board(Game.new(_functions.game), board, _state)
	var die: DiceButton = screen.get_node("DiceButton")
	_button = die.get_node("Inventory")
	_popup = screen.get_node("InventoryPopup")
	_grid = _popup.get_node("%Grid")
	if _button.is_visible_in_tree():
		return _fail("Inventory appeared before the die")

	_state.on_subscribed("game:game")
	_state.on_subscribed("user:me")
	if not _button.is_visible_in_tree() or _button.disabled or not die.disabled:
		return _fail("Inventory must be available during the countdown")
	if not _button.texture_normal or _button.size != die.size:
		return _fail("The pouch must have an icon the same size as the die")
	if _button.position != Vector2(0, die.size.y + 14):
		return _fail("The pouch must sit directly below the die")
	_button.pressed.emit()
	if _popup.get_node("%Message").text != "INVENTORY_LOADING":
		return _fail("The inventory must wait for the catalog")
	_functions.catalog_ready.emit()
	_check_selection()


func _check_selection() -> void:
	var confirm := _popup.get_node("Confirm")
	if not _popup.visible or _grid.get_child_count() != 3:
		return _fail("Expected three separate copies")
	if _grid.get_child(2).get_node("Name").text != "ITEM_MAGNET":
		return _fail("The grid lost the server order")
	_grid.get_child(0).pressed.emit()
	if not confirm.visible:
		return _fail("Selecting an item must ask for confirmation")
	_popup.get_node("%No").pressed.emit()
	if confirm.visible or not _popup.visible or not _state.used.is_empty():
		return _fail("Cancel must only close the confirmation")
	_grid.get_child(1).pressed.emit()
	_grid.get_child(2).pressed.emit()
	_popup.get_node("%Yes").pressed.emit()
	_popup.get_node("%Yes").pressed.emit()
	if _popup.visible or _state.used != ["second"]:
		return _fail("Confirmation must use the selected copy once and return to the board")

	_button.pressed.emit()
	if _grid.get_child_count() != 3 or confirm.visible:
		return _fail("The placeholder must preserve all copies")
	_popup.get_node("%Close").pressed.emit()
	_check_reload()


func _check_reload() -> void:
	_functions.fail_next = true
	_button.pressed.emit()
	if not _popup.get_node("%Retry").is_visible_in_tree() or _grid.get_child_count() != 0:
		return _fail("A failed load must offer a retry without stale copies")
	_functions.inventory.clear()
	_popup.get_node("%Retry").pressed.emit()
	if _popup.get_node("%Message").text != "INVENTORY_EMPTY" or _functions.requests != 4:
		return _fail("Retry must reload the inventory and display its empty state")
	_popup.get_node("%Close").pressed.emit()

	_functions.delay_next = true
	_button.pressed.emit()
	_popup.get_node("%Close").pressed.emit()
	_button.pressed.emit()
	_functions.answered.emit({"error": {"code": "FAILED"}})
	if _popup.get_node("%Message").text != "INVENTORY_EMPTY":
		return _fail("An old response overwrote the reopened inventory")
	_state.on_broadcast_received(
		"game:game", "game.updated", {"game": {"id": "game", "finishedAt": "finished"}}
	)
	if _button.is_visible_in_tree() or _popup.visible:
		return _fail("The inventory must close when the game ends")
	print("Inventory passed")
	quit()


func _fail(message: String) -> void:
	push_error(message)
	quit(1)


class TestState:
	extends GameState

	var used: Array[String] = []

	## Record the placeholder call without changing any copies.
	func use_item(copy_id: String) -> void:
		used.append(copy_id)


class InventoryFunctions:
	extends SupabaseFunctions

	signal catalog_ready
	signal answered(response: Dictionary)

	var requests := 0
	var fail_next := false
	var delay_next := false
	var game := {
		"id": "game",
		"boardId": "board",
		"name": null,
		"startsAt": "2020-01-01T00:00:00Z",
		"finishedAt": null,
	}
	var inventory := [
		{"id": "first", "playerId": "me", "itemId": "a"},
		{"id": "second", "playerId": "me", "itemId": "a"},
		{"id": "third", "playerId": "me", "itemId": "b"},
	]

	func _init() -> void:
		super(null)

	## Serve the current player's inventory locally.
	func invoke(function_name: String, body: Dictionary = {}) -> Dictionary:
		var data: Dictionary
		match function_name:
			"get-game":
				data = {"game": game}
			"list-players":
				data = {"players": [{"id": "me", "position": 0, "coins": 10}]}
			"get-my-player":
				var now := Time.get_datetime_string_from_system(true)
				data = {"playerId": "me", "gameId": "game", "lastRollAt": now}
			"list-items":
				await catalog_ready
				data = {"items": [{"id": "a", "kind": "banana"}, {"id": "b", "kind": "magnet"}]}
			"list-my-inventory":
				requests += 1
				if delay_next:
					delay_next = false
					return await answered
				if fail_next or body.get("gameId") != game.id:
					fail_next = false
					return {"error": {"code": "FAILED"}}
				data = {"inventory": inventory}
			_:
				push_error("Unexpected request: " + function_name)
		return {"data": data, "error": null}
