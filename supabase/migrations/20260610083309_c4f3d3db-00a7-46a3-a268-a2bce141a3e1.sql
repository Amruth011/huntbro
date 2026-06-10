
DROP POLICY IF EXISTS "own message_templates" ON public.message_templates;
CREATE POLICY "own message_templates" ON public.message_templates
  FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "own outreach_log" ON public.outreach_log;
CREATE POLICY "own outreach_log" ON public.outreach_log
  FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "own outreach_targets" ON public.outreach_targets;
CREATE POLICY "own outreach_targets" ON public.outreach_targets
  FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
