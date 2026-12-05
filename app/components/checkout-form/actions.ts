"use server";

import type Stripe from "stripe";
import { headers } from "next/headers";
import { captureException } from "@sentry/nextjs";
import { stripe } from "@/lib/stripe";
import { createClient } from "@/utils/supabase/server";
import { formatAmountForStripe } from "@/utils/stripe-helpers";

const CURRENCY = "usd";

export type CheckoutSessionResult =
  | { clientSecret: string; error?: never }
  | { clientSecret?: never; error: string };

async function getOrigin(): Promise<string> {
  const headerList = await headers();
  const origin = headerList.get("origin");
  if (origin) return origin;

  const host = headerList.get("x-forwarded-host") ?? headerList.get("host");
  const proto = headerList.get("x-forwarded-proto") ?? "https";
  return `${proto}://${host}`;
}

export async function createCheckoutSession(
  beatId: string,
): Promise<CheckoutSessionResult> {
  try {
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

    const origin = await getOrigin();

    const session: Stripe.Checkout.Session =
      await stripe.checkout.sessions.create({
        mode: "payment",
        ui_mode: "embedded",
        return_url: `${origin}/admin/purchase/result?session_id={CHECKOUT_SESSION_ID}`,
        // The webhook uses these to record the purchase and email the buyer.
        client_reference_id: user.id,
        ...(user.email ? { customer_email: user.email } : {}),
        metadata: {
          beat_id: String(beat.id),
          contract_type: "lease", // lease | buy | exclusive
        },
        line_items: [
          {
            price_data: {
              currency: CURRENCY,
              product_data: {
                name: beat.name,
                ...(beat.description ? { description: beat.description } : {}),
              },
              // beats.price is stored in dollars; this converts to cents.
              unit_amount: formatAmountForStripe(Number(beat.price), CURRENCY),
            },
            quantity: 1,
          },
        ],
      });

    if (!session.client_secret) {
      throw new Error(`Checkout session ${session.id} has no client secret`);
    }

    return { clientSecret: session.client_secret };
  } catch (err) {
    captureException(err, { extra: { beatId } });
    return { error: "Could not start checkout. Please try again." };
  }
}

export async function createPaymentIntent(
  data: FormData,
): Promise<{ client_secret: string }> {
  const paymentIntent: Stripe.PaymentIntent =
    await stripe.paymentIntents.create({
      amount: formatAmountForStripe(
        Number(data.get("customDonation") as string),
        CURRENCY,
      ),
      automatic_payment_methods: { enabled: true },
      currency: CURRENCY,
    });

  return { client_secret: paymentIntent.client_secret as string };
}
