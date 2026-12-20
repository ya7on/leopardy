class_name Pawn
extends PathFollow3D
## Follows the board curve and offsets the piece when players share a tile.

const SPEED := 7.0
const STEP_LENGTH := 2.0
const SIDE_LEAN := deg_to_rad(12.0)
const FORWARD_LEAN := deg_to_rad(5.0)
const BASE_RADIUS := 0.41
const SPACING := 0.9
const COLORS := [
	Color("590f23"),
	Color("8e123c"),
	Color("c60947"),
	Color("f01f1a"),
	Color("ff491b"),
	Color("ff786e"),
	Color("f69d95"),
	Color("ffd1bf"),
	Color("b53e20"),
	Color("b77641"),
	Color("ff7110"),
	Color("ffaf76"),
	Color("e99600"),
	Color("ffc400"),
	Color("ffe82c"),
	Color("fff0bd"),
	Color("395825"),
	Color("778a1a"),
	Color("009342"),
	Color("52bd24"),
	Color("85e948"),
	Color("b4e520"),
	Color("e0f97b"),
	Color("bce3a1"),
	Color("005740"),
	Color("006578"),
	Color("008779"),
	Color("00c77a"),
	Color("00bbb9"),
	Color("12e7dc"),
	Color("80f7ba"),
	Color("85edff"),
	Color("142558"),
	Color("275484"),
	Color("1748de"),
	Color("007cae"),
	Color("00b7fa"),
	Color("6083ff"),
	Color("78c2ff"),
	Color("bfd8ff"),
	Color("311643"),
	Color("482699"),
	Color("8b1db3"),
	Color("753cf5"),
	Color("c44fe2"),
	Color("9074aa"),
	Color("ad99ff"),
	Color("e5b2ff"),
	Color("75176f"),
	Color("a42764"),
	Color("f806bb"),
	Color("f3277d"),
	Color("ff4761"),
	Color("ff72c5"),
	Color("ffacd1"),
	Color("ffd3ed"),
	Color("282734"),
	Color("49536a"),
	Color("7789a2"),
	Color("bbc4d1"),
	Color("61362b"),
	Color("906551"),
	Color("d9bc8e"),
	Color("f8f9ff"),
]

@export_category("Appearance")
@export var shapes: Array[PackedScene]
@export var plastic: StandardMaterial3D

var hover_area: Area3D

var _move: Tween
var _destination := -1.0
var _offset := Vector3.ZERO

@onready var _piece: Node3D = $Piece
@onready var _center := _piece.position


## Uses the low six hash bits for color and the remaining bits for shape.
func setup(player_id: String) -> void:
	var id_hash := player_id.hash()
	plastic.albedo_color = COLORS[id_hash & 63]
	hover_area = shapes[(id_hash >> 6) % shapes.size()].instantiate()
	for part in hover_area.get_children():
		if part is GeometryInstance3D:
			part.material_override = plastic
	_piece.add_child(hover_area)


## Only travel along the road delays the coin popup.
func is_walking() -> bool:
	return _move != null and _move.is_running() and not is_equal_approx(progress, _destination)


## Snaps to a loaded position or walks from the current point on the road.
func place(distance: float, index: int, count: int, animate: bool) -> void:
	var offset := _center
	if count > 1:
		# Keep adjacent bases one spacing apart as the circle grows.
		var radius := SPACING / (2.0 * sin(PI / count))
		offset += Vector3.RIGHT.rotated(Vector3.UP, TAU * index / count) * radius

	if animate and _destination == distance and _offset == offset:
		return
	if _move:
		_move.kill()
	_piece.rotation = Vector3.ZERO
	v_offset = 0.0
	_destination = distance
	_offset = offset
	if not animate:
		progress = distance
		_piece.position = offset
		hover_area.rotation.y = -rotation.y
		return

	var duration := maxf(0.2, absf(distance - progress) / SPEED)
	_move = create_tween().set_parallel().set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
	if is_equal_approx(progress, distance):
		hover_area.rotation.y = -rotation.y
		_move.tween_property(_piece, "position", offset, duration)
		return

	# PathFollow3D faces along the curve. Turn the piece around for a reverse move.
	_piece.rotation.y = PI if distance < progress else 0.0
	var steps := maxi(2, roundi(absf(distance - progress) / STEP_LENGTH))
	_move.tween_method(_walk.bind(progress, steps), 0.0, 1.0, duration)

	# Leave the group, follow the road center, then settle into the new group.
	var settle := minf(0.2, duration * 0.4)
	_move.tween_property(_piece, "position", _center, settle)
	var arrival := _move.tween_property(_piece, "position", offset, settle)
	arrival.from(_center).set_delay(duration - settle)


func _walk(t: float, start: float, steps: int) -> void:
	progress = lerpf(start, _destination, t)
	# Keep the silhouette facing the camera while the lean follows the road.
	hover_area.rotation.y = -rotation.y - _piece.rotation.y
	var weight := smoothstep(0.0, 0.5, minf(t, 1.0 - t) * steps)
	var sway := sin(t * steps * PI) * weight
	_piece.rotation.x = -FORWARD_LEAN * weight
	_piece.rotation.z = SIDE_LEAN * sway
	# Lift the base onto its edge as the pawn leans.
	v_offset = BASE_RADIUS * sin(_piece.basis.y.angle_to(Vector3.UP))
