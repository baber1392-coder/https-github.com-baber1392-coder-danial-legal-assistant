ALTER POLICY dropbox_documents_insert_admin ON public.dropbox_documents
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.office_memberships m
    WHERE m.office_id = dropbox_documents.office_id
      AND m.user_id = (SELECT auth.uid())
      AND m.status = 'active'
      AND m.role = ANY (ARRAY['owner'::text, 'admin'::text])
  )
);

ALTER POLICY dropbox_documents_select_member ON public.dropbox_documents
USING (
  EXISTS (
    SELECT 1 FROM public.office_memberships m
    WHERE m.office_id = dropbox_documents.office_id
      AND m.user_id = (SELECT auth.uid())
      AND m.status = 'active'
  )
);

ALTER POLICY dropbox_documents_update_admin ON public.dropbox_documents
USING (
  EXISTS (
    SELECT 1 FROM public.office_memberships m
    WHERE m.office_id = dropbox_documents.office_id
      AND m.user_id = (SELECT auth.uid())
      AND m.status = 'active'
      AND m.role = ANY (ARRAY['owner'::text, 'admin'::text])
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.office_memberships m
    WHERE m.office_id = dropbox_documents.office_id
      AND m.user_id = (SELECT auth.uid())
      AND m.status = 'active'
      AND m.role = ANY (ARRAY['owner'::text, 'admin'::text])
  )
);

ALTER POLICY dropbox_integrations_delete_admin ON public.dropbox_integrations
USING (
  EXISTS (
    SELECT 1 FROM public.office_memberships m
    WHERE m.office_id = dropbox_integrations.office_id
      AND m.user_id = (SELECT auth.uid())
      AND m.status = 'active'
      AND m.role = ANY (ARRAY['owner'::text, 'admin'::text])
  )
);

ALTER POLICY dropbox_integrations_insert_admin ON public.dropbox_integrations
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.office_memberships m
    WHERE m.office_id = dropbox_integrations.office_id
      AND m.user_id = (SELECT auth.uid())
      AND m.status = 'active'
      AND m.role = ANY (ARRAY['owner'::text, 'admin'::text])
  )
);

ALTER POLICY dropbox_integrations_select_admin ON public.dropbox_integrations
USING (
  EXISTS (
    SELECT 1 FROM public.office_memberships m
    WHERE m.office_id = dropbox_integrations.office_id
      AND m.user_id = (SELECT auth.uid())
      AND m.status = 'active'
      AND m.role = ANY (ARRAY['owner'::text, 'admin'::text])
  )
);

ALTER POLICY dropbox_integrations_update_admin ON public.dropbox_integrations
USING (
  EXISTS (
    SELECT 1 FROM public.office_memberships m
    WHERE m.office_id = dropbox_integrations.office_id
      AND m.user_id = (SELECT auth.uid())
      AND m.status = 'active'
      AND m.role = ANY (ARRAY['owner'::text, 'admin'::text])
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.office_memberships m
    WHERE m.office_id = dropbox_integrations.office_id
      AND m.user_id = (SELECT auth.uid())
      AND m.status = 'active'
      AND m.role = ANY (ARRAY['owner'::text, 'admin'::text])
  )
);
