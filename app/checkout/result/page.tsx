import type { Stripe } from "stripe";
import Link from "next/link";
import { redirect } from "next/navigation";
import { stripe } from "@/lib/stripe";
import { createClient } from "@/utils/supabase/server";
import { licensePagePath } from "@/lib/license-links";
import { licensePickerEnabled } from "@/lib/feature-flags";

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
    await stripe.checkout.sessions.retrieve(sessionId, { expand: ["line_items"] });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const paid = checkoutSession.payment_status === "paid";
  // The session id is in the URL, so the buyer's email and name show only to the buyer.
  const isBuyer = user !== null && user.id === checkoutSession.client_reference_id;
  const email = isBuyer ? checkoutSession.customer_details?.email : null;

  // Sessions from before license tiers have no tier in their metadata.
  const tierSlug = isBuyer ? checkoutSession.metadata?.license_tier_slug : undefined;
  const licensee = checkoutSession.metadata?.licensee_legal_name;
  // What the buyer paid for, as named at checkout: "<beat> – <tier> license".
  const licenseTitle = checkoutSession.line_items?.data[0]?.description;

  return (
    <div className="max-w-2xl mx-auto px-4 md:px-0 py-8">
      {paid ? (
        <>
          <h1 className="text-2xl font-bold text-gray-900">Thanks for your purchase</h1>
          {tierSlug && licenseTitle && (
            <p className="mt-4 text-gray-900">
              <strong>{licenseTitle}</strong>
              {licensee ? <> · Licensee: {licensee}</> : null}
              {licensePickerEnabled() && (
                <>
                  {" · "}
                  <Link href={licensePagePath(tierSlug)} className="underline">View license terms</Link>
                </>
              )}
            </p>
          )}
          <p className="mt-4 text-gray-700">
            We&apos;re emailing your download links and contract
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
