# Z Shop — Architecture

This document describes what the repository actually contains today. The catalog read path (Phase 2) is server-rendered from Neon Postgres, authentication (Phase 3) is Clerk with mirrored `User` rows, the cart (Phase 4) is persisted per user, checkout (Phase 5) places real COD orders, admin (Phase 6) walks orders through their lifecycle, reviews (Phase 7) let delivered buyers rate items, and admin (Phase 8) edits products, variants, and coupons. wishlist (Phase 9) persists per user. Payments beyond COD (SSLCommerz) are implemented but inactive until store credentials exist.

## Runtime shape

```text
Browser
  app/layout.tsx
    ClerkProvider (only when both Clerk keys are set)     ← sessions, sign-in, sign-up
    AppProvider (context/AppContext.tsx → useAppState)   ← legacy demo state for drawers/modals
    StoreHeader / StoreFooter                            ← header reads account state
    <main> app/page.tsx, app/search, app/category/[slug], app/products/[slug], app/cart
      lib/catalog-params.ts → lib/catalog.ts → lib/prisma.ts → Neon Postgres
      lib/cart.ts → lib/cart-pricing.ts → lib/money.ts        ← server-priced cart
    AIAdvisorDrawer                                       ← client demo shell

Server
  middleware.ts                     ← clerkMiddleware (pass-through without keys)
  lib/auth.ts                       ← getCurrentUser / requireAccountUser / requirePermission
  app/account/*, app/admin/*        ← Clerk-guarded pages and server actions
  app/cart/actions.ts               ← cart server actions
  app/api/gemini/advisor/route.ts   ← optional Gemini call with simulated fallback
  app/sitemap.ts, app/robots.ts     ← SEO generated from the live catalog
```

- Catalog pages are server components with `export const dynamic = 'force-dynamic'`; they query the database on every request.
- `app/page.tsx` renders `components/store/StoreHome.tsx`; it no longer switches SPA views.
- `context/useAppState.ts` still owns cart, wishlist, notifications, theme, currency, and the legacy order/admin dashboards. Those screens are demo-only and reset on reload. Its demo `user` is no longer rendered by the header.
- `app/layout.tsx` mounts the header, footer, and the AI advisor drawer around every route. `AuthModal`, `CartDrawer`, and `CheckoutModal` are no longer mounted; the header's cart link is the server-rendered `CartLink`.

## Authentication

1. `middleware.ts` runs `clerkMiddleware()` when both Clerk keys exist, otherwise a pass-through so the public catalog still builds and runs without secrets.
2. `lib/auth.ts` `getCurrentUser()` reads the Clerk session (`auth()` + `currentUser()`), derives `role` from `publicMetadata.role` (`lib/roles.ts`: only the literal `admin` counts), and upserts the `User` row by `clerkId`. The result is wrapped in React `cache` so a layout and page share one lookup per request.
3. `requireAccountUser()` redirects signed-out visitors to `/sign-in`; `requirePermission()` throws before any mutation runs. `/admin` returns 404 for signed-in non-admins instead of revealing the route.
4. `/sign-in` and `/sign-up` render Clerk's components; when keys are missing they show a configuration message rather than crashing.
5. Changing a role in Clerk takes effect on the next request — no re-login and no client-supplied role.

## Cart

1. `app/cart/page.tsx` requires a session (`redirect('/sign-in?redirect_url=/cart')`) and renders `loadCart(user.id)`.
2. `lib/cart.ts` owns every read and write: `loadCart`, `countCartItems`, `addItem`, `setQuantity`, `removeItem`, `clearCart`. All mutations take `userId` from the server session, and item updates filter by `cart: { userId }`, so one user cannot touch another's lines.
3. Unit price is `product.basePrice + variant.priceDelta`, read on every request. Stock and `ACTIVE` status are checked server-side on add and on quantity change; quantities are clamped by `lib/cart-pricing.ts` (`clampQuantity`, cap 10 per line).
4. Lines that became unavailable or exceed current stock are surfaced as `issue: 'unavailable' | 'over-stock'` on the cart page rather than removed silently.
5. `app/cart/actions.ts` wraps the library in server actions, revalidating `/cart` and the layout so the header badge and the page agree. The header badge (`components/store/CartLink.tsx`) is a server component, passed into the client `StoreHeader` as `cartSlot`.
6. `scripts/cart-check.ts` (`pnpm check:cart`) exercises the layer against `DATABASE_URL`: merge, clamp, price, ownership, and sold-out rejection, using a temporary user it deletes.

## Checkout

