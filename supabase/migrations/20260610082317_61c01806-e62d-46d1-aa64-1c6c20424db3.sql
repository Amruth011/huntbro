
-- outreach_targets
CREATE TABLE public.outreach_targets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  company text NOT NULL,
  contact_name text,
  contact_title text,
  contact_role text,
  email text,
  linkedin_url text,
  website text,
  priority text NOT NULL DEFAULT 'Medium',
  status text NOT NULL DEFAULT 'To Contact',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.outreach_targets TO authenticated;
GRANT ALL ON public.outreach_targets TO service_role;
ALTER TABLE public.outreach_targets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own outreach_targets" ON public.outreach_targets FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER trg_outreach_targets_updated BEFORE UPDATE ON public.outreach_targets FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- outreach_log (cold messages)
CREATE TABLE public.outreach_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  target_id uuid REFERENCES public.outreach_targets(id) ON DELETE SET NULL,
  company text NOT NULL,
  recipient_name text,
  recipient_title text,
  channel text NOT NULL DEFAULT 'Email',
  subject text,
  message text,
  purpose text,
  status text NOT NULL DEFAULT 'Sent',
  sent_at date NOT NULL DEFAULT (now()::date),
  reply_at date,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.outreach_log TO authenticated;
GRANT ALL ON public.outreach_log TO service_role;
ALTER TABLE public.outreach_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own outreach_log" ON public.outreach_log FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER trg_outreach_log_updated BEFORE UPDATE ON public.outreach_log FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- message_templates
CREATE TABLE public.message_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  channel text NOT NULL DEFAULT 'Email',
  purpose text,
  subject text,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.message_templates TO authenticated;
GRANT ALL ON public.message_templates TO service_role;
ALTER TABLE public.message_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own message_templates" ON public.message_templates FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER trg_message_templates_updated BEFORE UPDATE ON public.message_templates FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
