ALTER TABLE public.saved_jobs
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'Saved';

UPDATE public.saved_jobs
SET status = 'Saved'
WHERE status IS NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'saved_jobs_status_check'
  ) THEN
    ALTER TABLE public.saved_jobs
      ADD CONSTRAINT saved_jobs_status_check CHECK (status IN ('Saved', 'Expired', 'Applied'));
  END IF;
END $$;