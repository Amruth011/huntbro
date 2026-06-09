ALTER TABLE public.jobs ADD COLUMN IF NOT EXISTS legacy_owner_email text;
ALTER TABLE public.resumes ADD COLUMN IF NOT EXISTS legacy_owner_email text;
ALTER TABLE public.saved_jobs ADD COLUMN IF NOT EXISTS legacy_owner_email text;

DROP POLICY IF EXISTS own_jobs_all ON public.jobs;
CREATE POLICY own_jobs_all ON public.jobs
FOR ALL TO authenticated
USING (
  auth.uid() = user_id
  OR lower(auth.jwt() ->> 'email') = lower(legacy_owner_email)
)
WITH CHECK (
  auth.uid() = user_id
  OR lower(auth.jwt() ->> 'email') = lower(legacy_owner_email)
);

DROP POLICY IF EXISTS own_resumes_all ON public.resumes;
CREATE POLICY own_resumes_all ON public.resumes
FOR ALL TO authenticated
USING (
  auth.uid() = user_id
  OR lower(auth.jwt() ->> 'email') = lower(legacy_owner_email)
)
WITH CHECK (
  auth.uid() = user_id
  OR lower(auth.jwt() ->> 'email') = lower(legacy_owner_email)
);

DROP POLICY IF EXISTS own_saved_jobs_all ON public.saved_jobs;
CREATE POLICY own_saved_jobs_all ON public.saved_jobs
FOR ALL TO authenticated
USING (
  auth.uid() = user_id
  OR lower(auth.jwt() ->> 'email') = lower(legacy_owner_email)
)
WITH CHECK (
  auth.uid() = user_id
  OR lower(auth.jwt() ->> 'email') = lower(legacy_owner_email)
);