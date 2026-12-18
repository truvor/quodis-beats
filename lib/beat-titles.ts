import "server-only";
import { createClient } from "@/utils/supabase/server";

/** A beat's title by id, or null if the id is malformed or no such beat exists. */
export async function getBeatTitle(id: string | undefined): Promise<string | null> {
  if (!id || !/^\d{1,18}$/.test(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("beats").select("name").eq("id", id).maybeSingle();
  if (error) throw new Error(`Could not load beat ${id}: ${error.message}`);
  return (data?.name as string | undefined) ?? null;
}
