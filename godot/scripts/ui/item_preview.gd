class_name ItemPreview
extends SubViewportContainer
## The camera shows the model on a card or a button.

@export var mount: Node3D
@export var die: PackedScene
@export var cursed_die: PackedScene
@export var magnet: PackedScene
@export var golden_die: PackedScene
@export var penalty: PackedScene
@export var redistribution: PackedScene
@export var coin: PackedScene
@export var parcel: PackedScene

var _kind := ""
var _model: Node3D


## The same models appear on the board and in the controls.
func display(kind: String) -> void:
	if _kind == kind:
		return
	_kind = kind
	if _model:
		_model.queue_free()
	var scene: PackedScene = (
		{
			"golden_dice": golden_die,
			"penalty": penalty,
			"redistribution": redistribution,
			"birthday": parcel,
			"die": die,
			"cursed_dice": cursed_die,
			"magnet": magnet,
			"coin": coin,
			"parcel": parcel
		}
		. get(kind)
	)
	if not scene:
		return
	_model = scene.instantiate()
	mount.add_child(_model)
	_model.position.y = -0.5
	mount.rotation_degrees = Vector3(24, -28, -9)
	if kind == "coin":
		_model.rotation.x = PI / 2
		_model.position.y = 0
		_model.scale = Vector3.ONE * 4.1
		mount.rotation_degrees = Vector3(14, -23, -12)
	elif kind == "magnet":
		_model.scale = Vector3.ONE * 1.42
		mount.rotation_degrees = Vector3(12, 20, -18)
