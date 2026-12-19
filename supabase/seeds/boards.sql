INSERT INTO public.boards (id, name)
VALUES ('5ff1544d-d09f-4045-9691-1bc78f557fc9', 'Default board')
ON CONFLICT (id) DO NOTHING;

WITH tile_kinds AS (
  SELECT enum_range(NULL::public.tile_kind) AS kinds
)
INSERT INTO public.tiles (board_id, position, kind)
SELECT
  '5ff1544d-d09f-4045-9691-1bc78f557fc9',
  position,
  kinds[1 + (position - 1) % CARDINALITY(kinds)]
FROM tile_kinds CROSS JOIN generate_series(1, 30) AS positions(position)
ON CONFLICT (board_id, position) DO NOTHING;
