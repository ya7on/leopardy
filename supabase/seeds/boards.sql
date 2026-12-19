WITH board AS (
  INSERT INTO public.boards (name)
  VALUES ('Default board')
  RETURNING id
), tile_kinds AS (
  SELECT enum_range(NULL::public.tile_kind) AS kinds
)
INSERT INTO public.tiles (board_id, position, kind)
SELECT
  board.id,
  position,
  kinds[1 + (position - 1) % CARDINALITY(kinds)]
FROM board
CROSS JOIN tile_kinds
CROSS JOIN generate_series(1, 30) AS positions(position);
