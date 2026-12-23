# Leopardy terms

Use these terms in documentation and code comments.
Do not change identifiers, API messages or UI text.

## Game and account

| Term | Meaning in Leopardy |
| --- | --- |
| User | Person with a Supabase Auth account. The Auth user ID identifies the account. |
| Caller | User that sends a request with a verified session. |
| Player | User in one game. A player ID identifies the user only in this game. |
| Role | Set of permissions for a user. The role `player` does not give membership in a game. |
| Permission | Access to an operation. The permission for game requests is `game.play`. |
| Active game | Game at or after its start time with no finish time. |
| Turn | Time for the roll of the current player. A purchase does not use a turn. |
| Roll | One operation that gives a die value and the position after the move. |
| Board | Path for the players in a game. Different games can use the same board. |
| Position | Step number on the path. Position 0 is the start. |
| Tile | Board element at a specified position. A gap has no tile. |
| Finish | Position one step after the last tile on a board with tiles. On an empty board, a roll is not possible. |
| Pawn | Model that shows a player on the board. |
| Item | Type of object in the shared catalog. |
| Copy | One item in the inventory of a player. Each copy has a different ID. |
| Gift | Copy that a player can get on a gift tile. |

## Software

Use the terms in the [API](../../../../docs/game/api.md) and the
[client architecture](../../../../docs/godot/architecture.md) for software components.

- The access token identifies the session. For game requests, the server also examines the permissions of the user.
  The client uses a refresh token to restore the session.
- A handler receives a request. A repository sends SQL to the database. The operations in a transaction use one connection.
- A broadcast sends an event to a topic. A subscription lets a client receive events for this topic.
- A scene contains nodes. A node emits a signal. All scenes can use the same autoload.

## Technical terms in context

For software components and operations, examine rules 1.5 (category 19) and 1.12 (category 2).
If an approved general verb gives the same information accurately, use it.
Examine the word independently in each sentence.

| Context | Project term and function |
| --- | --- |
| Account | Users sign in. The client can restore a session. |
| Files and input | Users press a key. Scripts load scenes and save data. |
| API | Functions return data. Clients can subscribe to topics. A database can lock a row. |
| Game data | The field `kind` gives the type of tile or item. The noun `turn` identifies a game turn here. The dictionary gives “one revolution” for the noun `turn`. |
| Game requests | `roll-dice` gives a die value and moves the player. `buy-item` adds a copy to the inventory for the catalog price. |
| Sort keys | `ASC` puts smaller values first. `DESC` puts larger values first. For equal values, use the next key. |

Use the nouns “roll” and “purchase” for the game operations.
In an API description, “roll the die” and “buy an item” can identify the two application operations.
For a technical verb, give the applicable operation and category.
The noun does not give approval for a general verb.
If the operation is not clear, use the function name.
