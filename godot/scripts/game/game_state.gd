class_name GameState
extends RefCounted
## Holds one game and its players keyed by player ID.

var game: Game
var players: Dictionary[String, Player] = {}
