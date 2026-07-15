SELECT cron.unschedule(jobname)
FROM cron.job
WHERE jobname = 'huntbro-send-reminders';

CREATE SCHEMA IF NOT EXISTS extensions;

DROP EXTENSION IF EXISTS pg_net;
CREATE EXTENSION pg_net WITH SCHEMA extensions;

SELECT cron.schedule(
  'huntbro-send-reminders',
  '*/15 * * * *',
  $$
  SELECT net.http_post(
    url := 'https://huntbro.lovable.app/api/public/hooks/send-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'apikey', current_setting('app.settings.supabase_anon_key', true)
    ),
    body := jsonb_build_object('source', 'pg_cron')
  );
  $$
);