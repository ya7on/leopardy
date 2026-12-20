class_name DiceRollPopup
extends Control
## Runs the roll independently of the network and board camera.

const MIN_SECONDS := 2.0
const BRAKE_SECONDS := 0.8
const RADIUS := 2.0
const STEPS_PER_SECOND := 10.0
const START_ANGLE := -0.55

var _elapsed := 0.0
var _brake_at := INF
var _value := 0

@onready var _die: Die3D = %Die3D
@onready var _shadow: MeshInstance3D = %Shadow


func _ready() -> void:
	set_process(false)
	_on_resized()


func _process(delta: float) -> void:
	_elapsed += delta
	_pose()
	if _elapsed >= _brake_at + BRAKE_SECONDS:
		set_process(false)
		var tween := create_tween()
		tween.tween_interval(0.7)
		tween.tween_property(self, "modulate:a", 0.0, 0.3)
		tween.tween_callback(hide)


## Circle until the server chooses the upper face.
func start() -> void:
	_elapsed = 0.0
	_brake_at = INF
	_value = 0
	modulate.a = 1.0
	_die.set_top(3, 0.0)
	_pose()
	show()
	set_process(true)


## Brake over four edge turns and return when the result has faded out.
func land(value: int) -> void:
	var earliest := maxf(_elapsed, MIN_SECONDS - BRAKE_SECONDS)
	var step := Die3D.landing_step(ceili(earliest * STEPS_PER_SECOND), value)
	_brake_at = step / STEPS_PER_SECOND
	_value = value
	await hidden


## Close without presenting a result if the request failed.
func cancel() -> void:
	set_process(false)
	hide()


func _pose() -> void:
	var steps := minf(_elapsed, _brake_at) * STEPS_PER_SECOND
	var angle := START_ANGLE + steps / RADIUS
	var radius := RADIUS
	var inward := 0.0
	if _elapsed >= _brake_at:
		var t := minf((_elapsed - _brake_at) / BRAKE_SECONDS, 1.0)
		var turns := 4.0 * t * (2.0 - t)
		# Two turns before landing, the future top is facing the floor.
		if _value > 3 and turns >= 2.0:
			_die.set_top(_value, angle + 4.0 / RADIUS + PI)
			_value = 0
		steps += turns
		angle += turns / RADIUS
		radius *= 1.0 - smoothstep(0.0, 1.0, t)
		# Tangent of the shrinking spiral, including its limit at the center.
		inward = atan2(6.0 * t, 4.0 * (1.0 - t) * (1.0 - t) * (1.0 + 2.0 * t))
	var center := Vector3.RIGHT.rotated(Vector3.UP, angle) * radius
	_die.roll_at(center, angle + PI / 2.0 + inward, steps)
	_shadow.position = center + Vector3(0.1, 0, 0.06)


func _on_resized() -> void:
	var preview: Control = $Preview
	if preview.size.x == 0.0:
		return
	var available := size / preview.size
	preview.pivot_offset = preview.size / 2.0
	preview.scale = Vector2.ONE * minf(available.x, available.y)
