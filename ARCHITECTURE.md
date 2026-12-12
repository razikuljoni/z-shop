# Z Shop — Architecture

This document describes what the repository actually contains today. The catalog read path (Phase 2) is server-rendered from Neon Postgres; transactional flows (cart, auth, checkout, orders, admin) are still demo UI.

## Runtime shape

```text
Browser
  app/layout.tsx
    AppProvider (context/AppContext.tsx → useAppState)   ← legacy demo state for drawers/modals
    StoreHeader / StoreFooter                            ← server components
    <main> app/page.tsx, app/search, app/category/[slug], app/products/[slug]
      lib/catalog-params.ts → lib/catalog.ts → lib/prisma.ts → Neon Postgres
    CartDrawer, CheckoutModal, AuthModal, AIAdvisorDrawer  ← client demo shells

Server
  app/api/gemini/advisor/route.ts   ← optional Gemini call with simulated fallback
  app/sitemap.ts, app/robots.ts     ← SEO generated from the live catalog
```

- Catalog pages are server components with `export const dynamic = 'force-dynamic'`; they query the database on every request.
- `app/page.tsx` renders `components/store/StoreHome.tsx`; it no longer switches SPA views.
- `context/useAppState.ts` still owns cart, wishlist, user/session, notifications, theme, currency, and the legacy order/admin dashboards. Those screens are demo-only and reset on reload.
- `app/layout.tsx` mounts the header, footer, and the legacy drawers (cart, checkout, auth, AI advisor) around every route.

## Catalog read path

1. `lib/catalog-params.ts` parses URL search params (`q`, `category`, `minPrice`, `maxPrice`, `rating`, `stock`, `sort`, `page`) into a typed `CatalogQuery`. Prices in URLs are taka; they are converted to paisa with `toPaisa`. Invalid values fall back to defaults, page numbers are capped, and `catalogHref` builds canonical filter links that omit defaults.
2. `lib/catalog.ts` runs two raw SQL queries in parallel:
   - **Page query** filters `status = 'ACTIVE'`, optional category slug, price bounds, in-stock, and minimum rating; sorts by relevance (`ts_rank`), price, newest, or rating; paginates at 12; and returns the total via `COUNT(*) OVER()`.
   - **Facet query** applies only the search text and status, then computes category counts, price bounds, and rating buckets in JavaScript so each facet respects the other active filters.
3. Product rows join `Category`, a visible-review aggregate (`AVG`, `COUNT`), and a variant stock sum. Prices remain base price + variant delta in paisa.
4. Product detail (`getProductDetail`) returns variants (price, stock, SKU), visible reviews with author names, a 1–5 star distribution, and only `ACTIVE` products.
5. `app/sitemap.ts` lists active categories and products; `app/robots.ts` disallows `/api/` and advertises the sitemap.

### Search

The `Product.searchVector` column is a stored generated `tsvector` weighting title (A), brand (B), and description (C). Migration `20261212144507_catalog_search` also enables `pg_trgm` and adds GIN indexes on the vector and on `title gin_trgm_ops`. A query matches when `searchVector @@ websearch_to_tsquery('english', q)` or `similarity(title, q) > 0.12`.

## Database

- Prisma 7 (`prisma/schema.prisma`) targets Neon Postgres. `prisma.config.ts` loads `.env.local` and points the CLI at the direct URL (`DIRECT_URL` or Neon's `DATABASE_URL_UNPOOLED`); runtime uses pooled `DATABASE_URL` through `@prisma/adapter-neon` in `lib/prisma.ts`.
- Models: `User`, `Category`, `Product`, `Variant`, `Cart`, `CartItem`, `Coupon`, `Order`, `OrderItem`, `Review`, `WishlistItem`, `Address`. `Order` carries `paymentMethod`, `paymentStatus`, `tranId`, `valId`; status is `PENDING_CONFIRMATION | CONFIRMED | SHIPPED | DELIVERED | CANCELLED | RETURNED`.
- Every money column is integer paisa; helpers are in `lib/money.ts`.
- `prisma/seed.ts` creates categories, products, variants, and coupons from the old mock shapes and labels them demo data. It intentionally seeds no reviews, ratings, orders, or sales figures.
- The generated client is written to `prisma/generated/` (gitignored) by `postinstall`.

## Legacy demo state

`types/ecommerce.ts` remains the shape used by the demo drawers and admin views (`Product` with `title`/`images`/`reviews`, `CartItem`, `Order`, `UserProfile`, `Coupon`, `PushNotification`). `data/mockData.ts` supplies `INITIAL_PRODUCTS`, `INITIAL_ORDERS`, `INITIAL_USER`, `INITIAL_COUPONS`, and translations. None of it is persisted, and its ratings/reviews are not rendered on catalog pages. The AI advisor still recommends from this mock catalog and links to real product URLs by slugifying the mock title.

## Gemini advisor API

`POST /api/gemini/advisor`

Request:

```json
{
  "action": "recommendations" | "review_summary" | "product_qa",
  "query": "string",
  "product": { "...": "optional product snapshot" },
  "browsingHistory": ["optional"],
  "pastPurchases": ["optional"],
  "context": { "optional": true }
}
```

Response: `{ "success": true, "text": "...", "isFallback": boolean }`.

Without `GEMINI_API_KEY`, or if the SDK call fails, the route returns a simulated response with `isFallback: true`. It never returns an error status, so the UI always has something to show.

## SEO

Every route exports metadata with a canonical URL and Open Graph data; the product page adds JSON-LD `Product`/`Offer` and includes `aggregateRating` only when the product has real database reviews. Search results are `noindex`.

## Styling and UI

- Tailwind CSS v4 via `@tailwindcss/postcss`; the only global CSS is `app/globals.css` with `@import "tailwindcss"` and a `.dark` custom variant. No `tailwind.config` file.
- Dark mode is a `dark` class on `<html>`, toggled by `useAppState`.
- Icons: `lucide-react`. Animation: `motion`. Charts: `recharts` (demo analytics only). Confetti: `canvas-confetti`.
- Remote images are allowlisted in `next.config.ts` to `picsum.photos` and `images.unsplash.com`.

## Quality gates

- `pnpm typecheck` — `tsc --noEmit`
- `pnpm lint` — ESLint flat config; also runs during `next build`
- `pnpm test` — Vitest unit tests in `tests/unit`
- `pnpm test:e2e` — Playwright tests in `tests/e2e` against a seeded database
- GitHub Actions runs typecheck, lint, unit tests, and build, plus a Playwright job with a Postgres service that runs `prisma migrate deploy` and the demo seed.

## Known limitations

- Cart, wishlist, auth, checkout, order lifecycle, payments, email, and admin mutations are not implemented against the database.
- Catalog is read-only; there is no admin product editor.
- No real sessions or roles; `context/useAppState.ts` simulates them.
- Reviews are read-only and empty until Phase 7; the catalog shows no invented ratings.
- Multi-currency in the legacy demo is display-only with fixed rates.
- Single store, single seller; no multi-vendor marketplace.
