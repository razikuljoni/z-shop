# AGENTS.md — Z Shop

Single-store Next.js 15 App Router e-commerce store. React 19, TypeScript (strict), Tailwind v4, Prisma 7 + Neon Postgres, Clerk auth, optional Google Gemini advisor. Catalog routes are server-rendered from the database, the account area is Clerk-backed with mirrored `User` rows, the cart is persisted per user with server-recomputed prices, checkout places real COD orders in one transaction, admins walk orders through confirm → ship → deliver, and delivered buyers can leave verified-purchase reviews, and admins edit products/variants/coupons. Transactional email exists but is inactive until Resend keys are set. SSLCommerz payments are implemented but inactive until store credentials are set; COD is the live path.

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
pnpm db:migrate       # prisma migrate dev
pnpm db:seed          # prisma db seed (demo catalog/coupons)
pnpm db:reset         # destructive; Prisma blocks AI agents, owner must run
pnpm db:studio        # prisma studio
```

`postinstall` runs `prisma generate` into `prisma/generated/` (gitignored).

CI (`.github/workflows/ci.yml`) runs install → typecheck → lint → test → build; the Playwright job starts a Postgres 17 service, runs `prisma migrate deploy` + `pnpm db:seed`, then `pnpm test:e2e`.

## Architecture

- **Live catalog routes** — `app/page.tsx` (home), `app/search`, `app/category/[slug]`, `app/products/[slug]`; all server components with `export const dynamic = 'force-dynamic'`.
- `components/store/` — the live catalog UI (`StoreHeader`, `StoreFooter`, `StoreHome`, `CatalogView`, `CatalogFilters`, `ProductCard`, `ProductGallery`, `VariantPicker`, `ReviewSection`). Edit these for storefront changes; the older `components/*` feature folders are legacy demo UI.
- `lib/catalog.ts` — raw SQL read layer: FTS + trigram search, category/price/rating/stock filters, facets, sort, pagination, product detail aggregates. `lib/catalog-params.ts` parses URL params (taka in URLs → paisa) and builds filter links.
- `lib/slug.ts` (`slugify`, `categoryPath`, `productPath`), `lib/site.ts` (canonical base URL), `lib/prisma.ts` (Neon adapter singleton), `lib/money.ts` (paisa helpers).
- `lib/cart.ts` + `lib/cart-pricing.ts` — database cart read/write and pure pricing/clamping. `app/cart/actions.ts` wraps them as server actions; `app/cart/page.tsx` is the only cart UI. `components/store/CartLink.tsx` is the server-rendered header badge. `pnpm check:cart` runs `scripts/cart-check.ts` against `DATABASE_URL`.
- `lib/orders.ts` + `lib/checkout-pricing.ts` — transactional COD order placement (stock guard, coupon, snapshot, cart clear) and pure delivery/coupon pricing. `app/checkout/actions.ts` is the server action; `app/checkout/page.tsx` and `app/checkout/success/page.tsx` are the UI. `pnpm check:checkout` runs `scripts/checkout-check.ts`.
- `lib/order-lifecycle.ts` + `lib/admin-orders.ts` — pure order transition table and transactional `transitionOrder` (status-guarded update, cancel restores stock/coupon, COD delivery marks PAID). `app/admin/orders/actions.ts#setOrderStatusAction` is the admin-guarded action; `/admin` renders orders + products. `pnpm check:orders` runs `scripts/order-lifecycle-check.ts`.
- `lib/reviews.ts` + `lib/review-input.ts` — verified-purchase reviews only: `createReview` re-checks ownership + `DELIVERED` + one-per-item server-side; `findReviewableItemId` powers the form; `setReviewVisible` is admin moderation. `app/reviews/actions.ts` is the submit action. `pnpm check:reviews` runs `scripts/review-check.ts`.
- `lib/admin-products.ts` + `lib/admin-coupons.ts` + `lib/admin-product-input.ts` — admin catalog writes (slug-stable product edits, SKU-unique variants, coupon CRUD). `app/admin/products/actions.ts` wraps them behind `requirePermission()`; `/admin/products/new` and `/admin/products/[id]/edit` are the UIs. `pnpm check:admin` runs `scripts/admin-catalog-check.ts`.
- `lib/wishlist.ts` + `app/wishlist/actions.ts` — persisted wishlist (toggle/list/count, ACTIVE-only adds). Hearts live in `ProductCard` (server `wishlistedIds` set) and on the product page via `WishlistToggle`; header badge is `WishlistLink`. `pnpm check:wishlist` runs `scripts/wishlist-check.ts`.
- `lib/returns.ts` + `lib/return-input.ts` — whole-order returns (`ReturnRequest`): customer requests on delivered orders, admin approve restores stock/coupon + COD REFUNDED, reject allows re-ask. Migration `20261212164443_add_returns` is hand-trimmed (Prisma diffs wants to alter the generated `searchVector`; never apply those statements). `pnpm check:returns` runs `scripts/return-check.ts`.
- `lib/email.ts` + `lib/order-notifications.ts` — Resend HTTP API email (no SDK), escaped templates, best-effort after-commit notifications for order placed/status/return decisions. No-op without `RESEND_API_KEY` + `EMAIL_FROM`. `pnpm check:email` runs `scripts/email-check.ts`.
- `lib/payments.ts` + `app/api/payments/sslcommerz/callback/route.ts` — SSLCommerz initiation + signed callback/IPN verification (md5 signature, validation API, amount match, idempotent PAID). Inactive without `SSLCOMMERZ_STORE_ID`/`SSLCOMMERZ_STORE_PASSWORD`; COD always available. `pnpm check:payments` runs `scripts/payments-check.ts`.
- `app/layout.tsx` — mounts `ClerkProvider` (only when both Clerk keys are set), `AppProvider`, `StoreHeader` (with the server-rendered `CartLink` passed as `cartSlot`), `StoreFooter`, and `AIAdvisorDrawer`. `AuthModal`, `CartDrawer`, and `CheckoutModal` are no longer mounted.
- `middleware.ts` — `clerkMiddleware()` when keys exist, pass-through otherwise so the public catalog runs without secrets.
- `lib/auth.ts` — `getCurrentUser()` (Clerk session → `User` upsert by `clerkId`, `cache`d per request), `requireAccountUser()` (redirect to `/sign-in`), `requirePermission()` (throws for actions; admin pages pass `{ page: true }` for a 404). `lib/roles.ts` maps `publicMetadata.role === "admin"` to `ADMIN`; never trust a client-supplied role.
- `app/sign-in`, `app/sign-up`, `app/account/*`, `app/admin/*` — Clerk UI, account pages, and the admin-only availability toggle.
- `context/useAppState.ts` (~600 lines) + `context/AppContext.tsx` — demo-only state (cart, wishlist, theme, currency) exposed via `useApp()`. Do not use it as catalog or identity truth.
- `data/mockData.ts` — legacy demo products/orders/user/coupons/translations; no longer the storefront catalog.
- `types/ecommerce.ts` — shapes used by the legacy demo components.
- `app/api/gemini/advisor/route.ts` — only API route. Accepts `{ action?, query?, productSlug? }`, loads live catalog context server-side (`lib/advisor.ts`), returns `{ success, text, isFallback, recommendations }`. Client-supplied product/review payloads are ignored.
- `app/sitemap.ts`, `app/robots.ts` — SEO generated from the live catalog.
- `@/*` maps to the repo root (`tsconfig.json`); Vitest mirrors that alias in `vitest.config.mts`.

## Database

- `prisma/schema.prisma` — Prisma 7 models (`User`, `Category`, `Product`, `Variant`, `Cart`, `CartItem`, `Coupon`, `Order`, `OrderItem`, `Review`, `WishlistItem`, `Address`). Money columns are integer paisa; order status enum is `PENDING_CONFIRMATION | CONFIRMED | SHIPPED | DELIVERED | CANCELLED | RETURNED`.
- `Product.searchVector` is a generated stored `tsvector` (title A, brand B, description C) plus a `pg_trgm` title index, added in migration `20261212144507_catalog_search`. It is not writable through Prisma; change the generated expression via a migration.
- `prisma.config.ts` — loads `.env.local`; CLI uses `DIRECT_URL` or Neon's `DATABASE_URL_UNPOOLED`; runtime uses pooled `DATABASE_URL` via `@prisma/adapter-neon` in `lib/prisma.ts`.
- `prisma/seed.ts` — demo catalog/coupons from `data/mockData.ts`. Deliberately seeds no reviews/ratings/orders/sales. Run twice safely (upserts).
- `lib/money.ts` — integer-paisa helpers (`toPaisa`, `formatBdt`, `percentOf`, `lineTotal`, `sumPaisa`). Use these; never add float money math.

## Gotchas

- **Two UI families.** `components/store/*` renders the live database-backed catalog; the older `components/*` folders (including `components/ProductCard.tsx`, `components/ProductDetailModal.tsx`, `components/ProductGrid.tsx`) belong to the legacy demo shell and are mostly unused. Don't edit the wrong card.
- **Catalog pages are `force-dynamic` on purpose.** They query Neon at request time so `pnpm build` works without a database. Don't remove the export unless you also make build-time DB access safe.
- **E2E needs a seeded database.** `pnpm test:e2e` starts `pnpm dev` against `DATABASE_URL`; locally run `pnpm db:deploy && pnpm db:seed` first. CI provides a Postgres service.
- **The advisor is DB-backed** (Phase 13): recommendations come from live catalog search with real slugs; the drawer must never reintroduce mock products or slugified-title links.
- **Prisma version is pinned to 7.9.1.** `prisma` `latest` is an 8.x RC and `7.10.1` has no trusted-publisher evidence, so `trustPolicy: no-downgrade` rejects both. Keep CLI, `@prisma/client`, and `@prisma/adapter-neon` on the same trusted version; do not bypass the policy.
- **Install scripts are allowlisted.** `pnpm-workspace.yaml` lists `@prisma/engines`, `prisma`, `esbuild` under `onlyBuiltDependencies`; new native deps need an entry or their postinstall will be skipped.
- **`prisma migrate reset` is blocked for AI agents** by Prisma's built-in guard. Ask the owner to run it; verify non-destructively with `migrate status` / `db seed` instead.
- **pnpm trust policy is enforced.** `pnpm-workspace.yaml` sets `minimumReleaseAge` and `trustPolicy: no-downgrade`; some version bumps fail with `ERR_PNPM_TRUST_DOWNGRADE`. Do not bypass or weaken it. `@types/node` is pinned at 20.x and triggers a harmless Vitest peer warning.
- **Gemini is optional in dev.** Without `GEMINI_API_KEY`, the route returns a simulated reply with `isFallback: true` (no error). The model string is hardcoded. Copy `.env.example` → `.env.local`.
- **Dark mode** is the `.dark` class on `<html>`, toggled inside `useAppState`; Tailwind v4 uses the `@custom-variant dark` line in `app/globals.css` (no `tailwind.config`, no custom tokens).
- **Remote images** are allowlisted to `picsum.photos` and `images.unsplash.com` in `next.config.ts`; add new hosts there.
- **Money:** DB catalog is integer paisa via `lib/money.ts`; the legacy drawers still hold display-only floats from mock data. Don't extend the mock money model or mix the two in new DB code.
- **Cart is server-truth.** Unit price is `product.basePrice + variant.priceDelta` read per request; stock and `ACTIVE` status are validated in `lib/cart.ts` on every add/update. Never accept a price or stock number from the client, and never compute cart totals in a client component. The cart needs a Clerk session (`/sign-in?redirect_url=/cart`); there is no guest cart.
- **Orders are transactional.** `placeOrder` re-validates stock/coupon inside one Prisma transaction, decrements with a `stock >= quantity` guard, snapshots lines/shipping, and clears the cart. Delivery tariffs live only in `lib/checkout-pricing.ts` (Inside Dhaka ৳60, Outside ৳120). Never trust client-sent totals, coupon discounts, or another user's address id.
- **Order lifecycle is forward-only.** Transitions live in `lib/order-lifecycle.ts` (`PENDING → CONFIRMED → SHIPPED → DELIVERED`, cancel only pre-shipment). `transitionOrder` guards on the expected current status so a double-submit cannot double-restore stock/coupon on cancel. COD goes `PAID` only at delivery.
- Deploy is Vercel via `vercel.json` (`pnpm build`). Do not set `output: 'standalone'` in `next.config.ts` — it previously caused production timeouts.
