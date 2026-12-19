"use server";

import type Stripe from "stripe";
import { captureException } from "@sentry/nextjs";
import { stripe } from "@/lib/stripe";
import { formatAmountForStripe } from "@/utils/stripe-helpers";
import { createEmbeddedCheckout, loadBuyerAndBeat } from "@/lib/checkout-session";

const CURRENCY = "usd";

export type CheckoutSessionResult =
  | { clientSecret: string; error?: never }
  | { clientSecret?: never; error: string };

export async function createCheckoutSession(
  beatId: string,
): Promise<CheckoutSessionResult> {
  try {
    const loaded = await loadBuyerAndBeat(beatId);
    if (loaded.error !== undefined) return { error: loaded.error };
    const { user, beat } = loaded;

    const clientSecret = await createEmbeddedCheckout({
      user,
      metadata: {
        beat_id: String(beat.id),
        contract_type: "lease", // lease | buy | exclusive
      },
      item: {
        currency: CURRENCY,
        // beats.price is stored in dollars; this converts to cents.
        unitAmount: formatAmountForStripe(Number(beat.price), CURRENCY),
        name: beat.name,
        description: beat.description,
      },
    });
    return { clientSecret };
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
