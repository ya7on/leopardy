CREATE TABLE public.game_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id UUID NOT NULL REFERENCES public.games (id),
  player_id UUID NOT NULL REFERENCES public.players (id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.game_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.game_events FROM PUBLIC, anon, authenticated;

ALTER TABLE public.player_movements ADD COLUMN event_id UUID;

UPDATE public.player_movements SET event_id = gen_random_uuid();

INSERT INTO public.game_events (id, game_id, player_id, created_at)
SELECT m.event_id, p.game_id, m.player_id, m.created_at
FROM public.player_movements AS m
JOIN public.players AS p ON p.id = m.player_id;

ALTER TABLE public.player_movements
  ALTER COLUMN event_id SET NOT NULL,
  ADD FOREIGN KEY (event_id) REFERENCES public.game_events (id);
