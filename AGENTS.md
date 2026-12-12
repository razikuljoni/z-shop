# AGENTS.md — Z Shop

Single-page Next.js 15 App Router storefront demo. React 19, TypeScript (strict), Tailwind v4, optional Google Gemini advisor. No database, no auth backend: all store state lives in React context and resets on reload. Being migrated to Prisma/Neon/Clerk phase by phase.

## Commands

```bash
pnpm install
pnpm dev              # http://localhost:3000
pnpm lint             # ESLint flat config; also runs during next build
pnpm typecheck        # tsc --noEmit
pnpm test             # Vitest unit tests (tests/unit)
pnpm test:e2e         # Playwright (tests/e2e); installs Chromium on first run
pnpm build            # typecheck + lint + production build
pnpm clean            # rm -rf .next
```

CI (`.github/workflows/ci.yml`) runs install → typecheck → lint → test → build, plus a Playwright job.

## Architecture

- `app/page.tsx` — the entire UI. `AppProvider` wraps `MainContent`; view switching is `viewMode` (`home | catalog | orders | analytics | seller`). All global modals/drawers render here.
- `context/useAppState.ts` (~600 lines) — every state value and action. `context/AppContext.tsx` exposes it through `useApp()`. Add global state/actions here; don't introduce a second store.
- `components/` — feature folders: `cart/`, `checkout/`, `admin/`, `navbar/`, `product/`.
- `hooks/` — `useCheckoutWizard` (4-step flow + 2FA), `useProductDetailState` (AI tabs), `use-mobile`.
- `types/ecommerce.ts` — canonical data model.
- `data/mockData.ts` — `INITIAL_PRODUCTS`, `INITIAL_ORDERS`, `INITIAL_USER`, `INITIAL_COUPONS`, `TRANSLATIONS`. All catalog/order data is mock; edits here, not to a DB.
- `app/api/gemini/advisor/route.ts` — only backend route. Accepts `{ action, query, product?, browsingHistory?, pastPurchases?, context? }`, returns `{ success, text, isFallback }`.
- `@/*` maps to the repo root (`tsconfig.json`); Vitest mirrors that alias in `vitest.config.mts`.

## Gotchas

- **pnpm trust policy is enforced.** `pnpm-workspace.yaml` sets `minimumReleaseAge` and `trustPolicy: no-downgrade`; some version bumps fail with `ERR_PNPM_TRUST_DOWNGRADE` (e.g. `undici-types`). Do not bypass or weaken it. `@types/node` is pinned at 20.x and triggers a harmless Vitest peer warning.
- **Gemini is optional in dev.** Without `GEMINI_API_KEY`, the route returns a simulated reply with `isFallback: true` (no error). The model string is hardcoded. Copy `.env.example` → `.env.local`.
- **Dark mode** is the `.dark` class on `<html>`, toggled inside `useAppState`; Tailwind v4 uses the `@custom-variant dark` line in `app/globals.css` (no `tailwind.config`, no custom tokens).
- **Remote images** are allowlisted to `picsum.photos` and `images.unsplash.com` in `next.config.ts`; add new hosts there.
- **Money is currently display-only floats** from mock data. Production phases require integer paisa; don't extend the demo money model.
- Deploy is Vercel via `vercel.json` (`pnpm build`). Do not set `output: 'standalone'` in `next.config.ts` — it previously caused production timeouts.
