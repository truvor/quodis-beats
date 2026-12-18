"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { captureException } from "@sentry/nextjs";
import { stripe } from "@/lib/stripe";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getLicenseOption } from "@/lib/license-options";
import { licensePickerEnabled } from "@/lib/feature-flags";
import type { LicenseCheckoutState } from "@/app/components/license-picker/types";

// Same rule as the picker's pattern: Latin letters (accents allowed) and a few separators.
const LEGAL_NAME = /^[\p{Script=Latin}\p{M}][\p{Script=Latin}\p{M} .,'’&-]*$/u;

const CheckoutForm = z.object({
  beat_id: z.string().regex(/^\d{1,18}$/),
  license_tier_id: z.uuid({ error: "Choose a license." }),
  legal_name: z
    .string()
    .trim()
    .min(2, { error: "Enter your legal name (at least 2 letters)." })
    .max(100, { error: "Use 100 characters or fewer." })
    .regex(LEGAL_NAME, { error: "Use Latin letters only, for example José Núñez or Acme Records LLC." }),
  agree: z.literal("yes", { error: "Tick the box to agree to the license terms." }),
});

type FieldName = "legal_name" | "agree" | "license_tier_id";

async function getOrigin(): Promise<string> {
  const headerList = await headers();
  const origin = headerList.get("origin");
  if (origin) return origin;
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host");
  const proto = headerList.get("x-forwarded-proto") ?? "https";
  return `${proto}://${host}`;
}

/** True when a paid exclusive purchase already exists for the beat. Not race-proof (#53 adds the webhook guard). */
async function soldExclusively(beatId: string): Promise<boolean> {
  const { count, error } = await createAdminClient()
    .from("purchases")
    .select("id", { count: "exact", head: true })
    .eq("beat_id", beatId)
    .eq("tier", "exclusive");
  if (error) throw new Error(`Could not check exclusive sales for beat ${beatId}: ${error.message}`);
  return (count ?? 0) > 0;
}

/**
 * Starts embedded Stripe Checkout for the license tier the buyer picked (#62).
 * The price always comes from the database; the form only names the tier.
 */
export async function createLicenseCheckoutSession(
  _prev: LicenseCheckoutState,
  formData: FormData,
): Promise<LicenseCheckoutState> {
  if (!licensePickerEnabled()) return { error: "Checkout with this license isn't available." };

  const parsed = CheckoutForm.safeParse({
    beat_id: formData.get("beat_id"),
    license_tier_id: formData.get("license_tier_id"),
    legal_name: formData.get("legal_name") ?? "",
    agree: formData.get("agree"),
  });
  if (!parsed.success) {
    const fieldErrors: Partial<Record<FieldName, string>> = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if ((field === "legal_name" || field === "agree" || field === "license_tier_id") && !fieldErrors[field]) {
        fieldErrors[field] = issue.message;
      }
    }
    return { error: "Check the highlighted fields.", fieldErrors };
  }
  const { beat_id: beatId, license_tier_id: tierId, legal_name: legalName } = parsed.data;

  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "Please log in to purchase." };

    const { data: beat, error } = await supabase
      .from("beats")
      .select("id, name, description")
      .eq("id", beatId)
      .maybeSingle();
    if (error) throw new Error(`Failed to fetch beat "${beatId}": ${error.message}`);
    if (!beat) return { error: "This beat is no longer available." };

    const option = await getLicenseOption(beatId, tierId);
    const unavailable = { error: "This license is no longer available. Please choose another." };
    if (!option) return unavailable;
    const { tier } = option;
    if (tier.is_exclusive && (await soldExclusively(beatId))) return unavailable;

    const origin = await getOrigin();
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      ui_mode: "embedded",
      return_url: `${origin}/admin/purchase/result?session_id={CHECKOUT_SESSION_ID}`,
      client_reference_id: user.id,
      ...(user.email ? { customer_email: user.email } : {}),
      metadata: {
        beat_id: String(beat.id),
        license_tier_id: tier.id,
        license_tier_slug: tier.slug,
        licensee_legal_name: legalName,
        terms_accepted_at: new Date().toISOString(),
        // Kept for the legacy fulfillment path and the purchases.tier column.
        contract_type: tier.is_exclusive ? "exclusive" : "lease",
      },
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: option.currency,
            unit_amount: option.priceCents,
            product_data: {
              name: `${beat.name} – ${tier.name} license`,
              ...(beat.description ? { description: beat.description } : {}),
            },
          },
        },
      ],
    });

    if (!session.client_secret) throw new Error(`Checkout session ${session.id} has no client secret`);
    return { clientSecret: session.client_secret };
  } catch (err) {
    // No legal name in Sentry.
    captureException(err, { extra: { beatId, tierId } });
    return { error: "Could not start checkout. Please try again." };
  }
}
