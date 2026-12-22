import { NextResponse } from "next/server";
import { captureException } from "@sentry/nextjs";
import { createClient } from "@/utils/supabase/server";
import { signPrivateBlobUrl } from "@/lib/private-blob";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function text(message: string, status: number) {
  return new NextResponse(message, { status, headers: { "Cache-Control": "no-store" } });
}

function redirectTo(url: string | URL) {
  const response = NextResponse.redirect(url, 302);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

/** GET /api/licenses/<purchase id>: the buyer's own contract PDF, through a 10-minute signed URL (#56). */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ purchaseId: string }> },
) {
  const { purchaseId } = await params;
  if (!UUID.test(purchaseId)) return text("Purchase not found", 404);

  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      const login = new URL("/login", request.url);
      login.searchParams.set("next", new URL(request.url).pathname);
      return redirectTo(login);
    }

    // RLS limits this to the signed-in user's own purchases.
    const { data: purchase, error } = await supabase
      .from("purchases")
      .select("license_path, license_url")
      .eq("id", purchaseId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (error) throw new Error(`Failed to load purchase: ${error.message}`);
    if (!purchase) return text("Purchase not found", 404);

    if (purchase.license_path) return redirectTo(await signPrivateBlobUrl(purchase.license_path));
    // Purchases made before per-purchase contracts only have a Dropbox link.
    if (purchase.license_url) return redirectTo(purchase.license_url);
    return text("Your contract is still being generated", 404);
  } catch (err) {
    captureException(err, { extra: { purchaseId } });
    return text("Could not open the contract, please try again", 500);
  }
}
