import "server-only";
import type Stripe from "stripe";
import { addBreadcrumb, captureException } from "@sentry/nextjs";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendPurchaseConfirmation } from "@/lib/email";
import { allowedFormats, isTier } from "@/lib/downloads";
import { isFullSnapshot } from "@/lib/license-terms";
import { toLicenseTermsSnapshot } from "@/lib/licenses";
import { getLicensor } from "@/lib/licensor";
import { postToContractHandler } from "@/lib/contract-handler";
import type { LicenseTermsSnapshot, LicenseTier, StoredLicenseTerms } from "@/app/types/license";

const CONTRACT_TIMEOUT_MS = 15_000;
const LEGACY_TIMEOUT_MS = 30_000;

/** Legacy: asks contract-handler for the shared license PDF link (purchases made without a tier). */
async function requestLicense(beatId: string, purchaseId: string): Promise<string> {
  const response = await postToContractHandler("/purchase", { beat_id: beatId, purchase_id: purchaseId }, LEGACY_TIMEOUT_MS);
  if (!response.ok) {
    throw new Error(`contract-handler /purchase failed: ${response.status}`);
  }
  const data = (await response.json()) as { pdf_url?: string };
  if (!data.pdf_url) throw new Error("contract-handler /purchase returned no pdf_url");
  return data.pdf_url;
}

type ContractRow = {
  id: string;
  order_number: number;
  created_at: string;
  stripe_session_id: string;
  buyer_email: string | null;
  buyer_legal_name: string | null;
  terms_accepted_at: string | null;
  beat_id: number;
  license_terms: LicenseTermsSnapshot;
  beatName: string;
};

type ContractResult = {
  contract_number: string;
  pdf_pathname: string;
  sha256: string;
  template_version: string;
  created: boolean;
};

/**
 * Renders and stores the buyer's contract in contract-handler (#55). The body is built
 * only from the saved purchase row, never from client input. Repeating it returns the same file.
 */
async function requestContract(row: ContractRow): Promise<ContractResult> {
  if (!row.buyer_email) throw new Error(`Purchase ${row.id} has no buyer email`);
  if (!row.buyer_legal_name) throw new Error(`Purchase ${row.id} has no licensee name`);
  if (!row.terms_accepted_at) throw new Error(`Purchase ${row.id} has no terms acceptance time`);

  const body = {
    schema_version: 1,
    purchase_id: row.id,
    order_number: row.order_number,
    purchased_at: row.created_at,
    stripe_session_id: row.stripe_session_id,
    buyer: { legal_name: row.buyer_legal_name, email: row.buyer_email },
    beat: { id: String(row.beat_id), title: row.beatName },
    license: row.license_terms,
    acceptance: {
      accepted_at: row.terms_accepted_at,
      terms_version: row.license_terms.contract_template_version,
    },
  };

  const response = await postToContractHandler("/contracts", body, CONTRACT_TIMEOUT_MS);

  if (!response.ok) {
    let code: string | undefined;
    try {
      code = ((await response.json()) as { code?: string }).code;
    } catch {
      code = undefined;
    }
    const detail = code ? ` ${code}` : "";
    const err = new Error(`contract-handler /contracts failed: ${response.status}${detail}`);
    // Purchase id only; no buyer details.
    if (code === "unsupported_characters") captureException(err, { extra: { purchaseId: row.id } });
    throw err;
  }

  const data = (await response.json()) as Partial<ContractResult>;
  if (!data.contract_number || !data.pdf_pathname || !data.sha256 || !data.template_version) {
    throw new Error("contract-handler /contracts returned an incomplete result");
  }
  return data as ContractResult;
}

/** Tier picked at checkout (#62), or null for sessions created before tiers. */
function readLicenseMetadata(session: Stripe.Checkout.Session) {
  const metadata = session.metadata ?? {};
  const tierId = metadata.license_tier_id;
  if (!tierId) return null;
  const legalName = metadata.licensee_legal_name?.trim();
  const acceptedAt = metadata.terms_accepted_at;
  if (!legalName || !acceptedAt || Number.isNaN(Date.parse(acceptedAt))) {
    throw new Error(`Checkout session ${session.id} has incomplete license metadata`);
  }
  return { tierId, legalName, acceptedAt };
}

type Admin = ReturnType<typeof createAdminClient>;
type LicenseMetadata = NonNullable<ReturnType<typeof readLicenseMetadata>>;

const PURCHASE_COLUMNS =
  "id, beat_id, order_number, created_at, stripe_session_id, buyer_email, buyer_legal_name, terms_accepted_at, license_terms, license_url, license_path, contract_number, email_sent_at, beats(name)";

/** The tier the buyer paid for, active or not, or null for sessions without a tier. */
async function loadPaidTier(supabase: Admin, session: Stripe.Checkout.Session, license: LicenseMetadata | null) {
  if (!license) {
    addBreadcrumb({ category: "fulfillment", message: "Checkout session without license tier", data: { sessionId: session.id } });
    return null;
  }
  const { data, error } = await supabase.from("license_tiers").select("*").eq("id", license.tierId).maybeSingle();
  if (error) throw new Error(`Failed to load license tier ${license.tierId}: ${error.message}`);
  if (!data) throw new Error(`Checkout session ${session.id} names unknown tier ${license.tierId}`);
  return data as LicenseTier;
}

/** Value for the legacy purchases.tier column. */
function legacyTier(session: Stripe.Checkout.Session, tierRow: LicenseTier | null): "lease" | "buy" | "exclusive" {
  if (tierRow) return tierRow.is_exclusive ? "exclusive" : "lease";
  const contractType = session.metadata?.contract_type ?? "lease";
  return isTier(contractType) ? contractType : "lease";
}

