ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS jd_text text,
  ADD COLUMN IF NOT EXISTS jd_file_path text,
  ADD COLUMN IF NOT EXISTS jd_file_name text;