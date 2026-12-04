"use client";

import type Stripe from "stripe";
import { useActionState } from "react";
import { createCheckoutSession, type CheckoutSessionResult } from "./actions";
import getStripe from "@/utils/get-stripejs";
import {
  EmbeddedCheckout,
  EmbeddedCheckoutProvider,
} from "@stripe/react-stripe-js";

interface CheckoutFormProps {
  uiMode: Stripe.Checkout.SessionCreateParams.UiMode;
  beatId: string;
}

export default function CheckoutForm({ uiMode, beatId }: Readonly<CheckoutFormProps>) {
  const [state, formAction, isPending] = useActionState<CheckoutSessionResult | null>(
    () => createCheckoutSession(beatId),
    null,
  );

  const clientSecret = uiMode === "embedded" ? state?.clientSecret : undefined;

  if (clientSecret) {
    return (
      <EmbeddedCheckoutProvider stripe={getStripe()} options={{ clientSecret }}>
        <EmbeddedCheckout />
      </EmbeddedCheckoutProvider>
    );
  }

  return (
    <form action={formAction}>
      <button
        className="bg-blue-300 hover:bg-blue-700 disabled:opacity-50 text-white font-bold py-2 px-4 rounded"
        type="submit"
        disabled={isPending}
      >
        {isPending ? "Loading…" : "Purchase"}
      </button>
      {state?.error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {state.error}
        </p>
      )}
    </form>
  );
}
