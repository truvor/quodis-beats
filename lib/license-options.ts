import "server-only";
import { cache } from "react";
import { captureException } from "@sentry/nextjs";
import type { LicenseOption, LicenseTier } from "@/app/types/license";
import { getActiveLicenseTiers } from "@/lib/licenses";

// Prices are global per tier for now (owner's decision, Dec 16, 2026). A per-beat
// override and the "already sold exclusively" check (#53) plug in here when they exist.
function toOption(tier: LicenseTier): LicenseOption {
  return { tier, priceCents: tier.price_cents, currency: tier.currency };
}

const loadActiveTiers = cache(async (): Promise<LicenseTier[]> => {
  try {
    return await getActiveLicenseTiers();
  } catch (err) {
    captureException(err);
    throw err;
  }
});

/** Active tiers a buyer can pick for this beat, in display order, priced from the database. */
export const getLicenseOptions = cache(async (beatId: string): Promise<LicenseOption[]> => {
  if (!beatId) return [];
  // Every active tier is offered for every beat until #53.
  const tiers = await loadActiveTiers();
  return tiers.map(toOption);
});

/** One option, or null if the tier is unknown, inactive or not offered for this beat. Checkout uses this, never a client price. */
export const getLicenseOption = cache(
  async (beatId: string, tierId: string): Promise<LicenseOption | null> => {
    const options = await getLicenseOptions(beatId);
    return options.find((option) => option.tier.id === tierId) ?? null;
  },
);

/** Lowest price per beat for "From $X" on beat cards. Beats with no option are left out. */
export const getStartingPrices = cache(
  async (beatIds: readonly string[]): Promise<Map<string, { priceCents: number; currency: string }>> => {
    const tiers = await loadActiveTiers();
    const prices = new Map<string, { priceCents: number; currency: string }>();
    if (tiers.length === 0) return prices;
    const cheapest = tiers.reduce((low, tier) => (tier.price_cents < low.price_cents ? tier : low));
    for (const beatId of beatIds) {
      prices.set(beatId, { priceCents: cheapest.price_cents, currency: cheapest.currency });
    }
    return prices;
  },
);
