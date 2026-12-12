# Z Shop

A demo single-store e-commerce storefront built with Next.js 15 (App Router), React 19, TypeScript, and Tailwind CSS v4.

This repository is currently a **front-end demo**. There is no database, authentication provider, or order backend: products, orders, users, reviews, and analytics come from mock data in `data/mockData.ts`, and all state lives in a React context that resets on page reload. The only server route is the optional Gemini-powered shopping advisor. Work is in progress to replace the demo with a real Prisma/Neon/Clerk store.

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
| `pnpm clean` | Remove `.next` |

## Environment

Names only; never commit values. See `.env.example`.

- `GEMINI_API_KEY` — optional. Without it, `/api/gemini/advisor` returns a clearly simulated fallback response.
- `APP_URL`, `NEXT_PUBLIC_APP_URL` — application base URL.

## What the demo actually does

- Client-side catalog browsing, filtering, cart, wishlist, and checkout across mock products.
- Simulated login, 2FA, roles, notifications, order tracking, and seller/admin dashboards over mock data.
- Mock multi-currency conversion (display only, no real FX service).
- AI shopping advisor calling `POST /api/gemini/advisor`; falls back to canned text when no key is configured.

Nothing is persisted and no payment is processed. Ratings, reviews, and sales figures shown are demo seed data from `data/mockData.ts`, not real customer data.

## Deploy

Vercel via `vercel.json` (`pnpm build`). Do not set `output: 'standalone'` in `next.config.ts`; it previously caused production timeouts on Vercel.

## License

MIT. See [LICENSE](LICENSE).
