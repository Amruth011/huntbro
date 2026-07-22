
-- Agent activity log (foundation for the agentic layer next phase + observability)
CREATE TABLE public.agent_runs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  agent TEXT NOT NULL,
  action TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ok',
  input JSONB,
  output JSONB,
  error TEXT,
  duration_ms INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.agent_runs TO authenticated;
GRANT ALL ON public.agent_runs TO service_role;
ALTER TABLE public.agent_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own agent runs" ON public.agent_runs
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE INDEX idx_agent_runs_user_created ON public.agent_runs(user_id, created_at DESC);

-- Per-user daily AI/scrape usage counters (rate limiting)
CREATE TABLE public.ai_usage_daily (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  day DATE NOT NULL DEFAULT (now() AT TIME ZONE 'utc')::date,
  kind TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day, kind)
);
GRANT SELECT ON public.ai_usage_daily TO authenticated;
GRANT ALL ON public.ai_usage_daily TO service_role;
ALTER TABLE public.ai_usage_daily ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own usage" ON public.ai_usage_daily
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Atomic increment + cap check (SECURITY DEFINER so server calls bypass RLS write path)
CREATE OR REPLACE FUNCTION public.bump_ai_usage(_user_id UUID, _kind TEXT, _limit INTEGER)
RETURNS TABLE(allowed BOOLEAN, current_count INTEGER, daily_limit INTEGER)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_count INTEGER;
BEGIN
  INSERT INTO public.ai_usage_daily(user_id, day, kind, count)
    VALUES (_user_id, (now() AT TIME ZONE 'utc')::date, _kind, 1)
  ON CONFLICT (user_id, day, kind) DO UPDATE
    SET count = ai_usage_daily.count + 1
  RETURNING count INTO new_count;

  IF new_count > _limit THEN
    -- Roll back the increment so a blocked call doesn't consume quota
    UPDATE public.ai_usage_daily
      SET count = count - 1
      WHERE user_id = _user_id
        AND day = (now() AT TIME ZONE 'utc')::date
        AND kind = _kind;
    RETURN QUERY SELECT FALSE, new_count - 1, _limit;
  ELSE
    RETURN QUERY SELECT TRUE, new_count, _limit;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.bump_ai_usage(UUID, TEXT, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.bump_ai_usage(UUID, TEXT, INTEGER) TO authenticated, service_role;
