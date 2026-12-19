import "server-only";
import type { LicenseTier } from "@/app/types/license";
import { toLicenseTermsSnapshot } from "@/lib/licenses";
import { getLicensor } from "@/lib/licensor";
import { postToContractHandler } from "@/lib/contract-handler";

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
  const response = await postToContractHandler(
    "/contracts/preview",
    {
      license: toLicenseTermsSnapshot(tier, getLicensor(), tier.price_cents),
      beat,
      buyer: PLACEHOLDER_BUYER,
    },
    PREVIEW_TIMEOUT_MS,
  );
  if (!response.ok) {
    throw new Error(`contract-handler preview failed with ${response.status}`);
  }
  return response.arrayBuffer();
}
