# Z Shop — Architecture (current demo)

This document describes what the repository actually contains today. The storefront is still a client-side demo; Phase 1 adds a real Postgres schema and seed that the UI does not read yet.

## Runtime shape

```text
Browser
  app/page.tsx ('use client')
    AppProvider (context/AppContext.tsx)
      useAppState (context/useAppState.ts)  ← all UI state
        data/mockData.ts                    ← demo products, orders, user, reviews, translations
    components/*                            ← storefront, drawers, modals, admin/seller views

Server
  app/api/gemini/advisor/route.ts           ← POST only, optional Gemini call
  prisma/schema.prisma + prisma/seed.ts     ← Neon Postgres schema + demo seed (not read by UI yet)
```

- `app/page.tsx` is the only page. It renders every view and switches on `viewMode` (`home`, `catalog`, `orders`, `analytics`, `seller`).
- `context/useAppState.ts` owns products, cart, saved items, wishlist, orders, user/roles, 2FA, notifications, language, currency, theme, and computed totals.
- `context/AppContext.tsx` exposes that state through `useApp()`.
- There is no persistence layer. Reloading resets state to `INITIAL_*` constants.
- `app/layout.tsx` only loads global CSS and metadata.

## Data model

`types/ecommerce.ts` is the source of truth. Key shapes:

- `Product`: `id`, `slug`-like `id` usage, `title`, `brand`, `category`, `price`, `originalPrice`, `rating`, `reviewCount`, `stock`, `images`, `description`, `features`, `specifications`, `reviews`, optional `variants`.
- `ProductVariant`: `id`, `name`, `priceDelta`, `stock`, `attributes`, optional `image`.
- `CartItem`: a product snapshot plus `quantity`, optional variant and gift fields.
- `Order`: `id`, `date`, `items`, `totalAmount`, `status` (`Pending` | `Processing` | `Shipped` | `Delivered`), address, tracking fields.
- `UserProfile`: `id`, `name`, `email`, `role` (`customer` | `seller` | `admin`), `twoFactorEnabled`, currency preference.
- `Coupon`, `PushNotification`, `ShippingAddress`, `SupportedCurrency`, `SupportedLanguage`.

All money is plain numbers in the demo. The planned production schema switches to integer paisa; do not build new features on floating-point money.

## Database (Phase 1)

- Prisma 7 (`prisma/schema.prisma`) targets Neon Postgres. `prisma.config.ts` loads `.env.local` and points the CLI at the direct URL (`DIRECT_URL` or Neon's `DATABASE_URL_UNPOOLED`); runtime uses pooled `DATABASE_URL` through `@prisma/adapter-neon` in `lib/prisma.ts`.
- Models: `User`, `Category`, `Product`, `Variant`, `Cart`, `CartItem`, `Coupon`, `Order`, `OrderItem`, `Review`, `WishlistItem`, `Address`. `Order` carries `paymentMethod`, `paymentStatus`, `tranId`, `valId`; status is `PENDING_CONFIRMATION | CONFIRMED | SHIPPED | DELIVERED | CANCELLED | RETURNED`.
- Every money column is integer paisa; helpers are in `lib/money.ts`.
- `prisma/seed.ts` creates categories, products, variants, and coupons from the old mock shapes and labels them demo data. It intentionally seeds no reviews, ratings, orders, or sales figures.
- The generated client is written to `prisma/generated/` (gitignored) by `postinstall`.
- The storefront and API routes do not query the database yet; that starts in Phase 2.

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

## Styling and UI

- Tailwind CSS v4 via `@tailwindcss/postcss`; the only global CSS is `app/globals.css` with `@import "tailwindcss"` and a `.dark` custom variant. No `tailwind.config` file.
- Dark mode is a `dark` class on `<html>`, toggled by `useAppState`.
- Icons: `lucide-react`. Animation: `motion`. Charts: `recharts` (demo analytics only). Confetti: `canvas-confetti`.
- Remote images are allowlisted in `next.config.ts` to `picsum.photos` and `images.unsplash.com`.

## Quality gates

- `pnpm typecheck` — `tsc --noEmit`
- `pnpm lint` — ESLint flat config; also runs during `next build`
- `pnpm test` — Vitest unit tests in `tests/unit`
- `pnpm test:e2e` — Playwright tests in `tests/e2e`
- GitHub Actions runs all of the above on pushes and pull requests.

## Known limitations

- The storefront is not wired to the database yet; catalog/session behavior is still mock data.
- No real auth, order lifecycle, payments, or email.
- Admin/seller analytics, order tracking, reviews, and ratings are simulated from mock data.
- Multi-currency is display-only with fixed rates in mock data.
- Single route plus one API endpoint; no multi-vendor marketplace.
