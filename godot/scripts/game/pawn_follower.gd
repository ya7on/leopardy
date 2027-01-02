class_name PawnFollower
extends PathFollow3D
## This node moves the pawn and its camera together along the road.

const PAWN_SPACING := 0.47
const GRID_ANGLE := deg_to_rad(18.0)
const TILE_HEIGHT := 0.22

@export_category("Nodes")
@export var pawn: Pawn
@export var token: EffectToken
@export var camera: Camera3D
@export var portrait: Camera3D
@export var steps: Label3D

var board_position: int
var _focus: Vector3
var _offset: Vector3


func _ready() -> void:
	get_viewport().size_changed.connect(_fit_camera)


## This method puts the pawn at the specified grid position.
func place(slot: int) -> void:
	var offset := Vector3(slot % 3 - 1, 0, floori(slot / 3.0) - 1) * PAWN_SPACING
	offset.y = TILE_HEIGHT
	pawn.global_position = global_position + offset.rotated(Vector3.UP, GRID_ANGLE)


## The camera keeps the active pawn in front of other pawns on the same tile.
func frame(direction: Vector3, shared: bool) -> void:
	var to_center := (global_position - pawn.global_position) * Vector3(1, 0, 1)
	if shared and not to_center.is_zero_approx():
		direction = to_center
	var heading := direction.normalized().rotated(Vector3.UP, 0.43)
	var right := heading.cross(Vector3.UP)
	token.global_position = pawn.global_position + right * 0.45 + Vector3.UP * 0.04
	token.global_rotation = Vector3(deg_to_rad(9), atan2(-heading.x, -heading.z), 0)
	_focus = pawn.global_position + Vector3.UP * 0.46 + right * 0.47
	_offset = Vector3.UP * 1.08 - heading * 2.15
	if shared:
		_offset = Vector3.UP * 1.76 - heading * 1.93
	_fit_camera()


## The camera moves back from the pawn before the first step.
func follow() -> void:
	if camera.current:
		return
	var back := (_offset * Vector3(1, 0, 1)).normalized()
	camera.position = Vector3.UP * 4.9 + back * 5.25
	camera.rotation = Vector3(deg_to_rad(-40), atan2(back.x, back.z), 0)
	await CameraUtils.transition_to(camera)


func _fit_camera() -> void:
	var size := get_viewport().get_visible_rect().size
	if size.x > 0 and size.y > 0:
		portrait.global_position = _focus + _offset * maxf(1.0, 1.0 / size.aspect())
		portrait.look_at(_focus)


## The pawn jumps when the turn starts.
func greet() -> void:
	var tween := create_tween().set_trans(Tween.TRANS_QUAD)
	tween.tween_property(pawn, "position:y", TILE_HEIGHT + 0.12, 0.13).set_ease(Tween.EASE_OUT)
	tween.tween_property(pawn, "position:y", TILE_HEIGHT, 0.13).set_ease(Tween.EASE_IN)
	await tween.finished


## Each step removes one from the count.
func count_steps(count: int) -> void:
	steps.visible = count > 0
	steps.text = str(count)
	if count > 0:
		steps.position = pawn.position + Vector3.UP * (0.95 if portrait.current else 1.48)
		create_tween().tween_property(steps, "scale", Vector3.ONE, 0.13).from(Vector3.ONE * 1.4)
