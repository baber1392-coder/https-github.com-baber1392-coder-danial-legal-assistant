import { requireOffice } from "@/lib/supabase/office";
import DropboxIntegration from "@/components/integrations/DropboxIntegration";

export const dynamic = "force-dynamic";

export default async function DropboxIntegrationPage() {
  await requireOffice();
  return <DropboxIntegration />;
}
