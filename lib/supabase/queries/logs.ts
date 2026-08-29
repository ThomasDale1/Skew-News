import "server-only";
import { createServiceRoleClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/types";

export async function insertLog(
  entry: Database["public"]["Tables"]["logs"]["Insert"],
): Promise<void> {
  const supabase = createServiceRoleClient();
  const { error } = await supabase.from("logs").insert(entry);
  if (error) throw error;
}

export async function getRecentLogs(limit = 50) {
  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from("logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data;
}
