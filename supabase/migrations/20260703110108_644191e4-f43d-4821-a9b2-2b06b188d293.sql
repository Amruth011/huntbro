
DROP POLICY IF EXISTS "own email suggestions" ON public.email_suggestions;
CREATE POLICY "own email suggestions" ON public.email_suggestions
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "own gmail connection" ON public.gmail_connections;
CREATE POLICY "own gmail connection" ON public.gmail_connections
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
