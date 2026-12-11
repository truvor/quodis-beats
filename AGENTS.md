# Quodis Beats
Next.js 16 license store (App Router, strict TS, React Compiler), becoming a beat marketplace.
Contract generation is a separate FastAPI service: `truvor/contract-handler`.
Purchase -> contract flow: `docs/Sequence.jpg`

## Commands
`npm run dev` · `npm run lint` · `npx tsc --noEmit` · `npm run build`
No test suite yet. Done = lint, tsc, and build pass; state anything you couldn't verify.

## Conventions
* `"use client"` only when browser APIs, state, or effects are needed.
* Tailwind only; don't add CSS files (legacy CSS Modules in `app/components/item/` and `media/` are being phased out).
* Mutations go through Server Actions (`app/actions/`) or Route Handlers (`app/api/`); Supabase via `@/utils/supabase/server` (or `client` in client components).
* No `console.log`; report errors via Sentry.
* `lib/stripe.ts` is `server-only`. Never import it in client code.
* `proxy.ts` is the Next.js 16 request proxy (runs `updateSession` outside production).

## Boundaries
* Ask first: purchase/payment/webhook flow, payload sent to `contract-handler`, auth (`app/auth/`, `app/login/`), `proxy.ts`, Sentry config.
* Never: commit secrets or `.env*` files (except `.env.example`, which holds variable names only and must stay in sync with the code); hand-edit `package-lock.json`; use `@ts-ignore` / `eslint-disable`.