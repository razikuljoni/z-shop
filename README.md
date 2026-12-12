# Z Shop

A demo single-store e-commerce storefront built with Next.js 15 (App Router), React 19, TypeScript, and Tailwind CSS v4.

This repository is a **front-end demo** with the real data layer under construction. The storefront still renders mock data from `data/mockData.ts` and keeps state in a React context that resets on reload. A Prisma schema and demo seed for Neon Postgres exist (Phase 1) but are not wired to the UI yet. The only runtime server route is the optional Gemini shopping advisor.

## Run locally

```bash
pnpm install
cp .env.example .env.local   # optional; the app runs without keys
pnpm dev                     # http://localhost:3000
```

## Scripts

| Command | Description |
|---|---|
| `pnpm dev` | Start the Next.js dev server |
| `pnpm build` | Production build (includes TypeScript checking) |
| `pnpm start` | Serve the production build |
| `pnpm lint` | Run ESLint (flat config) |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm test` | Run Vitest unit tests |
| `pnpm test:e2e` | Run Playwright end-to-end tests (installs Chromium on first run) |
| `pnpm db:migrate` | Create/apply Prisma migrations (dev database) |
| `pnpm db:deploy` | Apply existing migrations (CI/production) |
| `pnpm db:seed` | Insert labelled demo catalog/coupons |
| `pnpm db:reset` | Drop, re-migrate, and re-seed the dev database (**destructive**) |
| `pnpm clean` | Remove `.next` |

`postinstall` runs `prisma generate`; the generated client lives in `prisma/generated/` and is gitignored.

## Environment

Names only; never commit values. See `.env.example`.

- `DATABASE_URL` — Neon pooled Postgres URL used by the app at runtime.
- `DIRECT_URL` (or Neon's `DATABASE_URL_UNPOOLED`) — direct URL used by Prisma CLI for migrations.
- `GEMINI_API_KEY` — optional. Without it, `/api/gemini/advisor` returns a clearly simulated fallback response.
- `APP_URL`, `NEXT_PUBLIC_APP_URL` — application base URL.

## What the demo actually does

- Client-side catalog browsing, filtering, cart, wishlist, and checkout across mock products.
- Simulated login, 2FA, roles, notifications, order tracking, and seller/admin dashboards over mock data.
- Mock multi-currency conversion (display only, no real FX service).
- AI shopping advisor calling `POST /api/gemini/advisor`; falls back to canned text when no key is configured.

Nothing is persisted by the UI and no payment is processed. Ratings, reviews, and sales figures shown are demo seed data from `data/mockData.ts`, not real customer data. The Prisma seed creates categories, products, variants, and coupons only; it deliberately does not invent reviews, ratings, orders, or sales.

## Database setup

```bash
# .env.local: DATABASE_URL (pooled) + DIRECT_URL or DATABASE_URL_UNPOOLED
pnpm db:migrate
pnpm db:seed
```

All money columns are integer paisa. Helpers live in `lib/money.ts`; never use floating-point taka.

## Deploy

Vercel via `vercel.json` (`pnpm build`). Do not set `output: 'standalone'` in `next.config.ts`; it previously caused production timeouts on Vercel.

## License

MIT. See [LICENSE](LICENSE).
