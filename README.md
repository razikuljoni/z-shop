# Z Shop

A single-store e-commerce storefront built with Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Prisma 7, and Neon Postgres.

The catalog read path is real: the home page, category pages, product pages, and search all render from the database. Authentication and the account area use Clerk with mirrored `User` rows in Postgres. The cart is persisted per user in Postgres and every price is recomputed on the server from the live catalog. Checkout places a real cash-on-delivery order (`PENDING_CONFIRMATION`, stock decremented, cart cleared) in one transaction, admins walk orders through confirm → ship → deliver (cancel restores stock/coupon; delivery marks COD paid), customers can review delivered items, and admins can create/edit products, variants, and coupons. Wishlists persist per user in Postgres. Transactional email (Resend) notifies customers on order placement, status changes, and return decisions — a safe no-op until `RESEND_API_KEY` + `EMAIL_FROM` are set. SSLCommerz online payments are code-complete but inactive until store credentials are set (COD remains the fallback). Delivered orders can be returned: customers request, admins approve (stock restored, COD refunded) or reject. Migrating those flows is planned phase by phase.

## Run locally

```bash
pnpm install
cp .env.example .env.local   # fill DATABASE_URL and DIRECT_URL
pnpm db:migrate              # or pnpm db:deploy on an existing database
pnpm db:seed                 # labelled demo catalog and coupons
pnpm dev                     # http://localhost:3000
```

## Scripts

