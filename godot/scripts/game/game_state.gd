extends Node
## This autoload keeps the current game, board, players and users.

## The signal follows a game update. The first update has no previous game.
signal game_updated(previous: Game, current: Game)
## The signal follows an update to the board.
signal board_updated(previous: Board, current: Board)
## The signal follows a player update. For each new ID, the previous player is null.
signal player_updated(previous: Player, current: Player)
## The signal follows a user update. For each new ID, the previous user is null.
signal user_updated(previous: User, current: User)

var game: Game
var board: Board
var players: Dictionary[String, Player] = {}
var users: Dictionary[String, User] = {}


## This method removes the game, board, players and users. It emits no signals.
func clear() -> void:
	game = null
	board = null
	players.clear()
	users.clear()


## The method stores [code]current[/code] before it emits the signal.
func update_game(current: Game) -> void:
	var previous := game
	game = current
	game_updated.emit(previous, current)


## The method stores the board before it emits the signal.
func update_board(current: Board) -> void:
	var previous := board
	board = current
	board_updated.emit(previous, current)


## The method stores [code]player[/code] before it emits the signal.
func upsert_player(player: Player) -> void:
	var previous: Player = players.get(player.id)
	players[player.id] = player
	player_updated.emit(previous, player)


## The method puts [code]user[/code] in [member users] before it emits the signal.
func upsert_user(user: User) -> void:
	var previous: User = users.get(user.id)
	users[user.id] = user
	user_updated.emit(previous, user)
