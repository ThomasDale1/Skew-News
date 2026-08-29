import "server-only";
import { createServiceRoleClient } from "@/lib/supabase/client";

export async function getActiveSources() {
  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from("sources")
    .select("*")
    .eq("active", true)
    .order("name");
  if (error) throw error;
  return data;
}