| Command | Description |
|---|---|
| `pnpm dev` | Start the Next.js dev server |
| `pnpm build` | Production build (TypeScript + lint + compile) |
| `pnpm start` | Serve the production build |
| `pnpm lint` | Run ESLint (flat config) |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm test` | Run Vitest unit tests |
| `pnpm test:e2e` | Run Playwright end-to-end tests (needs a seeded database) |
| `pnpm db:migrate` | Create/apply Prisma migrations (dev database) |
| `pnpm db:deploy` | Apply existing migrations (CI/production) |
| `pnpm db:seed` | Insert labelled demo catalog/coupons; safe to run twice |
| `pnpm check:cart` | Exercise the cart read/write layer against `DATABASE_URL` (creates and deletes a temp user) |
| `pnpm check:checkout` | Exercise order placement against `DATABASE_URL` (temp user/coupon, restores stock) |
| `pnpm check:orders` | Exercise admin order transitions against `DATABASE_URL` (temp user/coupon, restores stock) |
| `pnpm check:reviews` | Exercise verified-purchase reviews against `DATABASE_URL` (temp users, restores stock) |
| `pnpm check:admin` | Exercise admin product/variant/coupon writes against `DATABASE_URL` (temp records, deletes them) |
| `pnpm check:wishlist` | Exercise wishlist toggle/load against `DATABASE_URL` (temp users/draft, deletes them) |
| `pnpm check:returns` | Exercise return request/approve/reject against `DATABASE_URL` (temp users, restores stock) |
| `pnpm check:email` | Verify email builders/escaping; sends a test only when Resend is configured and `EMAIL_CHECK_TO` is set |
| `pnpm check:payments` | Exercise SSLCommerz callback verification against `DATABASE_URL` (stub validator, temp records) |
| `pnpm db:reset` | Drop, re-migrate, and re-seed the dev database (**destructive**) |
| `pnpm clean` | Remove `.next` |

`postinstall` runs `prisma generate`; the generated client lives in `prisma/generated/` and is gitignored.

## Environment

Names only; never commit values. See `.env.example`.

- `DATABASE_URL` — Neon pooled Postgres URL used by the app at runtime.
- `DIRECT_URL` (or Neon's `DATABASE_URL_UNPOOLED`) — direct URL used by Prisma CLI for migrations.
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` — Clerk application keys. Without them the public catalog still runs, but account and admin routes stay closed.
- `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, `SSLCOMMERZ_SANDBOX` — optional online payments; without them checkout is COD-only.
- `GEMINI_API_KEY` — optional. Without it, `/api/gemini/advisor` returns a deterministic fallback built from live catalog search results (no invented products).
- `APP_URL`, `NEXT_PUBLIC_APP_URL` — application base URL used for canonical URLs and the sitemap.

## Routes

| Route | Source |
|---|---|
| `/` | Categories and newest products from Postgres |
| `/category/[slug]` | Filtered catalog for one category |
| `/products/[slug]` | Product detail, variants, stock, reviews (empty until reviews exist) |
| `/search` | Full-text + trigram search with facets, sorting, pagination |
| `/cart` | Signed-in cart: quantities, per-line stock checks, server-computed subtotal |
| `/checkout`, `/checkout/success` | COD checkout (saved or new address, coupon, note) and order confirmation |
| `/sign-in`, `/sign-up` | Clerk sign-in and sign-up |
| `/account`, `/account/addresses`, `/account/orders` | Signed-in profile, saved addresses, order history with breakdowns |
| `/admin`, `/admin/products/new`, `/admin/products/[id]/edit` | Admin-only orders, reviews, coupons, product/variant editors; non-admins get 404 |
| `/sitemap.xml`, `/robots.txt` | Generated from the live catalog / static rules |
| `POST /api/gemini/advisor` | Z-Genie advisor over the live catalog; DB-grounded fallback without a Gemini key |

Search uses a generated Postgres `tsvector` column (title, brand, description) with a GIN index plus a `pg_trgm` title index for typos and partial matches.

## Authentication

- Clerk owns sign-in, sign-up, passwords, and sessions. On each signed-in request, `lib/auth.ts` resolves the Clerk user and upserts the matching `User` row in Postgres by `clerkId`.
- Roles are read from Clerk `publicMetadata.role` on the server; the literal value `admin` maps to `ADMIN`. Set it in the Clerk dashboard for the owner account. Client-supplied roles are never trusted.
- Account pages call `requireAccountUser()`; admin pages and server actions call `requirePermission()` (pages pass `{ page: true }` for a 404; actions throw). A signed-out visitor is sent to `/sign-in`; a signed-in non-admin gets 404 on `/admin`, and admin actions throw before touching data.
- Adding both Clerk keys is required for auth. CI e2e runs without them (public catalog tests only); set GitHub Actions secrets to exercise auth in CI, and set the same keys in Vercel.

## Cart

- The cart lives in Postgres (`Cart` → `CartItem`), one per user. It requires a Clerk session; signed-out visitors are sent to `/sign-in?redirect_url=/cart`.
- `lib/cart.ts` reads and writes it. Unit price is always `product.basePrice + variant.priceDelta` read at request time, so a stale stored price is impossible; `lib/cart-pricing.ts` clamps quantity to live stock and to 10 per line.
- Stock and availability are validated on the server for every add and update. A line whose product went `DRAFT` or whose stock dropped below the stored quantity is flagged on the cart page instead of silently disappearing.
- The header count is server-rendered from the database, and mutations are server actions that revalidate the cart page and layout.
- The old demo `CartDrawer` / `CheckoutModal` are no longer mounted.

## Checkout

- `/checkout` requires a Clerk session. It lists saved addresses (with the delivery charge for each zone) or accepts new delivery details, an optional coupon code, and a note.
- `lib/orders.ts#placeOrder` runs one Prisma transaction: it re-validates every cart line against live stock and `ACTIVE` status, checks coupon eligibility (`lib/checkout-pricing.ts`), decrements variant stock atomically (`stock >= quantity` guard), snapshots lines and shipping onto an `Order` (`PENDING_CONFIRMATION`, `COD`, `UNPAID`, order number `ZS-YYYYMMDD-XXXXXX`), increments coupon usage, and clears the cart. Any failure leaves cart and stock untouched.
- Delivery is a flat business constant in `lib/checkout-pricing.ts`: Inside Dhaka ৳60, Outside Dhaka ৳120. Discounts never exceed the subtotal.
- On success you land on `/checkout/success?number=…`; the order also appears under `/account/orders` with its full breakdown. No payment is taken — confirmation is by phone.
- `pnpm check:checkout` (`scripts/checkout-check.ts`) exercises this against `DATABASE_URL` with a temp user/coupon it deletes and restores stock.

## Admin orders

- `/admin` (admin role only; everyone else gets 404) lists recent orders with customer, items, total, payment status, and only the valid next actions for the current status.
- Transitions live in `lib/order-lifecycle.ts`: `PENDING_CONFIRMATION → CONFIRMED → SHIPPED → DELIVERED`, with `CANCELLED` allowed only before shipment. `DELIVERED`/`CANCELLED` are terminal in this phase.
- `lib/admin-orders.ts#transitionOrder` applies a move in one transaction guarded by the expected current status, so double-submits cannot double-apply. Cancelling restores variant stock and releases the coupon use; delivering a COD order marks it `PAID`.
- `pnpm check:orders` (`scripts/order-lifecycle-check.ts`) exercises the matrix against `DATABASE_URL`, including no-double-restore on re-cancel.

