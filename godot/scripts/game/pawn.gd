class_name Pawn
extends PathFollow3D
## Follows the board curve and offsets the piece when players share a tile.

const SPEED := 7.0
const STEP_LENGTH := 2.0
const SIDE_LEAN := deg_to_rad(12.0)
const FORWARD_LEAN := deg_to_rad(5.0)
const BASE_RADIUS := 0.41
const SPACING := 0.9

var _move: Tween
var _destination := -1.0
var _offset := Vector3.ZERO

@onready var hover_area: Area3D = $Piece/HoverArea
@onready var _piece: Node3D = $Piece
@onready var _center := _piece.position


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
		return

	var duration := maxf(0.2, absf(distance - progress) / SPEED)
	_move = create_tween().set_parallel().set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
	if is_equal_approx(progress, distance):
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
	var weight := smoothstep(0.0, 0.5, minf(t, 1.0 - t) * steps)
	var sway := sin(t * steps * PI) * weight
	_piece.rotation.x = -FORWARD_LEAN * weight
	_piece.rotation.z = SIDE_LEAN * sway
	# Lift the base onto its edge as the pawn leans.
	v_offset = BASE_RADIUS * sin(_piece.basis.y.angle_to(Vector3.UP))
