ALTER TABLE public.outreach_targets ADD COLUMN IF NOT EXISTS contacted_at date;

UPDATE public.outreach_targets t
SET contacted_at = sub.last_sent
FROM (
  SELECT target_id, MAX(sent_at) AS last_sent
  FROM public.outreach_log
  WHERE target_id IS NOT NULL
  GROUP BY target_id
) sub
WHERE t.id = sub.target_id AND t.contacted_at IS NULL;