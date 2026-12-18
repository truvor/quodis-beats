import type { LicenseTier } from "@/app/types/license";

/** In-store terms page for a tier, optionally for one beat. Safe in client code. */
export function licensePagePath(slug: string, beatId?: string): string {
  const path = `/licenses/${encodeURIComponent(slug)}`;
  return beatId ? `${path}?beat=${encodeURIComponent(beatId)}` : path;
}

/** Sample contract PDF; `v` changes when the tier changes, so caches never serve old terms. */
export function sampleContractPath(tier: Pick<LicenseTier, "id" | "updated_at">, beatId?: string): string {
  const params = new URLSearchParams({ tier: tier.id });
  if (beatId) params.set("beat", beatId);
  params.set("v", tier.updated_at);
  return `/api/licenses/sample?${params.toString()}`;
}
