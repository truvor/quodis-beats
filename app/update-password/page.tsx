import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import UpdatePasswordForm from "./update-password-form";

export const metadata: Metadata = {
  title: "Choose a new password | Quodis Beats",
  robots: { index: false, follow: false },
};

export default async function UpdatePasswordPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  // No session means the reset link expired, was already used, or was never opened.
  if (error || !data?.user) {
    redirect("/forgot-password?error=expired");
  }

  return <UpdatePasswordForm />;
}
