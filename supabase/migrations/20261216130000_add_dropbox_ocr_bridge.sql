CREATE TABLE IF NOT EXISTS public.dropbox_integrations (
  office_id uuid PRIMARY KEY REFERENCES public.offices(id) ON DELETE CASCADE,
  connected_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  account_id text,
  account_name text,
  refresh_token_encrypted text NOT NULL,
  granted_scopes text[] NOT NULL DEFAULT '{}',
  root_path text NOT NULL DEFAULT '/بایگانی خصوصی دانیال/دانیال',
  sync_cursor text,
  connected_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.dropbox_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  office_id uuid NOT NULL REFERENCES public.offices(id) ON DELETE CASCADE,
  dropbox_file_id text NOT NULL,
  dropbox_path text NOT NULL,
  filename text NOT NULL,
  mime_type text,
  file_size bigint,
  rev text,
  content_hash text,
  modified_at timestamptz,
  extraction_status text NOT NULL DEFAULT 'pending',
  raw_extracted_text text,
  normalized_extracted_text text,
  ocr_confidence numeric(5,2),
  extraction_engine text,
  page_count integer,
  synced_at timestamptz,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (office_id, dropbox_file_id)
);

CREATE INDEX IF NOT EXISTS idx_dropbox_documents_office_status
  ON public.dropbox_documents (office_id, extraction_status);
CREATE INDEX IF NOT EXISTS idx_dropbox_documents_office_path
  ON public.dropbox_documents (office_id, dropbox_path);

ALTER TABLE public.dropbox_integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dropbox_documents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "dropbox_integrations_select_member" ON public.dropbox_integrations;
CREATE POLICY "dropbox_integrations_select_member" ON public.dropbox_integrations
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.office_memberships m
    WHERE m.office_id = dropbox_integrations.office_id
      AND m.user_id = auth.uid() AND m.status = 'active'
  ));

DROP POLICY IF EXISTS "dropbox_integrations_insert_admin" ON public.dropbox_integrations;
CREATE POLICY "dropbox_integrations_insert_admin" ON public.dropbox_integrations
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.office_memberships m
    WHERE m.office_id = dropbox_integrations.office_id
      AND m.user_id = auth.uid() AND m.status = 'active'
      AND m.role IN ('owner','admin')
  ));

DROP POLICY IF EXISTS "dropbox_integrations_update_admin" ON public.dropbox_integrations;
CREATE POLICY "dropbox_integrations_update_admin" ON public.dropbox_integrations
  FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.office_memberships m
    WHERE m.office_id = dropbox_integrations.office_id
      AND m.user_id = auth.uid() AND m.status = 'active'
      AND m.role IN ('owner','admin')
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.office_memberships m
    WHERE m.office_id = dropbox_integrations.office_id
      AND m.user_id = auth.uid() AND m.status = 'active'
      AND m.role IN ('owner','admin')
  ));

DROP POLICY IF EXISTS "dropbox_integrations_delete_admin" ON public.dropbox_integrations;
CREATE POLICY "dropbox_integrations_delete_admin" ON public.dropbox_integrations
  FOR DELETE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.office_memberships m
    WHERE m.office_id = dropbox_integrations.office_id
      AND m.user_id = auth.uid() AND m.status = 'active'
      AND m.role IN ('owner','admin')
  ));

DROP POLICY IF EXISTS "dropbox_documents_select_member" ON public.dropbox_documents;
CREATE POLICY "dropbox_documents_select_member" ON public.dropbox_documents
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.office_memberships m
    WHERE m.office_id = dropbox_documents.office_id
      AND m.user_id = auth.uid() AND m.status = 'active'
  ));

DROP POLICY IF EXISTS "dropbox_documents_insert_admin" ON public.dropbox_documents;
CREATE POLICY "dropbox_documents_insert_admin" ON public.dropbox_documents
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.office_memberships m
    WHERE m.office_id = dropbox_documents.office_id
      AND m.user_id = auth.uid() AND m.status = 'active'
      AND m.role IN ('owner','admin')
  ));

DROP POLICY IF EXISTS "dropbox_documents_update_admin" ON public.dropbox_documents;
CREATE POLICY "dropbox_documents_update_admin" ON public.dropbox_documents
  FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.office_memberships m
    WHERE m.office_id = dropbox_documents.office_id
      AND m.user_id = auth.uid() AND m.status = 'active'
      AND m.role IN ('owner','admin')
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.office_memberships m
    WHERE m.office_id = dropbox_documents.office_id
      AND m.user_id = auth.uid() AND m.status = 'active'
      AND m.role IN ('owner','admin')
  ));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.dropbox_integrations TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.dropbox_documents TO authenticated;