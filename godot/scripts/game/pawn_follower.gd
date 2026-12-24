class_name PawnFollower
extends PathFollow3D
## This node moves the pawn and its camera together along the road.

@export var pawn: Pawn

@onready var camera: Camera3D = $CameraAnchor/Camera3D