/** Freezes the tier's terms once; a retry after a tier edit keeps the first snapshot. */
async function ensureTermsSnapshot(
  supabase: Admin,
  purchaseId: string,
  stored: StoredLicenseTerms,
  tierRow: LicenseTier,
  pricePaidCents: number,
): Promise<LicenseTermsSnapshot> {
  if (isFullSnapshot(stored)) return stored;

  const snapshot = toLicenseTermsSnapshot(tierRow, getLicensor(), pricePaidCents);
  const { data: saved, error } = await supabase
    .from("purchases")
    .update({ license_terms: snapshot })
    .eq("id", purchaseId)
    .is("license_terms", null)
    .select("license_terms");
  if (error) throw new Error(`Failed to save license terms: ${error.message}`);
  if (saved && saved.length > 0) return snapshot;

  // Another delivery wrote it first: use that one.
  const { data: current, error: readError } = await supabase
    .from("purchases")
    .select("license_terms")
    .eq("id", purchaseId)
    .single();
  if (readError) throw new Error(`Failed to read license terms: ${readError.message}`);
  const terms = current.license_terms as StoredLicenseTerms;
  if (!isFullSnapshot(terms)) throw new Error(`Purchase ${purchaseId} has no license terms snapshot`);
  return terms;
}

/** Saves the contract and returns its number. */
async function saveContract(supabase: Admin, row: ContractRow): Promise<string> {
  const contract = await requestContract(row);
  const { error } = await supabase
    .from("purchases")
    .update({
      contract_number: contract.contract_number,
      license_path: contract.pdf_pathname,
      license_sha256: contract.sha256,
      license_generated_at: new Date().toISOString(),
    })
    .eq("id", row.id);
  if (error) throw new Error(`Failed to save contract: ${error.message}`);
  return contract.contract_number;
}

async function saveLegacyLicense(supabase: Admin, beatId: string, purchaseId: string): Promise<void> {
  const licenseUrl = await requestLicense(beatId, purchaseId);
  const { error } = await supabase.from("purchases").update({ license_url: licenseUrl }).eq("id", purchaseId);
  if (error) throw new Error(`Failed to save license url: ${error.message}`);
}

async function sendConfirmationOnce(
  supabase: Admin,
  session: Stripe.Checkout.Session,
  purchase: { id: string; buyer_email: string | null; email_sent_at: string | null },
  beatName: string,
  contractNumber: string | null,
  terms: StoredLicenseTerms,
): Promise<void> {
  if (purchase.email_sent_at) return;
  if (!purchase.buyer_email) throw new Error(`Checkout session ${session.id} has no buyer email`);

  await sendPurchaseConfirmation({
    to: purchase.buyer_email,
    purchaseId: purchase.id,
    beatName,
    contractNumber,
    formats: allowedFormats(terms),
  });

  const { error } = await supabase
    .from("purchases")
    .update({ email_sent_at: new Date().toISOString() })
    .eq("id", purchase.id);
  if (error) throw new Error(`Failed to mark email sent: ${error.message}`);
}

/**
 * Records a paid Checkout Session, saves its contract and sends the confirmation email.
 * Safe to run more than once for the same session: the purchase row is keyed on
 * stripe_session_id, the terms snapshot and the contract are written only while missing,
 * and the email is sent only while email_sent_at is empty. Throws so the webhook
 * returns 500 and Stripe retries.
 */
export async function fulfillCheckoutSession(session: Stripe.Checkout.Session): Promise<void> {
  if (session.payment_status !== "paid") return;

  const userId = session.client_reference_id;
  const beatId = session.metadata?.beat_id;
  if (!userId || !beatId) {
    throw new Error(`Checkout session ${session.id} is missing client_reference_id or beat_id`);
  }
  const license = readLicenseMetadata(session);
  const supabase = createAdminClient();
  const tierRow = await loadPaidTier(supabase, session, license);

  const licenseColumns =
    license && tierRow
      ? { license_tier_id: tierRow.id, buyer_legal_name: license.legalName, terms_accepted_at: license.acceptedAt }
      : {};
  const { data: purchase, error: upsertError } = await supabase
    .from("purchases")
    .upsert(
      {
        stripe_session_id: session.id,
        user_id: userId,
        beat_id: Number(beatId),
        tier: legacyTier(session, tierRow),
        buyer_email: session.customer_details?.email ?? session.customer_email ?? null,
        ...licenseColumns,
      },
      { onConflict: "stripe_session_id", ignoreDuplicates: false },
    )
    .select(PURCHASE_COLUMNS)
    .single();
  if (upsertError || !purchase) {
    throw new Error(`Failed to save purchase for ${session.id}: ${upsertError?.message}`);
  }
  const beat = Array.isArray(purchase.beats) ? purchase.beats[0] : purchase.beats;
  const beatName: string = beat?.name ?? "your beat";

  let contractNumber: string | null = purchase.contract_number;
  let terms: StoredLicenseTerms = purchase.license_terms;
  if (tierRow) {
    const pricePaid = session.amount_subtotal ?? tierRow.price_cents;
    const snapshot = await ensureTermsSnapshot(supabase, purchase.id, purchase.license_terms, tierRow, pricePaid);
    terms = snapshot;
    if (!purchase.license_path) {
      contractNumber = await saveContract(supabase, { ...purchase, license_terms: snapshot, beatName });
    }
  } else if (!purchase.license_url) {
    await saveLegacyLicense(supabase, beatId, purchase.id);
  }

  await sendConfirmationOnce(supabase, session, purchase, beatName, contractNumber, terms);
}
