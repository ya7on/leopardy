class_name Game
extends RefCounted
## The game uses UTC. If [code]name[/code], [code]startedAt[/code] or [code]finishedAt[/code]
## is [code]null[/code], the model uses an empty string for this field.

var id: String
var board_id: String
var created_by: String
var join_code: String
var name: String
var turn_number: int
var started_at: String
var finished_at: String


func _init(data: Dictionary) -> void:
	id = data.id
	board_id = data.boardId
	created_by = data.createdBy
	join_code = data.joinCode
	name = data.name if data.name != null else ""
	turn_number = data.turnNumber
	started_at = data.startedAt if data.startedAt != null else ""
	finished_at = data.finishedAt if data.finishedAt != null else ""
