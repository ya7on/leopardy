class_name Game
extends RefCounted
## The game uses UTC. If [code]name[/code] or [code]finishedAt[/code] is [code]null[/code],
## the model uses an empty string for this field.

var id: String
var board_id: String
var name: String
var turn_number: int
var starts_at: String
var finished_at: String


func _init(data: Dictionary) -> void:
	id = data.id
	board_id = data.boardId
	name = data.name if data.name != null else ""
	turn_number = data.turnNumber
	starts_at = data.startsAt
	finished_at = data.finishedAt if data.finishedAt != null else ""
