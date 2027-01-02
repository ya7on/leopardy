INSERT INTO public.items (kind, target_mode, price, drop_weight)
VALUES
  ('cursed_dice', 'any_player', 5, 20),
  ('magnet', 'other_player', NULL, 20),
  ('penalty', 'other_player', 3, 20),
  ('birthday', 'self', NULL, 10),
  ('redistribution', 'self', NULL, 1),
  ('golden_dice', 'any_player', 5, 20)
ON CONFLICT (kind) DO NOTHING;
