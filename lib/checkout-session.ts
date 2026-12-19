import "server-only";
import type { User } from "@supabase/supabase-js";
import { stripe } from "@/lib/stripe";
import { createClient } from "@/utils/supabase/server";
import { getRequestOrigin } from "@/lib/request-origin";

export type CheckoutBeat = { id: number | string; name: string; description: string | null; price?: number | null };

/** The signed-in buyer and the beat, or a message to show instead. */
export async function loadBuyerAndBeat(
  beatId: string,
): Promise<{ user: User; beat: CheckoutBeat; error?: never } | { error: string; user?: never; beat?: never }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Please log in to purchase." };

  const { data: beat, error } = await supabase
    .from("beats")
    .select("id, name, description, price")
    .eq("id", beatId)
    .maybeSingle();
  if (error) throw new Error(`Failed to fetch beat "${beatId}": ${error.message}`);
  if (!beat) return { error: "This beat is no longer available." };
  return { user, beat: beat as CheckoutBeat };
}

/**
 * Creates an embedded Checkout Session for one item and returns its client secret.
 * The webhook uses client_reference_id and the metadata to record the purchase and email the buyer.
 */
export async function createEmbeddedCheckout(params: {
  user: User;
  metadata: Record<string, string>;
  item: { currency: string; unitAmount: number; name: string; description?: string | null };
}): Promise<string> {
  const { user, metadata, item } = params;
  const origin = await getRequestOrigin();
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    ui_mode: "embedded",
    return_url: `${origin}/admin/purchase/result?session_id={CHECKOUT_SESSION_ID}`,
    client_reference_id: user.id,
    ...(user.email ? { customer_email: user.email } : {}),
    metadata,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: item.currency,
          unit_amount: item.unitAmount,
          product_data: {
            name: item.name,
            ...(item.description ? { description: item.description } : {}),
          },
        },
      },
    ],
  });
  if (!session.client_secret) throw new Error(`Checkout session ${session.id} has no client secret`);
  return session.client_secret;
}
