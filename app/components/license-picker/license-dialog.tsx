"use client";

import Image from "next/image";
import Link from "next/link";
import { startTransition, useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import { EmbeddedCheckout, EmbeddedCheckoutProvider } from "@stripe/react-stripe-js";
import getStripe from "@/utils/get-stripejs";
import { formatCents } from "@/utils/stripe-helpers";
import { licensePagePath } from "@/lib/license-links";
import { trackEvent } from "@/lib/umami";
import type { LicenseDeliverable } from "@/app/types/license";
import type { LicenseCheckoutAction, LicenseCheckoutState, PickerOption } from "./types";

// Same rule as the server check in #62: Latin letters (accents allowed) and a few separators.
const LEGAL_NAME_PATTERN = String.raw`[\p{Script=Latin}\p{M}][\p{Script=Latin}\p{M} .,'’&\-]*`;

const FILE_CHIPS: Record<LicenseDeliverable, string> = { mp3: "MP3", wav: "WAV", stems: "Trackouts" };

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700";

/** Opens the dialog with focus on the selected tier. */
function showPicker(dialog: HTMLDialogElement) {
  dialog.showModal();
  dialog.querySelector<HTMLInputElement>('input[name="license_tier_id"]:checked')?.focus();
}

type Props = {
  beat: { id: string; name: string; pictureUrl: string };
  options: PickerOption[];
  defaultTierId?: string;
  defaultOpen: boolean;
  isLoggedIn: boolean;
  loadError: boolean;
  action: LicenseCheckoutAction;
};

export default function LicenseDialog({
  beat,
  options,
  defaultTierId,
  defaultOpen,
  isLoggedIn,
  loadError,
  action,
}: Readonly<Props>) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [selectedId, setSelectedId] = useState(defaultTierId ?? options[0]?.id);
  const [legalName, setLegalName] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [state, formAction, isPending] = useActionState<LicenseCheckoutState, FormData>(
    async (prev, formData) => {
      const result = await action(prev, formData);
      // The submitted tier, in case the buyer switched while this was pending.
      const submitted = options.find((o) => o.id === formData.get("license_tier_id"));
      if (result?.clientSecret && submitted) {
        trackEvent("License Checkout Start", {
          beat_id: beat.id,
          tier: submitted.slug,
          price_cents: submitted.priceCents,
        });
      } else if (result?.error) {
        trackEvent("License Checkout Error", {
          tier: submitted?.slug ?? "unknown",
          reason: result.code ?? "server",
        });
      }
      return result;
    },
    null,
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!defaultOpen || options.length === 0 || !dialog || dialog.open) return;
    showPicker(dialog);
    trackEvent("License Picker Open", { beat_id: beat.id, source: "gallery_link" });
  }, [defaultOpen, options.length, beat.id]);

  // A click on the backdrop lands on the <dialog> itself. Esc is handled natively.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onClick = (e: MouseEvent) => {
      if (e.target === dialog && !isPending) dialog.close();
    };
    dialog.addEventListener("click", onClick);
    return () => dialog.removeEventListener("click", onClick);
  }, [isPending]);

  if (loadError) {
    return (
      <div>
        <button type="button" disabled className="rounded bg-gray-300 px-4 py-2 font-bold text-gray-700">
          Choose license
        </button>
        <output className="mt-2 block text-sm text-gray-700">
          We couldn&apos;t load license options. Refresh to try again.
        </output>
      </div>
    );
  }

  if (state?.clientSecret) {
    // The dialog unmounts here; the embedded checkout renders in the page as before.
    return (
      <EmbeddedCheckoutProvider stripe={getStripe()} options={{ clientSecret: state.clientSecret }}>
        <EmbeddedCheckout />
      </EmbeddedCheckoutProvider>
    );
  }

  if (options.length === 0) {
    return <p className="text-gray-700">Licenses for this beat aren&apos;t available right now.</p>;
  }

  const selected = options.find((o) => o.id === selectedId) ?? options[0];
  const termsHref = licensePagePath(selected.slug, beat.id);
  const nameError = state?.fieldErrors?.legal_name;
  const agreeError = state?.fieldErrors?.agree;

  // Not <form action>: React would reset the form after each try, so a failed one would tick
  // the default tier again while the dialog still shows the buyer's choice and its price.
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => formAction(formData));
  }

  function open() {
    if (dialogRef.current) showPicker(dialogRef.current);
    trackEvent("License Picker Open", { beat_id: beat.id, source: "beat_page" });
  }

  function select(option: PickerOption) {
    setSelectedId(option.id);
    trackEvent("License Tier Select", { beat_id: beat.id, tier: option.slug });
  }

  function close() {
    dialogRef.current?.close();
  }

  return (
    <>
      <button
        type="button"
        onClick={open}
        className={`min-h-11 rounded bg-blue-700 px-4 py-2 font-bold text-white hover:bg-blue-800 ${focusRing}`}
      >
        Choose license
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby="license-dialog-title"
        aria-describedby="license-dialog-desc"
        onCancel={(e) => {
          if (isPending) e.preventDefault();
        }}
        // Checkout unmounts the dialog without closing it, so this only runs when the buyer leaves.
        onClose={() => trackEvent("License Picker Close", { tier: selected.slug, agreed })}
        className="m-0 mt-auto w-full max-w-none max-h-[90dvh] rounded-t-2xl bg-white p-0 text-gray-900 backdrop:bg-black/50 sm:m-auto sm:max-w-lg sm:rounded-xl motion-safe:transition motion-safe:duration-200 starting:max-sm:translate-y-full starting:sm:opacity-0"
      >
        <form onSubmit={submit} className="flex max-h-[90dvh] flex-col">
          <input type="hidden" name="beat_id" value={beat.id} />

          <div aria-hidden="true" className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-gray-300 sm:hidden" />

          <header className="flex items-center gap-3 border-b border-gray-200 px-4 py-3">
            {beat.pictureUrl && (
              <Image src={beat.pictureUrl} alt="" width={40} height={40} className="h-10 w-10 rounded object-cover" />
            )}
            <div className="min-w-0 flex-1">
              <h1 id="license-dialog-title" className="text-lg font-bold">Choose a license</h1>
              <p className="truncate text-sm text-gray-600">{beat.name}</p>
            </div>
            <button
              type="button"
              aria-label="Close"
              onClick={close}
              className={`flex h-11 w-11 items-center justify-center rounded-full text-2xl text-gray-600 hover:bg-gray-100 ${focusRing}`}
            >
              <span aria-hidden="true">×</span>
            </button>
          </header>

          <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4">
            <fieldset>
              <legend className="sr-only">License tier</legend>
              <div className="flex flex-col gap-2">
                {options.map((option) => (
                  <label
                    key={option.id}
                    className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-gray-300 p-3 has-[:checked]:border-blue-700 has-[:checked]:bg-blue-50 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-blue-700"
                  >
                    <input
                      type="radio"
                      name="license_tier_id"
                      value={option.id}
                      checked={option.id === selected.id}
                      onChange={() => select(option)}
                      className="h-4 w-4 accent-blue-700"
                    />
                    <span className="flex-1">
                      <span className="flex flex-wrap items-center gap-2 font-semibold">
                        {option.name}
                        {option.isExclusive && (
                          <span className="rounded bg-gray-900 px-1.5 py-0.5 text-xs font-medium text-white">Exclusive</span>
                        )}
                      </span>
                      <span className="mt-1 flex flex-wrap gap-1">
                        {option.deliverables.map((d) => (
                          <span key={d} className="rounded border border-gray-300 px-1.5 text-xs text-gray-700">
                            {FILE_CHIPS[d]}
                          </span>
                        ))}
                      </span>
                    </span>
                    <span className="font-semibold">{formatCents(option.priceCents, option.currency)}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <section id="license-dialog-desc" className="mt-5">
              <h2 className="font-semibold">What you get with {selected.name}</h2>
              <dl className="mt-2 grid grid-cols-1 gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
                {selected.lines.map((line) => (
                  <div key={line.label} className="contents">
                    <dt className="text-gray-600">{line.label}</dt>
                    <dd className="mb-2 sm:mb-0">{line.value}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 text-sm">
                <Link
                  href={termsHref}
                  target="_blank"
                  rel="noopener"
                  onClick={() => trackEvent("License Full Terms View", { tier: selected.slug })}
                  className={`text-blue-700 underline underline-offset-4 ${focusRing}`}
                >
                  View full license<span className="sr-only"> (opens in a new tab)</span>
                </Link>
              </p>
            </section>

            {isLoggedIn && (
              <>
                <div className="mt-5">
                  <label htmlFor="legal_name" className="block text-sm font-medium">Legal name for the contract</label>
                  <input
                    id="legal_name"
                    name="legal_name"
                    autoComplete="name"
                    value={legalName}
                    onChange={(e) => setLegalName(e.target.value)}
                    required
                    minLength={2}
                    maxLength={100}
                    pattern={LEGAL_NAME_PATTERN}
                    aria-invalid={nameError ? true : undefined}
                    aria-describedby={nameError ? "legal_name-hint legal_name-error" : "legal_name-hint"}
                    className={`mt-1 min-h-11 w-full rounded border border-gray-400 px-3 py-2 ${focusRing}`}
                  />
                  <p id="legal_name-hint" className="mt-1 text-xs text-gray-600">
                    Printed on your license as the licensee. Use Latin letters, your real name or your
                    company&apos;s registered name.
                  </p>
                  {nameError && <p id="legal_name-error" className="mt-1 text-sm text-red-700">{nameError}</p>}
                </div>

                <div className="mt-4 flex items-start gap-2">
                  <input
                    type="checkbox"
                    id="agree"
                    name="agree"
                    value="yes"
                    checked={agreed}
                    onChange={(e) => setAgreed(e.target.checked)}
                    required
                    aria-invalid={agreeError ? true : undefined}
                    aria-describedby={agreeError ? "agree-error" : undefined}
                    className="mt-1 h-4 w-4 accent-blue-700"
                  />
                  <label htmlFor="agree" className="text-sm">
                    I have read and agree to the{" "}
                    <Link href={termsHref} target="_blank" rel="noopener" className={`text-blue-700 underline underline-offset-4 ${focusRing}`}>
                      {selected.name} license terms<span className="sr-only"> (opens in a new tab)</span>
                    </Link>
                  </label>
                </div>
                {agreeError && <p id="agree-error" className="mt-1 text-sm text-red-700">{agreeError}</p>}
              </>
            )}
          </div>

          <footer className="sticky bottom-0 border-t border-gray-200 bg-white px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div aria-live="polite" className="flex items-baseline justify-between">
              <span className="text-sm text-gray-600">Total</span>
              <span className="text-lg font-bold">{formatCents(selected.priceCents, selected.currency)}</span>
            </div>
            {isLoggedIn ? (
              <button
                type="submit"
                disabled={isPending}
                className={`mt-3 min-h-11 w-full rounded bg-blue-700 px-4 py-2 font-bold text-white hover:bg-blue-800 disabled:opacity-60 ${focusRing}`}
              >
                {isPending ? "Starting checkout…" : "Continue to payment"}
              </button>
            ) : (
              <Link
                href="/login"
                className={`mt-3 flex min-h-11 w-full items-center justify-center rounded bg-blue-700 px-4 py-2 font-bold text-white hover:bg-blue-800 ${focusRing}`}
              >
                Log in to buy
              </Link>
            )}
            {state?.error && <p role="alert" className="mt-2 text-sm text-red-700">{state.error}</p>}
            <p className="mt-2 text-xs text-gray-600">Secure payment by Stripe. Your contract is emailed after payment.</p>
          </footer>
        </form>
      </dialog>
    </>
  );
}
