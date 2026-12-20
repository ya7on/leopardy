class_name ListGamesResponse
extends RefCounted
## The current user's games in server order.

var games: Array[Game] = []


## Rejects malformed responses before the screen renders any cards.
static func from_dict(data: Variant) -> ListGamesResponse:
	if not data is Dictionary or not data.get("games") is Array:
		return null

	var response := ListGamesResponse.new()
	for entry in data.games:
		var game := Game.from_dict(entry)
		if game == null:
			return null
		response.games.append(game)
	return response
