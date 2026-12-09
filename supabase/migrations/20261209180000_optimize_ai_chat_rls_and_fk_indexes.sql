-- Preserve existing authorization semantics while allowing Postgres to evaluate stable auth helpers once per statement.
ALTER POLICY ai_chat_conversations_delete_own ON public.ai_chat_conversations
  USING (
    created_by = (SELECT auth.uid())
    AND (SELECT private.has_office_role(ai_chat_conversations.office_id, ARRAY['owner','admin','lawyer','staff']::text[]))
  );

ALTER POLICY ai_chat_conversations_insert_own ON public.ai_chat_conversations
  WITH CHECK (
    created_by = (SELECT auth.uid())
    AND (SELECT private.has_office_role(ai_chat_conversations.office_id, ARRAY['owner','admin','lawyer','staff']::text[]))
  );

ALTER POLICY ai_chat_conversations_select_own ON public.ai_chat_conversations
  USING (
    created_by = (SELECT auth.uid())
    AND (SELECT private.is_office_member(ai_chat_conversations.office_id))
  );

ALTER POLICY ai_chat_conversations_update_own ON public.ai_chat_conversations
  USING (
    created_by = (SELECT auth.uid())
    AND (SELECT private.has_office_role(ai_chat_conversations.office_id, ARRAY['owner','admin','lawyer','staff']::text[]))
  )
  WITH CHECK (
    created_by = (SELECT auth.uid())
    AND (SELECT private.has_office_role(ai_chat_conversations.office_id, ARRAY['owner','admin','lawyer','staff']::text[]))
  );

ALTER POLICY ai_chat_messages_delete_own ON public.ai_chat_messages
  USING (
    created_by = (SELECT auth.uid())
    AND (SELECT private.has_office_role(ai_chat_messages.office_id, ARRAY['owner','admin','lawyer','staff']::text[]))
  );

ALTER POLICY ai_chat_messages_insert_own ON public.ai_chat_messages
  WITH CHECK (
    created_by = (SELECT auth.uid())
    AND (SELECT private.has_office_role(ai_chat_messages.office_id, ARRAY['owner','admin','lawyer','staff']::text[]))
    AND EXISTS (
      SELECT 1
      FROM public.ai_chat_conversations c
      WHERE c.id = ai_chat_messages.conversation_id
        AND c.office_id = ai_chat_messages.office_id
        AND c.created_by = (SELECT auth.uid())
    )
  );

ALTER POLICY ai_chat_messages_select_own ON public.ai_chat_messages
  USING (
    created_by = (SELECT auth.uid())
    AND (SELECT private.is_office_member(ai_chat_messages.office_id))
  );

CREATE INDEX IF NOT EXISTS project_archive_conversations_import_id_idx
  ON public.project_archive_conversations(import_id);

CREATE INDEX IF NOT EXISTS slack_integrations_installed_by_idx
  ON public.slack_integrations(installed_by);
