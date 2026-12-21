extends Node
## Holds the active game, its players and the current player's private state.

## Emitted after storing the game. The first update has no previous game.
signal game_updated(previous: Game, current: Game)
## Emitted after storing a player. The first update for each ID has no previous player.
signal player_updated(previous: Player, current: Player)
## Emitted after storing the current player's private state.
signal player_private_updated(previous: PlayerPrivate, current: PlayerPrivate)

var game: Game
var players: Dictionary[String, Player] = {}
var player_private: PlayerPrivate


## Discards the previous game and its players without emitting updates.
func clear() -> void:
	game = null
	players.clear()
	player_private = null


## Stores the latest game before notifying listeners.
func update_game(current: Game) -> void:
	var previous := game
	game = current
	game_updated.emit(previous, current)


## Stores the latest player before notifying listeners.
func upsert_player(player: Player) -> void:
	var previous: Player = players.get(player.id)
	players[player.id] = player
	player_updated.emit(previous, player)


## Stores the latest private state before notifying listeners.
func update_player_private(current: PlayerPrivate) -> void:
	var previous := player_private
	player_private = current
	player_private_updated.emit(previous, current)
