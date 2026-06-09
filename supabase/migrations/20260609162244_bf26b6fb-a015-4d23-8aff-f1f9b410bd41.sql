DROP POLICY IF EXISTS "Users can view their own resume files" ON storage.objects;

CREATE POLICY "Users can view their own resume files"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'resumes'
  AND (
    (auth.uid())::text = (storage.foldername(name))[1]
    OR EXISTS (
      SELECT 1
      FROM public.resumes r
      WHERE r.file_path = storage.objects.name
        AND lower(r.legacy_owner_email) = lower(auth.jwt() ->> 'email')
    )
  )
);