CREATE TYPE public.item_kind AS ENUM ('cursed_dice', 'magnet', 'penalty', 'birthday', 'redistribution', 'golden_dice');
CREATE TYPE public.target_mode AS ENUM ('self', 'other_player', 'any_player');
CREATE TYPE public.effect_kind AS ENUM ('cursed_dice', 'golden_dice');

CREATE TABLE public.boards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  tiles JSONB NOT NULL CHECK (extensions.jsonb_matches_schema(
    '{
      "type": "array",
      "minItems": 1,
      "maxItems": 100,
      "items": {
        "type": "object",
        "oneOf": [
          { "const": { "kind": "bonus" } },
          { "const": { "kind": "penalty" } },
          { "const": { "kind": "gift" } },
          { "const": { "kind": "curse" } },
          {
            "properties": {
              "kind": { "const": "portal" },
              "destination": { "type": "integer", "minimum": 0 }
            },
            "required": ["kind", "destination"],
            "additionalProperties": false
          }
        ]
      }
    }',
    tiles
  )),
  curve JSONB NOT NULL CHECK (extensions.jsonb_matches_schema(
    '{
      "type": "array",
      "minItems": 2,
      "maxItems": 100,
      "items": {
        "type": "object",
        "properties": {
          "position": { "$ref": "#/$defs/vector3" },
          "in": { "$ref": "#/$defs/vector3" },
          "out": { "$ref": "#/$defs/vector3" }
        },
        "required": ["position", "in", "out"],
        "additionalProperties": false
      },
      "$defs": {
        "vector3": {
          "type": "array",
          "minItems": 3,
          "maxItems": 3,
          "items": { "type": "number" }
        }
      }
    }',
    curve
  )),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kind public.item_kind NOT NULL UNIQUE,
  target_mode public.target_mode NOT NULL,
  price INTEGER CHECK (price >= 0),
  drop_weight INTEGER CHECK (drop_weight > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.games (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  board_id UUID NOT NULL REFERENCES public.boards (id),
  created_by UUID NOT NULL REFERENCES auth.users (id),
  join_code TEXT NOT NULL UNIQUE,
  name TEXT CHECK (CHAR_LENGTH(name) BETWEEN 1 AND 64),
  state JSONB NOT NULL CHECK (extensions.jsonb_matches_schema(
    '{
      "type": "object",
      "oneOf": [
        { "const": { "type": "lobby" } },
        {
          "properties": {
            "type": { "const": "player_turn" },
            "round": { "type": "integer", "minimum": 1 },
            "playerId": { "type": "string" }
          },
          "required": ["type", "round", "playerId"],
          "additionalProperties": false
        },
        {
          "properties": {
            "type": { "const": "finished" },
            "winnerId": { "type": "string" }
          },
          "required": ["type", "winnerId"],
          "additionalProperties": false
        }
      ]
    }',
    state
  )),
  started_at TIMESTAMPTZ CHECK (started_at <= NOW()),
  finished_at TIMESTAMPTZ CHECK (finished_at <= NOW()),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (finished_at IS NULL OR started_at IS NOT NULL),
  CHECK (finished_at >= started_at)
);

CREATE TABLE public.players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id UUID NOT NULL REFERENCES public.games (id),
  user_id UUID NOT NULL REFERENCES auth.users (id),
  position INTEGER NOT NULL DEFAULT 0 CHECK (position >= 0),
  coins INTEGER NOT NULL DEFAULT 0 CHECK (coins >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (game_id, user_id)
);

CREATE TABLE public.inventory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id UUID NOT NULL REFERENCES public.players (id),
  item_id UUID NOT NULL REFERENCES public.items (id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.player_effects (
  player_id UUID NOT NULL REFERENCES public.players (id),
  kind public.effect_kind NOT NULL,
  remaining_turns INTEGER NOT NULL CHECK (remaining_turns >= 0),
  PRIMARY KEY (player_id, kind)
);

ALTER TABLE public.boards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.games ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_effects ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.boards, public.items, public.games, public.players, public.inventory, public.player_effects
  FROM PUBLIC, anon, authenticated;
