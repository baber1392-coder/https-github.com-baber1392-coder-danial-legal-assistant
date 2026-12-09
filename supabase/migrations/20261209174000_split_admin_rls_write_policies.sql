-- Split broad ALL policies into write-only policies.
-- Existing SELECT policies remain in force; restrictive case-scope policies continue to AND with permissive policies.
DROP POLICY IF EXISTS case_assistant_access_admin_manage ON public.case_assistant_access;
CREATE POLICY case_assistant_access_admin_insert
  ON public.case_assistant_access FOR INSERT TO authenticated
  WITH CHECK (private.has_office_role(office_id, ARRAY['owner','admin']::text[]));
CREATE POLICY case_assistant_access_admin_update
  ON public.case_assistant_access FOR UPDATE TO authenticated
  USING (private.has_office_role(office_id, ARRAY['owner','admin']::text[]))
  WITH CHECK (private.has_office_role(office_id, ARRAY['owner','admin']::text[]));
CREATE POLICY case_assistant_access_admin_delete
  ON public.case_assistant_access FOR DELETE TO authenticated
  USING (private.has_office_role(office_id, ARRAY['owner','admin']::text[]));

DROP POLICY IF EXISTS case_document_chunks_staff_manage ON public.case_document_chunks;
CREATE POLICY case_document_chunks_staff_insert
  ON public.case_document_chunks FOR INSERT TO authenticated
  WITH CHECK (private.has_office_role(office_id, ARRAY['owner','admin','lawyer','staff']::text[]));
CREATE POLICY case_document_chunks_staff_update
  ON public.case_document_chunks FOR UPDATE TO authenticated
  USING (private.has_office_role(office_id, ARRAY['owner','admin','lawyer','staff']::text[]))
  WITH CHECK (private.has_office_role(office_id, ARRAY['owner','admin','lawyer','staff']::text[]));
CREATE POLICY case_document_chunks_staff_delete
  ON public.case_document_chunks FOR DELETE TO authenticated
  USING (private.has_office_role(office_id, ARRAY['owner','admin','lawyer','staff']::text[]));

DROP POLICY IF EXISTS hearing_sms_outbox_staff_manage ON public.hearing_sms_outbox;
CREATE POLICY hearing_sms_outbox_staff_insert
  ON public.hearing_sms_outbox FOR INSERT TO authenticated
  WITH CHECK (private.has_office_role(office_id, ARRAY['owner','admin','lawyer','staff']::text[]));
CREATE POLICY hearing_sms_outbox_staff_update
  ON public.hearing_sms_outbox FOR UPDATE TO authenticated
  USING (private.has_office_role(office_id, ARRAY['owner','admin','lawyer','staff']::text[]))
  WITH CHECK (private.has_office_role(office_id, ARRAY['owner','admin','lawyer','staff']::text[]));
CREATE POLICY hearing_sms_outbox_staff_delete
  ON public.hearing_sms_outbox FOR DELETE TO authenticated
  USING (private.has_office_role(office_id, ARRAY['owner','admin','lawyer','staff']::text[]));

DROP POLICY IF EXISTS project_archive_conversations_admin_manage ON public.project_archive_conversations;
CREATE POLICY project_archive_conversations_admin_insert
  ON public.project_archive_conversations FOR INSERT TO authenticated
  WITH CHECK (private.has_office_role(office_id, ARRAY['owner','admin']::text[]));
CREATE POLICY project_archive_conversations_admin_update
  ON public.project_archive_conversations FOR UPDATE TO authenticated
  USING (private.has_office_role(office_id, ARRAY['owner','admin']::text[]))
  WITH CHECK (private.has_office_role(office_id, ARRAY['owner','admin']::text[]));
CREATE POLICY project_archive_conversations_admin_delete
  ON public.project_archive_conversations FOR DELETE TO authenticated
  USING (private.has_office_role(office_id, ARRAY['owner','admin']::text[]));

DROP POLICY IF EXISTS project_archive_imports_admin_manage ON public.project_archive_imports;
CREATE POLICY project_archive_imports_admin_insert
  ON public.project_archive_imports FOR INSERT TO authenticated
  WITH CHECK (private.has_office_role(office_id, ARRAY['owner','admin']::text[]));
CREATE POLICY project_archive_imports_admin_update
  ON public.project_archive_imports FOR UPDATE TO authenticated
  USING (private.has_office_role(office_id, ARRAY['owner','admin']::text[]))
  WITH CHECK (private.has_office_role(office_id, ARRAY['owner','admin']::text[]));
CREATE POLICY project_archive_imports_admin_delete
  ON public.project_archive_imports FOR DELETE TO authenticated
  USING (private.has_office_role(office_id, ARRAY['owner','admin']::text[]));
