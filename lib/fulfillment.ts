import "server-only";
import type Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendPurchaseConfirmation } from "@/lib/email";
import { isTier } from "@/lib/downloads";

/** Asks contract-handler for the license PDF link, authenticating with the shared server secret. */
async function requestLicense(beatId: string, purchaseId: string): Promise<string> {
  const secret = process.env.CONTRACT_HANDLER_SECRET;
  if (!secret) throw new Error("CONTRACT_HANDLER_SECRET is not set");

  const response = await fetch(new URL("/purchase", process.env.CONTRACT_GENERATOR_URL), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Internal-Key": secret,
    },
    body: JSON.stringify({ beat_id: beatId, purchase_id: purchaseId }),
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`contract-handler /purchase failed: ${response.status}`);
  }
  const data = (await response.json()) as { pdf_url?: string };
  if (!data.pdf_url) throw new Error("contract-handler /purchase returned no pdf_url");
  return data.pdf_url;
}

/**
 * Records a paid Checkout Session and sends the confirmation email.
 * Safe to run more than once for the same session: the purchase row is keyed on
 * stripe_session_id, the license is requested only while missing, and the email
 * is sent only while email_sent_at is empty. Throws so the webhook returns 500
 * and Stripe retries.
 */
export async function fulfillCheckoutSession(session: Stripe.Checkout.Session): Promise<void> {
  if (session.payment_status !== "paid") return;

  const userId = session.client_reference_id;
  const beatId = session.metadata?.beat_id;
  if (!userId || !beatId) {
    throw new Error(`Checkout session ${session.id} is missing client_reference_id or beat_id`);
  }
  const contractType = session.metadata?.contract_type ?? "lease";
  const tier = isTier(contractType) ? contractType : "lease";
  const buyerEmail = session.customer_details?.email ?? session.customer_email ?? null;

  const supabase = createAdminClient();

  const { data: purchase, error: upsertError } = await supabase
    .from("purchases")
    .upsert(
      {
        stripe_session_id: session.id,
        user_id: userId,
        beat_id: Number(beatId),
        tier,
        buyer_email: buyerEmail,
      },
      { onConflict: "stripe_session_id", ignoreDuplicates: false },
    )
    .select("id, beat_id, license_url, email_sent_at, buyer_email, beats(name)")
    .single();
  if (upsertError || !purchase) {
    throw new Error(`Failed to save purchase for ${session.id}: ${upsertError?.message}`);
  }

  let licenseUrl: string | null = purchase.license_url;
  if (!licenseUrl) {
    licenseUrl = await requestLicense(beatId, purchase.id);
    const { error } = await supabase
      .from("purchases")
      .update({ license_url: licenseUrl })
      .eq("id", purchase.id);
    if (error) throw new Error(`Failed to save license url: ${error.message}`);
  }

  if (purchase.email_sent_at) return;
  if (!purchase.buyer_email) {
    throw new Error(`Checkout session ${session.id} has no buyer email`);
  }

  const beat = Array.isArray(purchase.beats) ? purchase.beats[0] : purchase.beats;
  await sendPurchaseConfirmation({
    to: purchase.buyer_email,
    purchaseId: purchase.id,
    beatName: beat?.name ?? "your beat",
    licenseUrl,
  });

  const { error: sentError } = await supabase
    .from("purchases")
    .update({ email_sent_at: new Date().toISOString() })
    .eq("id", purchase.id);
  if (sentError) throw new Error(`Failed to mark email sent: ${sentError.message}`);
}
