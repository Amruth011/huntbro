SELECT cron.unschedule(jobname)
FROM cron.job
WHERE jobname = 'huntbro-send-reminders';

SELECT cron.schedule(
  'huntbro-send-reminders',
  '*/15 * * * *',
  $$
  SELECT net.http_post(
    url := 'https://huntbro.lovable.app/api/public/hooks/send-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'apikey', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJIc3MiLCJyZWYiOiJheWxpbHlpc3ZxamJuaWdxb3R2eSIsInJvbGUiOiJhbm9uIiwiaWF0IjoxNzgwOTg4OTM1LCJleHAiOjIwOTY1NjQ5MzV9.-dBGdtusrXKgARw3Q4LHGCVk1ejn4VQLmze96o9-Aww'
    ),
    body := jsonb_build_object('source', 'pg_cron')
  );
  $$
);