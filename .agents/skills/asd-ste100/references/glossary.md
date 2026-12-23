# Leopardy terms

Use these names for the specified concepts. Keep the same names in code, API messages and the UI.

## Game and account

| Term | Meaning in Leopardy |
| --- | --- |
| User | Person with a Supabase Auth account. The Auth user ID identifies the account. |
| Caller | User that sends a request with a verified session. |
| Player | User in one game. A player ID identifies the user in that game only. |
| Role | Set of permissions for a user. The role `player` does not give membership in a game. |
| Permission | Access to an operation. The permission for game requests is `game.play`. |
| Active game | Game at or after its start time with no finish time. |
| Turn | Time when the current player can roll the die. A purchase does not use a turn. |
| Roll | One operation that gives a die value and the position after the move. |
| Board | Path for the players in a game. Different games can use the same board. |
| Position | Step number on the path. Position 0 is the start. |
| Tile | Board element at a specified position. A gap has no tile. |
| Finish | Position immediately after the last tile. |
| Pawn | Model that shows a player on the board. |
| Item | Kind of object in the shared catalog. |
| Copy | One item in the inventory of a player. Each copy has a different ID. |
| Gift | Copy that a player can get on a gift tile. |

## Software

Use the terms in the [API](../../../../docs/game/api.md) and the
[client architecture](../../../../docs/godot/architecture.md) for software components.

- A session identifies the user. An access token authorizes requests. A refresh token lets the client get a new session.
- A handler receives a request. A repository sends SQL to the database. A transaction groups operations on one connection.
- A broadcast sends an event to a topic. A subscription lets a client receive events for that topic.
- A scene contains nodes. A node emits a signal. An autoload is available across scenes.

Use technical verbs for their computer operations only (rule 1.12, category 2).
For example, users sign in, scripts load a scene, functions return data and clients subscribe to topics.
A server can reject a request. A database can lock a row.

Some terms in the game have a different function in general English.
For example, `turn` is a game term here. In the general dictionary, the noun refers to a revolution.
In game rules, use “roll” for the die and “buy” for an item.
