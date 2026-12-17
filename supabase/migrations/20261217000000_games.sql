CREATE TABLE public.games (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  starts_at TIMESTAMPTZ NOT NULL,
  finished_at TIMESTAMPTZ,
  CHECK (finished_at >= starts_at)
);

ALTER TABLE public.games ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.games FROM PUBLIC, anon, authenticated;
