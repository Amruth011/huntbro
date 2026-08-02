DROP POLICY IF EXISTS own_jobs_all ON public.jobs;
CREATE POLICY own_jobs_all ON public.jobs
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS own_resumes_all ON public.resumes;
CREATE POLICY own_resumes_all ON public.resumes
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS own_saved_jobs_all ON public.saved_jobs;
CREATE POLICY own_saved_jobs_all ON public.saved_jobs
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can view their own resume files" ON storage.objects;
CREATE POLICY "Users can view their own resume files" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'resumes' AND (auth.uid())::text = (storage.foldername(name))[1]);