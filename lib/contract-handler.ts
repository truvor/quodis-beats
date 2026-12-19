import "server-only";

/** POSTs JSON to contract-handler with the shared internal key. The key never leaves the server. */
export function postToContractHandler(path: string, body: unknown, timeoutMs: number): Promise<Response> {
  const base = process.env.CONTRACT_GENERATOR_URL;
  const secret = process.env.CONTRACT_HANDLER_SECRET;
  if (!base) throw new Error("CONTRACT_GENERATOR_URL is not set");
  if (!secret) throw new Error("CONTRACT_HANDLER_SECRET is not set");

  return fetch(new URL(path, base), {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Internal-Key": secret },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });
}
