export const DOWNLOAD_FORMATS = ["mp3", "wav"] as const;
export type DownloadFormat = (typeof DOWNLOAD_FORMATS)[number];

export type Tier = "lease" | "buy" | "exclusive";

/** Which files each license tier may download. Every tier gets mp3 + wav for now. */
export const TIER_FORMATS: Record<Tier, readonly DownloadFormat[]> = {
  lease: ["mp3", "wav"],
  buy: ["mp3", "wav"],
  exclusive: ["mp3", "wav"],
};

export function isDownloadFormat(value: string): value is DownloadFormat {
  return (DOWNLOAD_FORMATS as readonly string[]).includes(value);
}

export function isTier(value: string): value is Tier {
  return value in TIER_FORMATS;
}

/** Path on our own site; the route checks login and redirects to a short-lived signed URL. */
export function downloadPath(purchaseId: string, format: DownloadFormat): string {
  return `/api/downloads/${purchaseId}/${format}`;
}
