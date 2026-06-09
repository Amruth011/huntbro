
ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS expected_ctc numeric,
  ADD COLUMN IF NOT EXISTS offered_ctc numeric,
  ADD COLUMN IF NOT EXISTS ctc_currency text DEFAULT 'USD',
  ADD COLUMN IF NOT EXISTS level text;

CREATE TABLE IF NOT EXISTS public.job_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  job_id uuid NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'note',
  title text NOT NULL,
  body text,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.job_events TO authenticated;
GRANT ALL ON public.job_events TO service_role;

ALTER TABLE public.job_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY own_job_events_all ON public.job_events
  FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS job_events_job_id_idx ON public.job_events(job_id, occurred_at DESC);
