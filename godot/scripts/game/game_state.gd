extends Node
## This autoload keeps the current game, board, players, users, catalog, inventory and effects.

## The signal follows a game update. The first update has no previous game.
signal game_updated(previous: Game, current: Game)
## The signal follows an update to the board.
signal board_updated(previous: Board, current: Board)
## The signal follows a player update. For each new ID, the previous player is null.
signal player_updated(previous: Player, current: Player)
## The signal follows a user update. For each new ID, the previous user is null.
signal user_updated(previous: User, current: User)
## The signal follows a catalog item update. For each new ID, the previous item is null.
signal item_updated(previous: Item, current: Item)
## The signal follows an inventory update. For each new ID, the previous copy is null.
## After removal, the current copy is null.
signal inventory_item_updated(previous: InventoryItem, current: InventoryItem)

## The signal follows a change to the effects of a player.
signal effects_updated

var effects: Dictionary[String, PlayerEffect] = {}
var game: Game
var board: Board
var players: Dictionary[String, Player] = {}
var users: Dictionary[String, User] = {}
var items: Dictionary[String, Item] = {}
var inventory: Dictionary[String, InventoryItem] = {}


## This method removes all data from the autoload. It emits no signals.
func clear() -> void:
	game = null
	board = null
	players.clear()
	users.clear()
	items.clear()
	inventory.clear()
	effects.clear()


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


## The method puts [code]item[/code] in [member items] before it emits the signal.
func upsert_item(item: Item) -> void:
	var previous: Item = items.get(item.id)
	items[item.id] = item
	item_updated.emit(previous, item)


## The method puts [code]item[/code] in [member inventory] before it emits the signal.
func upsert_inventory_item(item: InventoryItem) -> void:
	var previous: InventoryItem = inventory.get(item.id)
	inventory[item.id] = item
	inventory_item_updated.emit(previous, item)


## The method emits the signal only if it removes a copy.
func remove_inventory_item(inventory_item_id: String) -> void:
	var previous: InventoryItem = inventory.get(inventory_item_id)
	if previous != null:
		inventory.erase(inventory_item_id)
		inventory_item_updated.emit(previous, null)


## This method checks the effect for the next turn of the specified player.
func next_roll_cursed(player_id: String) -> bool:
	var effect: PlayerEffect = effects.get(player_id + "/cursed_dice")
	if not effect or game.state.type != "player_turn":
		return false
	var order := players.keys()
	var next_round := int(game.state.round)
	if order.find(player_id) < order.find(game.state.playerId):
		next_round += 1
	return effect.expires_round > next_round


## The server keeps one effect of each type for a player.
func upsert_effect(effect: PlayerEffect) -> void:
	effects[effect.player_id + "/" + effect.kind] = effect
	effects_updated.emit()


## This method removes an effect when the server reports its removal.
func remove_effect(player_id: String, kind: String) -> void:
	if effects.erase(player_id + "/" + kind):
		effects_updated.emit()


## This method gives the name of the player or the player number.
func player_name(player_id: String) -> String:
	var player := players[player_id]
	var user: User = users.get(player.user_id)
	if user:
		return user.display_name
	return tr("PLAYER_PICKER_UNKNOWN") % (players.keys().find(player_id) + 1)
