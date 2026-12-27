INSERT INTO public.boards (name, tiles, curve)
SELECT
  'Default board',
  '[
    { "kind": "bonus" },
    { "kind": "penalty" },
    { "kind": "gift" },
    { "kind": "bonus" },
    { "kind": "penalty" },
    { "kind": "gift" },
    { "kind": "bonus" },
    { "kind": "penalty" },
    { "kind": "gift" },
    { "kind": "bonus" }
  ]',
  '[
    { "position": [-7.4, 0, 5.78], "in": [0, 0, 0], "out": [1.6, 0, -0.1] },
    { "position": [-3, 0, 5.4], "in": [-1.8, 0, 0], "out": [2, 0, 0] },
    { "position": [2.7, 0, 5.65], "in": [-2, 0, 0], "out": [3.6, 0, 0] },
    { "position": [8.9, 0, 2.5], "in": [0, 0, 2.15], "out": [0, 0, -1.85] },
    { "position": [5, 0, -0.7], "in": [2, 0, 0], "out": [-2.45, 0, 0] },
    { "position": [-2, 0, 0.45], "in": [2.65, 0, 0], "out": [-3.6, 0, 0] },
    { "position": [-9, 0, -2.65], "in": [0, 0, 2.1], "out": [0, 0, -1.65] },
    { "position": [-5, 0, -5.1], "in": [-2, 0, 0], "out": [2, 0, 0] },
    { "position": [1, 0, -5], "in": [-2, 0, 0], "out": [2.45, 0, 0] },
    { "position": [8, 0, -6.4], "in": [-2.25, 0, 0], "out": [0, 0, 0] }
  ]'
WHERE NOT EXISTS (
  SELECT 1 FROM public.boards WHERE name = 'Default board'
);
