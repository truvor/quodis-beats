import type { StoredLicenseTerms } from "@/app/types/license";

export const DOWNLOAD_FORMATS = ["mp3", "wav"] as const;
export type DownloadFormat = (typeof DOWNLOAD_FORMATS)[number];

/** Legacy `purchases.tier` values, still written by the webhook until #63. */
export type Tier = "lease" | "buy" | "exclusive";
const TIERS: ReadonlySet<string> = new Set<Tier>(["lease", "buy", "exclusive"]);

/** Files every purchase got before license tiers, and still gets while no snapshot is saved. */
const LEGACY_FORMATS: readonly DownloadFormat[] = ["mp3", "wav"];

export function isDownloadFormat(value: string): value is DownloadFormat {
  return (DOWNLOAD_FORMATS as readonly string[]).includes(value);
}

export function isTier(value: string): value is Tier {
  return TIERS.has(value);
}

/** Files a purchase may download, from its saved license terms. Stems are served separately (#52). */
export function allowedFormats(terms: StoredLicenseTerms): DownloadFormat[] {
  if (!terms) return [...LEGACY_FORMATS];
  return DOWNLOAD_FORMATS.filter((format) => terms.deliverables.includes(format));
}

/** Tier name to show for a purchase, from its saved license terms. */
export function licenseName(terms: StoredLicenseTerms): string {
  return terms?.name ?? "Lease";
}

/** Path on our own site; the route checks login and redirects to a short-lived signed URL. */
export function downloadPath(purchaseId: string, format: DownloadFormat): string {
  return `/api/downloads/${purchaseId}/${format}`;
}

/** Path to the buyer's contract PDF; same login check and short-lived URL as downloads. */
export function licensePath(purchaseId: string): string {
  return `/api/licenses/${purchaseId}`;
}