1. `app/checkout/page.tsx` requires a session and offers saved addresses (each labelled with its zone delivery charge) plus optional new-address fields, a coupon code, and a note. Lines with cart issues block submission.
2. `app/checkout/actions.ts` validates inline address input server-side, then calls `lib/orders.ts#placeOrder`.
3. `placeOrder` runs one Prisma transaction: re-validate every line (`ACTIVE`, quantity ≤ stock), resolve the shipping snapshot (saved address must belong to the user, else default address, else inline), validate the coupon via `lib/checkout-pricing.ts` (`couponEligibility`/`couponDiscount`, discount capped at subtotal), decrement stock with an atomic `stock >= quantity` guard per variant, create the `Order` + snapshotted `OrderItem`s (`COD`, `UNPAID`, `PENDING_CONFIRMATION`, `ZS-YYYYMMDD-XXXXXX`), increment coupon usage, and clear the cart. Any failure aborts with cart and stock untouched.
4. Delivery tariffs are flat constants in `lib/checkout-pricing.ts` (Inside Dhaka ৳60, Outside ৳120).
5. Success redirects to `/checkout/success?number=…` (ownership-checked); orders render with full breakdowns at `/account/orders`.
6. `scripts/checkout-check.ts` (`pnpm check:checkout`) exercises placement against `DATABASE_URL` with a temp user/coupon, then deletes them and restores stock.

## Admin orders

1. `/admin` is admin-role only (others 404) and lists recent orders plus products in one page.
2. `lib/order-lifecycle.ts` is the pure transition table: `PENDING_CONFIRMATION → CONFIRMED → SHIPPED → DELIVERED`, `CANCELLED` only pre-shipment, terminal states have no exits. COD delivery sets `paymentStatus = PAID`.
3. `lib/admin-orders.ts#transitionOrder` runs in a transaction and guards the update with the expected current status, so the same move cannot apply twice. Cancellation restores variant stock and releases the coupon use exactly once.
4. `app/admin/orders/actions.ts#setOrderStatusAction` calls `requirePermission()` first, then the library; failures redirect to `/admin?error=…`.
5. `scripts/order-lifecycle-check.ts` (`pnpm check:orders`) exercises the matrix against `DATABASE_URL`.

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

`types/ecommerce.ts` remains the shape used by the demo drawers and admin views (`Product` with `title`/`images`/`reviews`, `CartItem`, `Order`, `UserProfile`, `Coupon`, `PushNotification`). `data/mockData.ts` supplies `INITIAL_PRODUCTS`, `INITIAL_ORDERS`, `INITIAL_USER`, `INITIAL_COUPONS`, and translations. None of it is persisted, and its ratings/reviews are not rendered on catalog pages. Real signed-in identity never comes from this file.

## Gemini advisor API

`POST /api/gemini/advisor` — request `{ action?, query?, productSlug? }`, response `{ success, text, isFallback, recommendations }`.

1. The route ignores any client-supplied product/review payloads. For `product_qa`/`review_summary` it loads `getProductDetail(productSlug)` server-side (visible reviews only); otherwise it runs the live catalog search for the query.
2. The LLM prompt (`lib/advisor.ts` context builders) contains only those live rows, with instructions to recommend exact titles and never invent specs/ratings. Recommendations in the response are computed server-side from the same rows.
3. Without `GEMINI_API_KEY` (or on API error) the fallback lists the actual search results — the old hard-coded mock recommendations and invented percentages are gone.
4. The drawer (`AIAdvisorDrawer`) renders `response.recommendations` directly (real slugs, BDT prices); demo context no longer supplies products, identity, or cart state to it.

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

## Reviews

1. `lib/review-input.ts` holds the pure input rules (rating 1-5 integer, title <= 120, body 3-2000 chars trimmed).
2. `lib/reviews.ts#createReview` re-verifies eligibility server-side: the order item must belong to the caller, its order must be `DELIVERED`, and it must not already have a review (schema `orderItemId @unique` backstops races).
3. `findReviewableItemId` powers the product-page form; `/account/orders` links delivered unreviewed items to it. Submission goes through `app/reviews/actions.ts` (`requireAccountUser`) and redirects back to `/products/[slug]#reviews`.
4. Catalog aggregates already counted only `isVisible` reviews, so new reviews flow into ratings/distribution with no query changes. Admins hide/unhide via `setReviewVisible` from `/admin` (`requirePermission` in the action).
5. `scripts/review-check.ts` (`pnpm check:reviews`) exercises eligibility/duplicates/moderation against `DATABASE_URL`.

## Admin catalog

1. `/admin/products/new` and `/admin/products/[id]/edit` are admin-only (others 404) and share `components/admin/ProductForm.tsx`; prices are entered in taka and converted to paisa in `app/admin/products/actions.ts` via `lib/admin-product-input.ts`.
2. `lib/admin-products.ts` owns writes: slug generated from title at create (stable across renames), SKU uniqueness enforced, variant add/edit/delete scoped by product. Deleting a variant cascades cart lines; order snapshots survive via FK set-null.
3. Coupons live in `lib/admin-coupons.ts` (create with percent/fixed validation, activate/deactivate, delete with snapshot-safe FK).
4. Every action calls `requirePermission()` before any write; failures redirect back with `?error=`.
5. `scripts/admin-catalog-check.ts` (`pnpm check:admin`) exercises the libraries against `DATABASE_URL`.

