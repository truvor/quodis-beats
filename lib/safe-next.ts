// Any origin works here: it only has to stay the same after the path is resolved.
const BASE = "https://same-site.invalid";

/**
 * A path on this site to go to after login, or null. Resolving it the way browsers do
 * rejects links to other sites, such as "//evil.com", "/\evil.com" or "/<tab>/evil.com".
 */
export function safeNextPath(next: string | null): string | null {
  if (!next?.startsWith("/")) return null;
  try {
    // Return next itself: a normalized path can turn into "//evil.com" (from "/a/..//evil.com").
    return new URL(next, BASE).origin === BASE ? next : null;
  } catch {
    return null;
  }
}
