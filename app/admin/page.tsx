import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import BeatGallery from "@/app/components/beat-gallery/beat-gallery";

export default async function AdminPage() {
  const supabase = await createClient();

  const { data, error } = await supabase.auth.getUser();
  if (error || !data?.user) {
    redirect("/login");
  }

  return <BeatGallery />;
}
