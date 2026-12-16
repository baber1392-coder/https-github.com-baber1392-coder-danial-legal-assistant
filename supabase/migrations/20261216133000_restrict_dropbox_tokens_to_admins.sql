DROP POLICY IF EXISTS "dropbox_integrations_select_member" ON public.dropbox_integrations;
CREATE POLICY "dropbox_integrations_select_admin" ON public.dropbox_integrations
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.office_memberships m
    WHERE m.office_id = dropbox_integrations.office_id
      AND m.user_id = auth.uid() AND m.status = 'active'
      AND m.role IN ('owner','admin')
  ));