class_name Die3D
extends MeshInstance3D
## A unit die rolling along its local X axis, one edge per step.

const QUARTER := PI / 2.0

@onready var _surface: ShaderMaterial = material_override
@onready var _number: Label3D = $Number
@onready var _bevel: float = _surface.get_shader_parameter("bevel")


## Local +Y, -X, -Y and +X face up in succession. Reserve +Y for custom results.
static func landing_step(earliest: int, value: int) -> int:
	if value == 3:
		return earliest + earliest % 2
	var face := 0
	if value == 1:
		face = 1
	elif value == 2:
		face = 3
	return earliest + posmod(face - earliest, 4)


## Change the upper face while it points down and align large numbers with the camera.
func set_top(value: int, final_heading: float) -> void:
	_surface.set_shader_parameter("top_value", value)
	_number.visible = value > 6
	if _number.visible:
		_number.text = str(value)
		_number.pixel_size = minf(0.008, 0.012 / _number.text.length())
		_number.rotation.y = -final_heading


## Keep the rounded edge in contact with the table throughout each quarter turn.
func roll_at(center: Vector3, heading: float, steps: float) -> void:
	var turn := fposmod(steps, 1.0) * QUARTER
	var core := 0.5 - _bevel
	var tilt := Basis(Vector3.FORWARD, steps * QUARTER)
	var direction := Basis(Vector3.UP, heading)
	basis = direction * tilt
	var shift := core * (1.0 - cos(turn) + sin(turn) - 2.0 * fposmod(steps, 1.0))
	position = center + direction.x * shift
	position.y = _bevel + core * (cos(turn) + sin(turn))
