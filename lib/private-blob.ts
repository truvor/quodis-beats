import "server-only";
import { issueSignedToken, presignUrl } from "@vercel/blob";

const SIGNED_URL_TTL_MS = 10 * 60 * 1000;

/**
 * Returns a GET URL for a blob in the private store that expires in 10 minutes.
 * The private store has its own read-write token (BLOB_PRIVATE_READ_WRITE_TOKEN),
 * separate from the public store that serves covers and previews.
 */
export async function signPrivateBlobUrl(pathname: string): Promise<string> {
  const token = process.env.BLOB_PRIVATE_READ_WRITE_TOKEN;
  if (!token) throw new Error("BLOB_PRIVATE_READ_WRITE_TOKEN is not set");

  const validUntil = Date.now() + SIGNED_URL_TTL_MS;
  const signedToken = await issueSignedToken({
    pathname,
    operations: ["get"],
    validUntil,
    token,
  });
  const { presignedUrl } = await presignUrl(signedToken, {
    operation: "get",
    pathname,
    access: "private",
    validUntil,
  });
  return presignedUrl;
}

/** Public preview mp3 URL, built the same way as in app/actions/beats.ts. */
export function publicPreviewUrl(mp3File: string): string {
  return `https://${process.env.BLOB_STORAGE}.public.blob.vercel-storage.com/beat/${mp3File}`;
}
