
-- gmail_connections: per-user OAuth tokens
CREATE TABLE public.gmail_connections (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  access_token text NOT NULL,
  refresh_token text NOT NULL,
  expires_at timestamptz NOT NULL,
  scope text,
  last_sync_at timestamptz,
  last_history_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.gmail_connections TO authenticated;
GRANT ALL ON public.gmail_connections TO service_role;
ALTER TABLE public.gmail_connections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own gmail connection" ON public.gmail_connections
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER trg_gmail_connections_touch BEFORE UPDATE ON public.gmail_connections
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- email_suggestions: parsed emails matched to jobs, awaiting user accept/dismiss
CREATE TABLE public.email_suggestions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  job_id uuid REFERENCES public.jobs(id) ON DELETE CASCADE,
  gmail_msg_id text NOT NULL,
  thread_id text,
  sender text NOT NULL,
  sender_domain text,
  subject text,
  snippet text,
  received_at timestamptz NOT NULL,
  detected_kind text NOT NULL,
  suggested_status text,
  suggested_event jsonb,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, gmail_msg_id)
);
CREATE INDEX idx_email_suggestions_user_status ON public.email_suggestions (user_id, status, received_at DESC);
CREATE INDEX idx_email_suggestions_job ON public.email_suggestions (job_id) WHERE job_id IS NOT NULL;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.email_suggestions TO authenticated;
GRANT ALL ON public.email_suggestions TO service_role;
ALTER TABLE public.email_suggestions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own email suggestions" ON public.email_suggestions
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER trg_email_suggestions_touch BEFORE UPDATE ON public.email_suggestions
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
