class_name GameState
extends RefCounted
## Holds one game and its players keyed by player ID.

## Emitted after assigning the game. The first assignment has no previous game.
signal game_updated(previous: Game, current: Game)
## Emitted after storing a player. The first update for each ID has no previous player.
signal player_updated(previous: Player, current: Player)

var game: Game:
	set(value):
		var previous := game
		game = value
		game_updated.emit(previous, game)

var players: Dictionary[String, Player] = {}


## Stores the latest player before notifying listeners.
func upsert_player(player: Player) -> void:
	var previous: Player = players.get(player.id)
	players[player.id] = player
	player_updated.emit(previous, player)
