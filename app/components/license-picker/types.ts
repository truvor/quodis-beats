import type { LicenseDeliverable, LicenseTermLine } from "@/app/types/license";

/** Plain, serializable tier data the dialog needs. */
export type PickerOption = {
  id: string;
  slug: string;
  name: string;
  priceCents: number;
  currency: string;
  isExclusive: boolean;
  deliverables: LicenseDeliverable[];
  lines: LicenseTermLine[];
};

/** Why checkout didn't start, for analytics (#65). */
export type LicenseCheckoutErrorCode = "validation" | "unavailable" | "server";

/** What the checkout action (#62) returns to the dialog. */
export type LicenseCheckoutState = {
  clientSecret?: string;
  error?: string;
  /** Set whenever error is set. */
  code?: LicenseCheckoutErrorCode;
  fieldErrors?: Partial<Record<"legal_name" | "agree" | "license_tier_id", string>>;
} | null;

export type LicenseCheckoutAction = (
  state: LicenseCheckoutState,
  formData: FormData,
) => Promise<LicenseCheckoutState>;
