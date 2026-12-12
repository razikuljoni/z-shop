# Z Shop

A single-store e-commerce storefront built with Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Prisma 7, and Neon Postgres.

The catalog read path is real: the home page, category pages, product pages, and search all render from the database. Authentication and the account area use Clerk with mirrored `User` rows in Postgres. Cart, wishlist, checkout, order tracking, and admin mutations are still demo UI or shells; they reset on reload and process no payments. Migrating those flows is planned phase by phase.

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
| `pnpm db:reset` | Drop, re-migrate, and re-seed the dev database (**destructive**) |
| `pnpm clean` | Remove `.next` |

`postinstall` runs `prisma generate`; the generated client lives in `prisma/generated/` and is gitignored.

## Environment

Names only; never commit values. See `.env.example`.

- `DATABASE_URL` — Neon pooled Postgres URL used by the app at runtime.
- `DIRECT_URL` (or Neon's `DATABASE_URL_UNPOOLED`) — direct URL used by Prisma CLI for migrations.
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` — Clerk application keys. Without them the public catalog still runs, but account and admin routes stay closed.
- `GEMINI_API_KEY` — optional. Without it, `/api/gemini/advisor` returns a clearly simulated fallback response.
- `APP_URL`, `NEXT_PUBLIC_APP_URL` — application base URL used for canonical URLs and the sitemap.

## Routes

| Route | Source |
|---|---|
| `/` | Categories and newest products from Postgres |
| `/category/[slug]` | Filtered catalog for one category |
| `/products/[slug]` | Product detail, variants, stock, reviews (empty until reviews exist) |
| `/search` | Full-text + trigram search with facets, sorting, pagination |
| `/sign-in`, `/sign-up` | Clerk sign-in and sign-up |
| `/account`, `/account/addresses`, `/account/orders` | Signed-in profile, saved addresses, order history shell |
| `/admin` | Admin-only product availability; non-admins get 404 |
| `/sitemap.xml`, `/robots.txt` | Generated from the live catalog / static rules |
| `POST /api/gemini/advisor` | Optional Gemini advisor; simulated fallback without a key |

Search uses a generated Postgres `tsvector` column (title, brand, description) with a GIN index plus a `pg_trgm` title index for typos and partial matches.

## Authentication

- Clerk owns sign-in, sign-up, passwords, and sessions. On each signed-in request, `lib/auth.ts` resolves the Clerk user and upserts the matching `User` row in Postgres by `clerkId`.
- Roles are read from Clerk `publicMetadata.role` on the server; the literal value `admin` maps to `ADMIN`. Set it in the Clerk dashboard for the owner account. Client-supplied roles are never trusted.
- Account pages call `requireAccountUser()`; admin pages and server actions call `requireAdmin()` / `assertAdminRole()`. A signed-out visitor is sent to `/sign-in`; a signed-in non-admin gets 404 on `/admin`, and admin actions throw before touching data.
- Adding both Clerk keys is required for auth. CI e2e runs without them (public catalog tests only); set GitHub Actions secrets to exercise auth in CI, and set the same keys in Vercel.

## Data truth

- Catalog prices, images, and stock come from the Prisma seed or admin data, not from `data/mockData.ts`.
- The seed creates categories, products, variants, and coupons and labels them demo data. It deliberately invents no reviews, ratings, orders, or sales; product pages show an empty reviews state until real reviews exist.
- All database money columns are integer paisa. Helpers live in `lib/money.ts`; never use floating-point taka.
- The legacy demo screens (cart, checkout, seller analytics, order tracking) still display mock data and fixed display-only currency conversion. Authentication itself is real Clerk auth, and account addresses/orders come from Postgres.
- Client-side cart totals are still demo math; Phase 4 replaces them with server-recomputed values.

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
