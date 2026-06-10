ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS expected_ctc_max numeric,
  ADD COLUMN IF NOT EXISTS offered_ctc_max numeric;