## Wishlist

1. `lib/wishlist.ts` owns reads/writes: toggle (only `ACTIVE` products can be added), owner-scoped remove, counts, id sets for cards, and the account-page list with live price/stock/rating.
2. Hearts render on product cards (home/category/search via a `wishlistedIds` set from the server page) and as a labelled toggle on the product page. The card root is a `div` with the toggle as a sibling overlay, never nested inside the link.
3. `app/wishlist/actions.ts` sends signed-out visitors to sign-in with `redirect_url` back to the referer path; signed-in toggles revalidate the layout so header/card/page agree.
4. Header badge is the server-rendered `WishlistLink` next to the cart slot; `/account/wishlist` shows drafts as unavailable instead of hiding them silently.
5. `scripts/wishlist-check.ts` (`pnpm check:wishlist`) exercises toggle/load/cross-user/draft rejection against `DATABASE_URL`.

## Returns

1. `ReturnRequest` (migration `20261212164443_add_returns`): whole-order returns with `PENDING | APPROVED | REJECTED`. Note that migration was hand-trimmed: Prisma's generated diff wanted to `DROP DEFAULT`/indexes on the generated `searchVector` column (drift), and the custom enum creation is duplicate-safe.
2. `lib/returns.ts#requestReturn` requires the caller's own `DELIVERED` order, a reason (`lib/return-input.ts`, 3-500 chars), and no other pending request. Customers act from `/account/orders`.
3. `approveReturn` runs one transaction guarded on request `PENDING` + order `DELIVERED`: order -> `RETURNED`, stock restored, coupon use released, COD `PAID` -> `REFUNDED`. `rejectReturn` leaves the order untouched and allows a fresh request.
4. Admins approve/reject from `/admin` (`requirePermission` first); the normal forward-only transition table still has no exits from `DELIVERED`.
5. `scripts/return-check.ts` (`pnpm check:returns`) exercises the whole loop against `DATABASE_URL`.

## Email notifications

1. `lib/email.ts` posts to `https://api.resend.com/emails` with fetch (no SDK). `emailConfigured()` requires `RESEND_API_KEY` and `EMAIL_FROM`/`RESEND_FROM`; otherwise `sendEmail` returns `not-configured` without any network call.
2. Builders (`buildOrderPlacedEmail`, `buildOrderStatusEmail`) produce text + HTML with all user-supplied strings escaped (`escapeHtml`) — item titles and names are attacker-controlled.
3. `lib/order-notifications.ts` loads the order after commit and is called from checkout placement, admin status transitions, and return decisions. Every notify path catches and logs; email can never fail an order flow.
4. `scripts/email-check.ts` (`pnpm check:email`) verifies builders/escaping locally and only sends a real mail when configured and `EMAIL_CHECK_TO` is set.

## Payments (SSLCommerz)

1. `lib/payments.ts` is fail-safe: without store credentials the checkout hides the online option and initiation is refused server-side.
2. `placeOrder(paymentMethod=SSLCOMMERZ)` creates the order `PENDING` with `tranId = orderNumber` (stock/coupon/cart handled exactly like COD), then the checkout action initiates and redirects to the gateway.
3. `POST /api/payments/sslcommerz/callback` handles browser returns and IPN: md5 `verify_sign` check, validation-API call, tran/amount/currency match, then idempotent `PAID` (+ `valId`/`paidAt`) or `FAILED`. Amounts cross the boundary via integer-paisa `paisaToTakaString`.
4. Approved returns now refund any collected payment (COD cash or online), not just COD.
5. `scripts/payments-check.ts` (`pnpm check:payments`) exercises signature/amount/idempotency against `DATABASE_URL` with a stub validator — no real gateway call, no credentials needed.

## Known limitations

- Email is implemented but inactive until Resend keys + a verified sending domain are configured. SSLCommerz is implemented but inactive until store credentials are set.
- Checkout requires a signed-in Clerk user and a deliverable cart; there is no guest checkout.
- The cart requires a signed-in Clerk user; there is no guest cart or login-time merge.
- Admin can move orders forward, toggle product availability, edit products/variants/coupons, and moderate reviews; delivered orders cannot be returned through the UI yet.
- Roles come from Clerk `publicMetadata.role`; the demo context has no roles.
- Reviews require a delivered order item (one per item); helpful voting is not tracked, so `helpfulCount` stays 0. The catalog shows no invented ratings.
- Multi-currency in the legacy demo is display-only with fixed rates.
- Single store, single seller; no multi-vendor marketplace.
