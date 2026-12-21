class_name GameState
extends RefCounted
## Holds one game and its players keyed by player ID.

## Emitted after assigning the game. The first assignment has no previous game.
signal game_updated(previous: Game, current: Game)

var game: Game:
	set(value):
		var previous := game
		game = value
		game_updated.emit(previous, game)

var players: Dictionary[String, Player] = {}