## Reviews

- Only a signed-in customer with a **delivered** order item can review it, once per item (`lib/reviews.ts` re-checks ownership, delivery, and prior review server-side; `orderItemId` is unique). Rating 1–5, optional title, body 3–2000 chars (`lib/review-input.ts`).
- The form appears on the product page when eligible and via “Review this item” on `/account/orders`. Reviews are visible immediately, feed the rating aggregates (visible only), and admins can hide/unhide them from `/admin`.
- `pnpm check:reviews` (`scripts/review-check.ts`) exercises eligibility, duplicates, cross-user rejection, and moderation against `DATABASE_URL`, then cleans up.

## Admin catalog

- `/admin` (admin only) lists orders, reviews, products, and coupons. “New product” and per-product Edit open `/admin/products/new` and `/admin/products/[id]/edit`.
- Products: title/brand/category/prices (taka in forms → paisa server-side)/description/images/features/status. Slugs are generated from the title at creation and never change on rename. Duplicate SKUs are rejected.
- Variants: add, edit (name/SKU/price delta/stock), delete. Deleting removes cart lines; order snapshots survive.
- Coupons: create (percent or fixed, min subtotal, max uses, expiry), activate/deactivate, delete (orders keep their snapshot).
- Every admin write calls `requirePermission()` first. `pnpm check:admin` (`scripts/admin-catalog-check.ts`) exercises the libraries against `DATABASE_URL` and deletes its temp records.

## Data truth

- Catalog prices, images, and stock come from the Prisma seed or admin data, not from `data/mockData.ts`.
- The seed creates categories, products, variants, and coupons and labels them demo data. It deliberately invents no reviews, ratings, orders, or sales; product pages show an empty reviews state until real reviews exist.
- - Wishlist lives in Postgres (`WishlistItem`, unique per user+product), toggled from product cards and the product page; signed-out hearts bounce to sign-in and return. `/account/wishlist` lists saved products with live price/stock and flags drafts as unavailable.
- Returns: only `DELIVERED` orders owned by the customer can be return-requested (one pending at a time, reason required). Admin approval flips the order to `RETURNED`, restores stock, releases any coupon use, and marks collected COD `REFUNDED`; rejection leaves the order delivered and the customer may ask again. See `ReturnRequest` in the schema.
- Email: `lib/email.ts` talks to the Resend HTTP API directly (no SDK). `lib/order-notifications.ts` sends after transactions commit (order placed, admin status change, return decision) and never throws — email failure can never break checkout or admin actions. User data is HTML-escaped in templates. Owner action: set `RESEND_API_KEY` + `EMAIL_FROM` (domain verified in Resend) in `.env.local`/Vercel to enable.
- Payments: checkout offers COD and (only when `SSLCOMMERZ_STORE_ID`/`SSLCOMMERZ_STORE_PASSWORD` are set) SSLCommerz. Online orders are placed `PENDING` with `tranId = orderNumber`, the browser is redirected to the gateway, and the callback/IPN endpoint (`POST /api/payments/sslcommerz/callback`) verifies the md5 signature + gateway validation API + amount before marking `PAID` (idempotent). Failed/cancelled payments leave the order unconfirmed for admin follow-up. Owner action: sandbox credentials from SSLCommerz, `SSLCOMMERZ_SANDBOX` flag, and publicly reachable callback URLs (Vercel).
All database money columns are integer paisa. Helpers live in `lib/money.ts`; never use floating-point taka.
- Cart lines, totals, orders, and reviews are database-backed and recomputed server-side. Seller analytics and the legacy demo shell still display mock data and fixed display-only currency conversion.
- `data/mockData.ts` no longer backs the cart, identity, or advisor; it is only the legacy demo shell. The advisor searches the live catalog server-side and attaches real product recommendations.

## Tests

```bash
pnpm test        # unit tests, no database needed
pnpm test:e2e    # Playwright; starts `pnpm dev` against DATABASE_URL
```

CI runs typecheck, lint, unit tests, and build, then a Playwright job against a seeded Postgres service.

## Deploy

Vercel via `vercel.json` (`pnpm build`). Set the Neon, Clerk, Gemini, and app-URL variables in Vercel. Do not set `output: 'standalone'` in `next.config.ts`; it previously caused production timeouts on Vercel.

## License

MIT. See [LICENSE](LICENSE).
