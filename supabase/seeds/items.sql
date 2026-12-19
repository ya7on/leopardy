INSERT INTO public.items (kind, price, drop_weight)
VALUES
  ('banana', 5, 2),
  ('magnet', NULL, 2)
ON CONFLICT (kind) DO NOTHING;
