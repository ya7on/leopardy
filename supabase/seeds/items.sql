INSERT INTO public.items (kind, target_mode, price, drop_weight)
VALUES
  ('cursed_dice', 'any_player', 5, 2),
  ('magnet', 'other_player', NULL, 2),
  ('penalty', 'other_player', 3, 2),
  ('birthday', 'self', NULL, 1)
ON CONFLICT (kind) DO NOTHING;
