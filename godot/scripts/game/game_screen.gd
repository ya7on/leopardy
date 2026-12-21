class_name GameScreen
extends Node3D
## Loads the selected game and displays its board.

## Emitted with the translation key for the current loading step.
signal loading_message_changed(message: String)

const SWAY_PERIOD := 18.0
const TILE_COLORS := {
	"bonus": Color("25cfa4"),
	"penalty": Color("ff665b"),
	"gift": Color("ffca19"),
}

@export_category("Board")
@export var tile_scene: PackedScene
@export var finish_material: ShaderMaterial

var functions: SupabaseFunctions

var _sway_time := 0.0
var _mouse_inside := true

@onready var _camera_pivot: Node3D = $CameraPivot
@onready var _camera: Camera3D = $CameraPivot/Camera3D
@onready var _tooltip: BoardTooltip = $Tooltip
@onready var _titles: Dictionary[Area3D, String] = {
	$Path3D/Start: "BOARD_START",
}


func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_MOUSE_EXIT:
		_mouse_inside = false
	elif what == NOTIFICATION_WM_MOUSE_ENTER:
		_mouse_inside = true


func _process(delta: float) -> void:
	if not is_visible_in_tree():
		return

	_sway_time = fmod(_sway_time + delta, SWAY_PERIOD)
	var phase := TAU * _sway_time / SWAY_PERIOD
	_camera_pivot.rotation_degrees = Vector3(0.35 * sin(2.0 * phase), 0.6 * sin(phase), 0.0)


func _physics_process(_delta: float) -> void:
	if not is_visible_in_tree() or not _mouse_inside:
		_tooltip.hide()
		return

	var cursor := get_viewport().get_mouse_position()
	# The camera sways even when the mouse is still.
	var origin := _camera.project_ray_origin(cursor)
	var end := origin + _camera.project_ray_normal(cursor) * _camera.far
	var query := PhysicsRayQueryParameters3D.create(origin, end)
	query.collide_with_areas = true
	query.collide_with_bodies = false
	var hit := get_world_3d().direct_space_state.intersect_ray(query)
	if hit.is_empty():
		_tooltip.hide()
	else:
		_tooltip.show_at(_titles[hit.collider], cursor)


## Opens the game on success or returns a translation key for the failed request.
func start_game(game_id: String) -> String:
	loading_message_changed.emit("GAME_LOADING")
	var game_result := await functions.invoke("get-game", {"gameId": game_id})
	if game_result.error != null:
		return "GAME_FAILED"

	var game := Game.new(game_result.data.game)
	loading_message_changed.emit("BOARD_LOADING")
	var board_result := await functions.invoke("get-board", {"boardId": game.board_id})
	if board_result.error != null:
		return "BOARD_FAILED"

	loading_message_changed.emit("PLAYERS_LOADING")
	var players_result := await functions.invoke("list-players", {"gameId": game.id})
	if players_result.error != null:
		return "PLAYERS_FAILED"

	var board := GetBoardResponse.new(board_result.data)
	var response := ListPlayersResponse.new(players_result.data)
	GameState.clear()
	GameState.update_game(game)
	for player in response.players:
		GameState.upsert_player(player)
	show_board(board)
	return ""


## Spaces tiles evenly along the curve, including the start at position zero.
func show_board(board: GetBoardResponse) -> void:
	var finish := -1
	var positions := board.tile_kinds.keys()
	if not positions.is_empty():
		finish = positions.max() + 1
		positions.append(finish)
	if not board.tile_kinds.has(0):
		positions.append(0)
	positions.sort()

	var curve: Curve3D = $Path3D.curve
	var step := curve.get_baked_length() / maxi(1, positions.size() - 1)
	for index in positions.size():
		var cell: int = positions[index]
		var tile: Area3D = $Path3D/Start
		if cell != 0:
			tile = tile_scene.instantiate()
			$Path3D/Tiles.add_child(tile)
		tile.position = curve.sample_baked(index * step)
		if cell == finish:
			_titles[tile] = "BOARD_FINISH"
			tile.get_node("Face").material_override = finish_material
		elif board.tile_kinds.has(cell):
			var kind := board.tile_kinds[cell]
			_titles[tile] = "BOARD_" + kind.to_upper()
			if cell != 0:
				var face: MeshInstance3D = tile.get_node("Face")
				face.material_override.albedo_color = TILE_COLORS[kind]
	show()
