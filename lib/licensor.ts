import "server-only";
import type { Licensor } from "@/app/types/license";

/** Owner's decisions (Dec 16, 2026): Quodis Beats is the licensor; New York law. */
export const LICENSOR_NAME = "Quodis Beats";
export const LICENSE_GOVERNING_LAW = "State of New York";

function optional(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

/** Licensor settings for contracts. Throws if a required setting is missing. */
export function getLicensor(): Licensor {
  const venue = optional("LICENSE_VENUE");
  if (!venue) throw new Error("LICENSE_VENUE is not set");

  const licensor: Licensor = {
    name: LICENSOR_NAME,
    governing_law: LICENSE_GOVERNING_LAW,
    venue,
  };
  const legalName = optional("LICENSOR_LEGAL_NAME");
  if (legalName) licensor.legal_name = legalName;
  const email = optional("LICENSOR_EMAIL");
  if (email) licensor.email = email;
  return licensor;
}
