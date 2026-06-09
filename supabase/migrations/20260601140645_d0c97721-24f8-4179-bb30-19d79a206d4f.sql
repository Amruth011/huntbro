
-- Extend resumes table
ALTER TABLE public.resumes
  ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'resume',
  ADD COLUMN IF NOT EXISTS source_type TEXT NOT NULL DEFAULT 'name',
  ADD COLUMN IF NOT EXISTS file_path TEXT,
  ADD COLUMN IF NOT EXISTS file_name TEXT,
  ADD COLUMN IF NOT EXISTS content_text TEXT,
  ADD COLUMN IF NOT EXISTS link_url TEXT;

-- Add cover_letter_version to jobs
ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS cover_letter_version TEXT;

-- Create private storage bucket for resumes/cover letters
INSERT INTO storage.buckets (id, name, public)
VALUES ('resumes', 'resumes', false)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS: users can only access files under their own user-id folder
CREATE POLICY "Users can view their own resume files"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'resumes' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can upload their own resume files"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'resumes' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can update their own resume files"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'resumes' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can delete their own resume files"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'resumes' AND auth.uid()::text = (storage.foldername(name))[1]);
