import { redirect } from "next/navigation";
import { requireOffice } from "@/lib/supabase/office";
import AiCenterClient from "@/components/ai/AiCenterClient";

export const dynamic = "force-dynamic";

export default async function AiCenterPage() {
  const { role } = await requireOffice();
  if (role !== "owner" && role !== "admin") redirect("/dashboard");
  return <AiCenterClient />;
}
