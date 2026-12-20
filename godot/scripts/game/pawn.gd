class_name Pawn
extends PathFollow3D
## Follows the board curve and offsets the piece when players share a tile.

const SPEED := 16.0
const SPACING := 0.9

var _move: Tween
var _destination := -1.0
var _offset := Vector3.ZERO

@onready var hover_area: Area3D = $Piece/HoverArea
@onready var _piece: Node3D = $Piece
@onready var _center := _piece.position


## Snaps to a loaded position or glides from the current point on the road.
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

	# Leave the group, follow the road center, then settle into the new group.
	var settle := minf(0.2, duration * 0.4)
	_move.tween_property(self, "progress", distance, duration)
	_move.tween_property(_piece, "position", _center, settle)
	var arrival := _move.tween_property(_piece, "position", offset, settle)
	arrival.from(_center).set_delay(duration - settle)
