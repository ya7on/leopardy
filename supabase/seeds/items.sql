INSERT INTO public.items (kind, target_mode, price, drop_weight)
VALUES
  ('banana', 'other_player', 5, 2),
  ('magnet', 'other_player', NULL, 2)
ON CONFLICT (kind) DO NOTHING;
