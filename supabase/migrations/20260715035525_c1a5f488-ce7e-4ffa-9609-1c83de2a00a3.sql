CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

SELECT cron.unschedule(jobname)
FROM cron.job
WHERE jobname IN ('huntbro-send-reminders', 'huntbro_reminders_every_15_minutes');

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