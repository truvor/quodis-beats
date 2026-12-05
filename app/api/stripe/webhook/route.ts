import type Stripe from "stripe";
import { NextResponse } from "next/server";
import { captureException } from "@sentry/nextjs";
import { stripe } from "@/lib/stripe";
import { fulfillCheckoutSession } from "@/lib/fulfillment";

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = request.headers.get("stripe-signature");
  if (!secret || !signature) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    // Signature verification needs the raw body, so read it as text.
    event = stripe.webhooks.constructEvent(await request.text(), signature, secret);
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
        await fulfillCheckoutSession(event.data.object);
        break;
      default:
        break;
    }
  } catch (err) {
    captureException(err, { extra: { eventId: event.id, type: event.type } });
    // 500 makes Stripe retry; fulfillment is idempotent.
    return NextResponse.json({ error: "Fulfillment failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
