class_name PawnFollower
extends PathFollow3D
## This node moves the pawn and its camera together along the road.

@export_category("Nodes")
@export var pawn: Pawn
@export var camera: Camera3D

var board_position: int
