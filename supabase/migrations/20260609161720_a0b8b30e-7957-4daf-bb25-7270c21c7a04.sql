ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS resume_id uuid,
  ADD COLUMN IF NOT EXISTS cover_letter_id uuid;

UPDATE public.jobs j
SET resume_id = (
  SELECT r.id
  FROM public.resumes r
  WHERE r.kind = 'resume'
    AND r.file_path IS NOT NULL
    AND (r.user_id = j.user_id OR (j.legacy_owner_email IS NOT NULL AND lower(r.legacy_owner_email) = lower(j.legacy_owner_email)))
    AND r.name = j.resume_version
  ORDER BY r.created_at DESC
  LIMIT 1
)
WHERE j.resume_id IS NULL
  AND j.resume_version IS NOT NULL
  AND btrim(j.resume_version) <> ''
  AND EXISTS (
    SELECT 1
    FROM public.resumes r
    WHERE r.kind = 'resume'
      AND r.file_path IS NOT NULL
      AND (r.user_id = j.user_id OR (j.legacy_owner_email IS NOT NULL AND lower(r.legacy_owner_email) = lower(j.legacy_owner_email)))
      AND r.name = j.resume_version
  );

UPDATE public.jobs j
SET cover_letter_id = (
  SELECT r.id
  FROM public.resumes r
  WHERE r.kind = 'cover_letter'
    AND r.file_path IS NOT NULL
    AND (r.user_id = j.user_id OR (j.legacy_owner_email IS NOT NULL AND lower(r.legacy_owner_email) = lower(j.legacy_owner_email)))
    AND r.name = j.cover_letter_version
  ORDER BY r.created_at DESC
  LIMIT 1
)
WHERE j.cover_letter_id IS NULL
  AND j.cover_letter_version IS NOT NULL
  AND btrim(j.cover_letter_version) <> ''
  AND EXISTS (
    SELECT 1
    FROM public.resumes r
    WHERE r.kind = 'cover_letter'
      AND r.file_path IS NOT NULL
      AND (r.user_id = j.user_id OR (j.legacy_owner_email IS NOT NULL AND lower(r.legacy_owner_email) = lower(j.legacy_owner_email)))
      AND r.name = j.cover_letter_version
  );

UPDATE public.jobs j
SET
  resume_id = nearest.id,
  resume_version = COALESCE(NULLIF(btrim(j.resume_version), ''), nearest.name)
FROM (
  SELECT DISTINCT ON (j2.id) j2.id AS job_id, r.id, r.name
  FROM public.jobs j2
  JOIN public.resumes r
    ON r.user_id = j2.user_id
   AND r.kind = 'resume'
   AND r.file_path IS NOT NULL
   AND r.created_at <= j2.created_at
   AND r.created_at >= j2.created_at - interval '45 minutes'
  WHERE j2.resume_id IS NULL
  ORDER BY j2.id, abs(extract(epoch from (j2.created_at - r.created_at))) ASC, r.created_at DESC
) nearest
WHERE j.id = nearest.job_id
  AND j.resume_id IS NULL;

UPDATE public.jobs j
SET
  cover_letter_id = nearest.id,
  cover_letter_version = COALESCE(NULLIF(btrim(j.cover_letter_version), ''), nearest.name)
FROM (
  SELECT DISTINCT ON (j2.id) j2.id AS job_id, r.id, r.name
  FROM public.jobs j2
  JOIN public.resumes r
    ON r.user_id = j2.user_id
   AND r.kind = 'cover_letter'
   AND r.file_path IS NOT NULL
   AND r.created_at <= j2.created_at
   AND r.created_at >= j2.created_at - interval '45 minutes'
  WHERE j2.cover_letter_id IS NULL
  ORDER BY j2.id, abs(extract(epoch from (j2.created_at - r.created_at))) ASC, r.created_at DESC
) nearest
WHERE j.id = nearest.job_id
  AND j.cover_letter_id IS NULL;