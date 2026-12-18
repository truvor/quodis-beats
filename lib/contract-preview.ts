import "server-only";
import type { LicenseTier } from "@/app/types/license";
import { toLicenseTermsSnapshot } from "@/lib/licenses";
import { getLicensor } from "@/lib/licensor";

const PREVIEW_TIMEOUT_MS = 10_000;

export type SampleBeat = { id: string; title: string };

/** Placeholder beat for a sample with no beat picked. */
export const PLACEHOLDER_BEAT: SampleBeat = { id: "sample", title: "[Beat title]" };

// Shown where the buyer's own details go, so the sample reads as a template.
const PLACEHOLDER_BUYER = { legal_name: "[Your legal name]", email: "buyer@example.com" };

/**
 * A watermarked sample contract for one tier from contract-handler. Nothing is stored there.
 * The internal key stays on the server.
 */
export async function fetchSampleContract(tier: LicenseTier, beat: SampleBeat): Promise<ArrayBuffer> {
  const base = process.env.CONTRACT_GENERATOR_URL;
  const secret = process.env.CONTRACT_HANDLER_SECRET;
  if (!base) throw new Error("CONTRACT_GENERATOR_URL is not set");
  if (!secret) throw new Error("CONTRACT_HANDLER_SECRET is not set");

  const response = await fetch(new URL("/contracts/preview", base), {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Internal-Key": secret },
    body: JSON.stringify({
      license: toLicenseTermsSnapshot(tier, getLicensor(), tier.price_cents),
      beat,
      buyer: PLACEHOLDER_BUYER,
    }),
    signal: AbortSignal.timeout(PREVIEW_TIMEOUT_MS),
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`contract-handler preview failed with ${response.status}`);
  }
  return response.arrayBuffer();
}
