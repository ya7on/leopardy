WITH board AS (
  INSERT INTO public.boards (name)
  VALUES ('Default board')
  RETURNING id
)
INSERT INTO public.tiles (board_id, position, kind)
SELECT board.id, tile.position, tile.kind::public.tile_kind
FROM board
CROSS JOIN (VALUES
  (1, 'bonus'),
  (2, 'penalty'),
  (3, 'gift'),
  (4, 'bonus'),
  (5, 'penalty'),
  (6, 'gift'),
  (7, 'bonus'),
  (8, 'penalty'),
  (9, 'gift'),
  (10, 'bonus')
) AS tile(position, kind);
