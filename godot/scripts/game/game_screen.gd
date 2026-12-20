class_name GameScreen
extends Node3D
## Places tiles and player pawns and identifies the piece under the cursor.

const SWAY_PERIOD := 18.0
const TILE_COLORS := {
	"bonus": Color("25cfa4"),
	"penalty": Color("ff665b"),
	"gift": Color("ffca19"),
}

@export_category("Board")
@export var tile_scene: PackedScene
@export var finish_material: ShaderMaterial
@export var pawn_scene: PackedScene

var _state: GameState
var _distances: Dictionary[int, float] = {}
var _pawns: Dictionary[String, Pawn] = {}
var _coin_queue: Array[Dictionary] = []
var _sway_time := 0.0
var _mouse_inside := true

@onready var _camera_pivot: Node3D = $CameraPivot
@onready var _camera: Camera3D = $CameraPivot/Camera3D
@onready var _tooltip: BoardTooltip = $Tooltip
@onready var _coin_popup: CoinPopup = $CoinPopup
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

	if not _coin_queue.is_empty() and not _coin_popup.visible:
		_show_next_balance()

	_sway_time = fmod(_sway_time + delta, SWAY_PERIOD)
	var phase := TAU * _sway_time / SWAY_PERIOD
	_camera_pivot.rotation_degrees = Vector3(0.35 * sin(2.0 * phase), 0.6 * sin(phase), 0.0)


func _physics_process(_delta: float) -> void:
	if not is_visible_in_tree() or not _mouse_inside or _coin_popup.visible:
		_tooltip.hide()
		return

	# The camera sways even when the mouse is still.
	var cursor := get_viewport().get_mouse_position()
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


## Spaces tiles evenly along the curve, including the start at position zero.
func show_board(board: GetBoardResponse, state: GameState) -> void:
	_state = state
	_state.players_loaded.connect(_sync_pawns.bind(false))
	_state.player_updated.connect(_on_player_updated)
	_state.balance_updated.connect(_on_balance_updated)

	var positions := board.tile_kinds.keys()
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
		_distances[cell] = index * step
		tile.position = curve.sample_baked(_distances[cell])
		if board.tile_kinds.has(cell):
			var kind := board.tile_kinds[cell]
			_titles[tile] = "BOARD_" + kind.to_upper()
			var face: MeshInstance3D = tile.get_node("Face")
			if cell != 0 and cell == positions.back():
				face.material_override = finish_material
			else:
				face.material_override.albedo_color = TILE_COLORS[kind]
	show()


func _on_player_updated(player: Player, previous: Player) -> void:
	if not previous or player.position != previous.position:
		_sync_pawns(true)


func _on_balance_updated(player: Player, change: int) -> void:
	_coin_queue.append({"id": player.id, "coins": player.coins, "change": change})


func _show_next_balance() -> void:
	var update := _coin_queue[0]
	var pawn: Pawn = _pawns.get(update.id)
	if update.change != 0 and pawn and pawn.is_walking():
		return

	_coin_queue.pop_front()
	$CoinCounter.show_balance(update.coins)
	if update.change != 0:
		_tooltip.hide()
		_coin_popup.show_change(update.change)


func _sync_pawns(animate: bool) -> void:
	var groups: Dictionary[int, Array] = {}
	for player: Player in _state.players.values():
		if not _distances.has(player.position):
			continue
		if not groups.has(player.position):
			groups[player.position] = []
		groups[player.position].append(player.id)

	for id in _pawns.keys():
		var player: Player = _state.players.get(id)
		if not player or not _distances.has(player.position):
			_titles.erase(_pawns[id].hover_area)
			_pawns[id].queue_free()
			_pawns.erase(id)

	for cell in groups:
		var ids := groups[cell]
		for index in ids.size():
			var id: String = ids[index]
			var existing := _pawns.has(id)
			if not existing:
				_add_pawn(id)
			_pawns[id].place(_distances[cell], index, ids.size(), animate and existing)


func _add_pawn(id: String) -> void:
	var pawn: Pawn = pawn_scene.instantiate()
	$Path3D.add_child(pawn)
	_pawns[id] = pawn
	_titles[pawn.hover_area] = "BOARD_PLAYER"
