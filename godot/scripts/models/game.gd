class_name Game
extends RefCounted
## A game with UTC timestamps. Empty strings represent a missing name or finish time.

var id: String
var board_id: String
var name: String
var starts_at: String
var finished_at: String


func _init(data: Dictionary) -> void:
	id = data.id
	board_id = data.boardId
	name = data.name if data.name != null else ""
	starts_at = data.startsAt
	finished_at = data.finishedAt if data.finishedAt != null else ""
