class_name Game
extends RefCounted
## A game with UTC timestamps. Empty strings represent a missing name or finish time.

var id: String
var board_id: String
var name: String
var starts_at: String
var finished_at: String


## Maps the API fields to GDScript names, returning null for a malformed game.
static func from_dict(data: Variant) -> Game:
	if not data is Dictionary:
		return null
	for key in ["id", "boardId", "startsAt"]:
		if not data.get(key) is String:
			return null
	for key in ["name", "finishedAt"]:
		if not data.has(key) or (data[key] != null and not data[key] is String):
			return null

	var game := Game.new()
	game.id = data.id
	game.board_id = data.boardId
	game.name = data.name if data.name != null else ""
	game.starts_at = data.startsAt
	game.finished_at = data.finishedAt if data.finishedAt != null else ""
	return game
