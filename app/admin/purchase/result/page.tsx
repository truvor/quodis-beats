import type { Stripe } from "stripe";
import Link from "next/link";
import { redirect } from "next/navigation";
import { stripe } from "@/lib/stripe";

// Fulfillment (purchase record, license, email) happens in the Stripe webhook,
// so it completes even if the buyer closes this tab. This page only reports status.
export default async function ResultPage({
  searchParams,
}: Readonly<{
  searchParams: Promise<{ session_id?: string }>;
}>) {
  const { session_id: sessionId } = (await searchParams) ?? {};
  if (!sessionId) redirect("/login");

  const checkoutSession: Stripe.Checkout.Session =
    await stripe.checkout.sessions.retrieve(sessionId);

  const paid = checkoutSession.payment_status === "paid";
  const email = checkoutSession.customer_details?.email;

  return (
    <div className="max-w-2xl mx-auto px-4 md:px-0 py-8">
      {paid ? (
        <>
          <h1 className="text-2xl font-bold text-gray-900">Thanks for your purchase</h1>
          <p className="mt-4 text-gray-700">
            We&apos;re emailing your download links and license
            {email ? <> to <strong>{email}</strong></> : null}. It usually arrives within a minute.
          </p>
          <p className="mt-4 text-gray-700">
            Your files are also on{" "}
            <Link href="/purchases" className="underline">My purchases</Link>.
          </p>
        </>
      ) : (
        <>
          <h1 className="text-2xl font-bold text-gray-900">Payment not completed</h1>
          <p className="mt-4 text-gray-700">
            Your payment status is &quot;{checkoutSession.payment_status}&quot;. If you were charged, your
            files will appear on <Link href="/purchases" className="underline">My purchases</Link> once
            the payment clears.
          </p>
        </>
      )}
    </div>
  );
}
