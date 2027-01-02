INSERT INTO public.items (kind, target_mode, price, drop_weight)
VALUES
  ('cursed_dice', 'any_player', 5, 1998),
  ('magnet', 'other_player', NULL, 1998),
  ('penalty', 'other_player', 3, 1998),
  ('birthday', 'self', NULL, 999),
  ('redistribution', 'self', NULL, 7)
ON CONFLICT (kind) DO NOTHING;
