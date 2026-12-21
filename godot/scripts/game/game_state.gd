extends Node
## Holds the active game, board and players.

## Emitted after storing the game. The first update has no previous game.
signal game_updated(previous: Game, current: Game)
## Emitted after storing the board and its tiles.
signal board_updated(previous: Board, current: Board)
## Emitted after storing a player. The first update for each ID has no previous player.
signal player_updated(previous: Player, current: Player)

var game: Game
var board: Board
var players: Dictionary[String, Player] = {}


## Discards the previous game, board and players without emitting updates.
func clear() -> void:
	game = null
	board = null
	players.clear()


## Stores the latest game before notifying listeners.
func update_game(current: Game) -> void:
	var previous := game
	game = current
	game_updated.emit(previous, current)


## Stores the board and its tiles before notifying listeners.
func update_board(current: Board) -> void:
	var previous := board
	board = current
	board_updated.emit(previous, current)


## Stores the latest player before notifying listeners.
func upsert_player(player: Player) -> void:
	var previous: Player = players.get(player.id)
	players[player.id] = player
	player_updated.emit(previous, player)
