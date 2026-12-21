extends SceneTree
## Offline check for the start, last regular tile and separate finish.


func _initialize() -> void:
	_run.call_deferred()


func _run() -> void:
	# Load GameScreen after the script runner has registered the GameState autoload.
	var screen: Node3D = load("res://scenes/game/game_screen.tscn").instantiate()
	root.add_child(screen)
	screen.show_board(GetBoardResponse.new({"tiles": [{"position": 10, "kind": "bonus"}]}))

	var path: Path3D = screen.get_node("Path3D")
	if not path.get_node("Start").position.is_equal_approx(path.curve.sample_baked(0.0)):
		return _fail("The start must sit at the beginning of the road")
	var tiles := path.get_node("Tiles")
	if tiles.get_child_count() != 2:
		return _fail("The finish must be separate from the last tile")
	var middle := path.curve.sample_baked(path.curve.get_baked_length() / 2.0)
	if not tiles.get_child(0).position.is_equal_approx(middle):
		return _fail("The single regular tile must sit halfway along the road")
	if tiles.get_child(0).get_node("Face").material_override == screen.finish_material:
		return _fail("The last bonus tile lost its color")
	if tiles.get_child(1).get_node("Face").material_override != screen.finish_material:
		return _fail("The finish is missing its checkerboard")
	var end := path.curve.sample_baked(path.curve.get_baked_length())
	if not tiles.get_child(1).position.is_equal_approx(end):
		return _fail("The finish must sit at the end of the road")
	print("Board passed")
	quit()


func _fail(message: String) -> void:
	push_error(message)
	quit(1)
