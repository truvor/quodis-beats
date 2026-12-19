import { captureException } from "@sentry/nextjs";
import type { Beat } from "@/app/types/beat";
import { createClient } from "@/utils/supabase/server";
import { getLicenseOptions } from "@/lib/license-options";
import { summarizeTerms } from "@/lib/license-terms";
import { createLicenseCheckoutSession } from "@/app/actions/license-checkout";
import LicenseDialog from "./license-dialog";
import type { LicenseCheckoutAction, PickerOption } from "./types";

// Owner hasn't chosen the preselected tier yet (#67); Premium matches what earlier buyers got.
const DEFAULT_TIER_SLUG = "premium";

type Props = {
  beat: Pick<Beat, "id" | "name" | "picture_url">;
  defaultOpen?: boolean;
  defaultTierSlug?: string;
  /** Checkout server action; defaults to the tier checkout (#62). */
  action?: LicenseCheckoutAction;
};

export default async function LicensePicker({ beat, defaultOpen, defaultTierSlug, action }: Readonly<Props>) {
  let options: PickerOption[] = [];
  let loadError = false;
  let isLoggedIn = false;

  try {
    const supabase = await createClient();
    const [{ data: { user } }, licenseOptions] = await Promise.all([
      supabase.auth.getUser(),
      getLicenseOptions(beat.id),
    ]);
    isLoggedIn = Boolean(user);
    options = licenseOptions.map(({ tier, priceCents, currency }) => ({
      id: tier.id,
      slug: tier.slug,
      name: tier.name,
      priceCents,
      currency,
      isExclusive: tier.is_exclusive,
      deliverables: tier.deliverables,
      lines: summarizeTerms(tier),
    }));
  } catch (err) {
    captureException(err, { extra: { beatId: beat.id } });
    loadError = true;
  }

  const wanted = defaultTierSlug ?? DEFAULT_TIER_SLUG;
  const defaultTierId = (options.find((o) => o.slug === wanted) ?? options[0])?.id;

  return (
    <LicenseDialog
      beat={{ id: beat.id, name: beat.name, pictureUrl: beat.picture_url }}
      options={options}
      defaultTierId={defaultTierId}
      defaultOpen={defaultOpen ?? false}
      isLoggedIn={isLoggedIn}
      loadError={loadError}
      action={action ?? createLicenseCheckoutSession}
    />
  );
}
