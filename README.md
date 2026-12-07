# Eneba-style digital key marketplace (internship demo)

A small full-stack marketplace for game keys, gift cards and software in the style of eneba.com:
store with filters and typo-tolerant search, product pages comparing several sellers' offers,
cart → simulated payment → instant digital keys, and order history.

**Live demo:** https://eneba-marketplace-roan.vercel.app · **API:** https://eneba-marketplace-api-oasn.onrender.com/api/health
(the API runs on Render's free tier, so the first request after idling can take up to a minute, see [Known limitations](#known-limitations))

**Try it:** search `witchwod` or `drgonspire` (typos on purpose), add something to the cart, sign up, sign in and confirm your email from the **Demo inbox** (no real email is sent), pay with
`4242 4242 4242 4242` (any future expiry, any CVC). `4000 0000 0000 0002` demonstrates a declined card.

> Demo project for an Eneba internship assignment, **not affiliated with Eneba**. All game titles, sellers and
> covers are fictional (game covers use public-domain/CC0 photos, see [Credits](#credits)); no real money is charged.

---

## Contents
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Running locally](#running-locally)
- [Deployment and environment variables](#deployment-and-environment-variables)
- [Hosting choices](#hosting-choices)
- [Key decisions and why](#key-decisions-and-why)
- [Security](#security)
- [API](#api)
- [Scope: what I built in depth, what I cut](#scope-what-i-built-in-depth-what-i-cut)
- [Known limitations](#known-limitations)
- [Compliance checklist](#compliance-checklist)
- [How I used AI](#how-i-used-ai)
- [Credits](#credits)

## Tech stack

| Layer | Choice | Notes |
|---|---|---|
| Backend | PHP 8.4, **Symfony 7.4 LTS**, Doctrine ORM + Migrations, LexikJWTAuthenticationBundle, NelmioCors | Matches Eneba's PHP/Symfony stack |
| Database | **PostgreSQL 17** (Neon) with **pg_trgm** | Fuzzy search, see below |
| Frontend | **React 19 + TypeScript**, Vite, Tailwind CSS 4, TanStack Query, React Router, Zustand | Matches Eneba's React/TS stack |
| Hosting | Vercel (frontend), Render (backend, Docker), Neon (Postgres), all in Frankfurt/EU | See [Hosting choices](#hosting-choices) |
| Font | Montserrat (SIL Open Font License 1.1), self-hosted via `@fontsource-variable/montserrat` | Free for commercial use; self-hosting avoids third-party requests |

## Architecture

```
Browser (React SPA on Vercel)
   │  fetch + "Authorization: Bearer <JWT>"   (cross-origin, CORS-restricted to the Vercel domains)
   ▼
Symfony API (Docker on Render: php:8.4-apache)
   ├─ Read side  : CatalogRepository: plain SQL via DBAL (aggregates, facets, pg_trgm)
   ├─ Write side : Doctrine ORM entities (users, orders, order items, keys)
   └─ Boot       : migrations + idempotent seed run in the container entrypoint
   ▼
PostgreSQL on Neon (pg_trgm extension, GIN trigram index on product.name)
```

```
/backend      Symfony app
  src/Controller   Health, Catalog, Search, Home, Auth, Order, Image (SVG placeholders)
  src/Entity       Product, Offer, Seller, Platform, Region, Banner, HomeBlock, User, Order, OrderItem, DigitalKey
  src/Repository   CatalogRepository (all catalog/search SQL)
  src/Service      OrderService (checkout transaction), PaymentSimulator
  src/Command      app:seed (30 products, 4 sellers, 2-4 offers each)
  migrations/      schema + pg_trgm + trigram index
  Dockerfile, docker/   production image (Apache), entrypoint, vhost, php.ini
/frontend     React app
  src/pages        Home, Store, Product, Cart, Checkout, Order(s), Login, Register, Account, Legal
  src/components   Header/SearchBox, ProductCard, FilterSection, Footer, home blocks…
  src/store        Zustand: cart (persisted), auth (persisted JWT)
  src/lib          API client, money formatting
/ai-logs      Exported Claude Code sessions (AI-assisted development log; see ai-logs/README.md)
render.yaml   Render blueprint · docker-compose.yml   local Postgres + prod-image testing
```

Data model in one line: a **Product** (one platform + one region) has no price of its own. Several **Sellers**
publish **Offers** (price + stock) for it. The lowest in-stock offer is the "From €X" price. An **Order** has
**OrderItems** (price and names copied at purchase time) and each item gets one **DigitalKey** per unit.

## Running locally

Requirements: Docker Desktop, PHP 8.3+ with `pdo_pgsql`, Composer, Node 20+, OpenSSL.

```bash
# 1. Database
docker compose up -d db                       # Postgres 17 on localhost:5432 (app/app)

# 2. Backend
cd backend
composer install
mkdir -p config/jwt                           # dev JWT keys (gitignored); passphrase must match .env
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -aes256 -pass pass:dev-only-passphrase -out config/jwt/private.pem
openssl pkey -in config/jwt/private.pem -passin pass:dev-only-passphrase -pubout -out config/jwt/public.pem
php bin/console doctrine:migrations:migrate -n
php bin/console app:seed                      # idempotent; --reset wipes catalog AND orders (dev only)
php -S 127.0.0.1:8000 -t public               # or: symfony serve

# 3. Frontend
cd ../frontend
npm install
npm run dev                                   # http://localhost:5173 (VITE_API_URL defaults to http://localhost:8000)
```

(On Windows, `bin/console lexik:jwt:generate-keypair` may fail if PHP can't find `openssl.cnf`; the `openssl`
commands above, e.g. from Git Bash, avoid that.)

**Run the tests:**
- Backend: `cd backend && vendor/bin/phpunit` (needs the docker compose Postgres; the integration tests create and
  migrate an `app_test` database on first run). 59 tests: password policy, card validation, `OrderService::pay()`
  (success, idempotency, decline rollback, sold out, expiry, unverified email), the wishlist API over HTTP, and
  exchange rates (ECB parsing, cache, fallback to stored rates).
- Frontend: `cd frontend && npm test` (Node's built-in test runner, no extra dependency): currency conversion and
  rounding, the price-filter bounds (checked exhaustively against the displayed price at several rates), the
  price-filter URL (typed amounts round-trip, other currency, edited links, rate changes), and the sign-up
  confirm-password check.

**Test the production image locally:** `docker compose up --build` runs the same Dockerfile Render uses on
http://localhost:8080 (migrations and seed run on start). Build the frontend with `VITE_API_URL=http://localhost:8080`.

## Deployment and environment variables

| Where | Variable | Value |
|---|---|---|
| Render | `DATABASE_URL` | Neon connection string (direct, not pooled; `sslmode=require`) |
| Render | `APP_SECRET` | generated by the blueprint |
| Render | `JWT_SECRET_KEY` / `JWT_PUBLIC_KEY` | the **PEM contents** of the keys (Lexik accepts key contents as well as paths) |
| Render | `JWT_PASSPHRASE` | passphrase of the private key |
| Vercel | `VITE_API_URL` | `https://<service>.onrender.com` |

Non-secret production settings are committed in `backend/.env.prod`: `TRUSTED_PROXIES` and
`CORS_ORIGIN_PATTERN` (exactly `https://eneba-marketplace-roan.vercel.app`; preview deployments are not allowed).
The frontend's API origin is also listed in the CSP in `frontend/vercel.json`.

Render is configured by `render.yaml` (Docker, Frankfurt, health check `/api/health`, only redeploys on `backend/**` changes).
Vercel uses root directory `frontend/`; `vercel.json` rewrites all paths to `index.html` so SPA links like `/store` work.

## Hosting choices

**Vercel (frontend):** the frontend is a static Vite build. Vercel is free, builds on every push, gives
preview URLs per branch, serves from a global CDN, and needs one setting (root directory `frontend`) plus a
SPA rewrite.
*Considered:* Netlify and Cloudflare Pages (equivalent; Vercel was quickest to set up), or serving the build
from Symfony itself (one origin, so no CORS, but every page load would hit the cold-starting free backend).

**Render (backend, Docker):** PHP needs a long-running container. Render's free tier runs any Dockerfile and
is configured from a `render.yaml` in the repo. It does health checks, offers a Frankfurt region, and builds
automatically from GitHub. Because it runs a Dockerfile, the same image runs locally with `docker compose`,
so "works on my machine" also means "works in production".
*Considered (free-tier terms as of late 2026):* Fly.io (needs a credit card, more setup), Railway (only a small trial credit), Heroku
(paid only), Koyeb (fewer regions on free tier).

**Neon (PostgreSQL):** Neon is free managed Postgres in Frankfurt with **pg_trgm** available, which the search
relies on. Importantly, **data persists across Render restarts and redeploys**: Render's free web services have
no persistent disk, so the database must live elsewhere.
*Considered:* Render's own free Postgres (expires after 30 days), Supabase (also fine, but more than needed),
a managed MySQL/MariaDB (no trigram similarity, see below).

**Trade-offs accepted:**
- **Cold starts:** Render free instances sleep after ~15 min idle; the first request then takes ~30-60 s.
  The frontend shows a "waking up" message and TanStack Query retries. Neon's compute also auto-suspends,
  but resumes in under a second.
- **Three providers:** three dashboards and three sets of credentials instead of one. Acceptable for a demo;
  a real deployment would run frontend + API behind one domain (e.g. Kubernetes or a single PaaS) with a managed DB.
- **Cross-origin setup:** the frontend and API are on different domains, so CORS must allow exactly the
  Vercel origin, `VITE_API_URL` is baked in at build time, and auth uses a Bearer token rather than cookies
  (see below). Everything sits in EU/Frankfurt to keep API ↔ DB latency low and data in the EU.

## Key decisions and why

**PostgreSQL + pg_trgm instead of MySQL/MariaDB.** Typo-tolerant search was a core requirement. `pg_trgm`
gives trigram `similarity()` / `word_similarity()` with operators (`%`, `<%`) that a **GIN index** can serve,
so "witchwod chronicals" finds "Witchwood Chronicles" inside the database: no Elasticsearch/Meilisearch to
host. MySQL/MariaDB FULLTEXT matches whole words only (no typo tolerance); you would need `SOUNDEX`/Levenshtein
UDFs (no index) or an external engine. Postgres also gave `FILTER (WHERE …)` aggregates, window functions and
arrays, which keep the catalog query to one round trip.

**How search ranks.** A product matches if the name *contains* the query (`ILIKE`, partial names), is
*similar overall* (`%`, typos), or has a *similar word* (`<%`, typo in one word of a long title). Results are
ranked exact prefix > contains > similarity score. Thresholds are lowered from the defaults (0.25 / 0.35)
so one or two typos still match. Header autocomplete calls the same repository method, so suggestions
and the results page always agree.

**REST now, GraphQL next.** Eneba uses GraphQL, and it would suit this UI well (the homepage blocks and the
product page are natural GraphQL queries). Given one evening, REST with Symfony controllers was the faster,
lower-risk path. The next step would be API Platform or `overblog/GraphQLBundle` over the same repositories.

**Money is integer cents (EUR).** No floats anywhere: DB columns are `INT` cents, the API returns
`priceCents` + `currency: "EUR"`, and the frontend only converts when formatting (`Intl.NumberFormat`).

**Offers set the price.** A product has no price; cards show the lowest in-stock offer ("From €X"), and the
discount is computed against the list price (RRP). The product page lists every seller's offer, cheapest first.

**Read side in SQL, write side in the ORM.** Catalog listing needs aggregates over offers, facet counts,
window functions and trigram operators, which is awkward in DQL, so `CatalogRepository` uses DBAL with bound
parameters. Users and orders use Doctrine entities, where the ORM's unit of work and relations help.

**Checkout is two steps, and the server decides the price.**
1. `POST /api/orders` with only `{offerId, quantity}`: the server looks up prices and stock and creates a
   *pending* order. The buyer then sees the itemized final total (fees shown explicitly as free) **before paying**.
2. `POST /api/orders/{id}/pay`: the card format is validated first (Luhn/expiry/CVC). Then **one transaction**
   decrements stock with an atomic `UPDATE offer SET stock = stock - :qty WHERE id = :id AND stock >= :qty`
   (no overselling under concurrency, no explicit locks), bumps sold counts, generates one key per unit with
   `random_int` (CSPRNG), and **charges last**, so a declined card rolls the stock back. Rows are updated in
   offer-ID order to avoid deadlocks. Paying an already-paid order returns it unchanged (idempotent, no double
   keys). Sold out → order `failed`; declined → order stays `pending` for a retry. Card data is never stored or logged.

**Auth: JWT in the `Authorization` header, not cookies.** The frontend (vercel.app) and API (onrender.com)
are different sites. Cookie auth would need `SameSite=None; Secure` cookies plus CSRF protection, and
third-party cookies are increasingly blocked by browsers. A Bearer token avoids all of that.
*Trade-off:* the token is kept in `localStorage`, readable by JavaScript, so an XSS bug could steal it. This
is mitigated by React's output escaping (no `dangerouslySetInnerHTML`), a strict Content-Security-Policy, a 2 h token lifetime and no third-party
scripts. With one shared domain I would switch to an httpOnly cookie. Passwords are hashed with Symfony's
`auto` hasher (bcrypt, cost 13, see Security).

**Homepage is data-driven.** `GET /api/home/layout` returns the ordered blocks (from the `home_block` table)
with the endpoint for each (`/api/home/banner`, `/bestsellers`, `/deals`). The frontend just renders by block
type and ignores unknown types. Reordering or adding a block is a data change, not a frontend deploy.

**Store filters live in the URL.** Shareable links and a working back button for free. Platform, region and type
are multi-select checkboxes. The API returns **facet counts**: each facet's counts apply every other active filter
but not its own, so you see what ticking another box would add (similar to the counts in Eneba's sidebar).

**Generated placeholder images.** `/api/images/products/{slug}.svg` draws "box art" (gradient, scene, big
title; gift cards show the face value) from a hash of the slug. This uses no copyrighted art and no image host,
and every product gets a stable, distinct cover. Game covers additionally use a public-domain/CC0 background
photo from Wikimedia Commons when `backend/assets/covers/{slug}.jpg` exists (embedded as a data URI, because an
SVG shown via `<img>` may not load external files); see [Credits](#credits). The Eneba screenshots used as a visual reference are kept out
of git (`design-ref/` is ignored).

**Cache-busted cover URLs.** Covers are served with `Cache-Control: max-age=86400`, so the API returns them as
`…/{slug}.svg?v=<hash>`, where the hash covers the renderer version (`CoverVersion::RENDERER`) and the photo's bytes:
a changed cover gets a new URL and is fetched fresh, while unchanged covers stay cached.

**Display currencies: shown converted, always charged in EUR.** Prices are stored and charged in EUR cents. A
currency switch (EUR, USD, GBP, PLN; remembered in localStorage) only changes what is shown.
- *Rates:* the backend reads the ECB's daily euro reference rates (free, no key) server-side, so the frontend CSP
  stays limited to our own API. They are cached for 24 h, and every successful fetch is saved to an `exchange_rate`
  table. If the feed is down or malformed, the last stored rates are used (re-tried after an hour); if nothing was
  ever stored, prices stay in EUR rather than being shown in a wrong currency. `GET /api/rates` returns
  `{source: "ecb" | "stored" | "none", date, rates}`.
- *No floats:* rates are integers (`1.0823` -> `1082300`, parsed digit by digit), and the frontend converts with
  BigInt: `cents × rate × 10^digits / (100 × 1,000,000)`, rounded half-up to the currency's own minor unit (from
  `Intl`, so a 0-decimal currency like JPY would also round correctly). Formatting uses `Intl.NumberFormat`.
- *Honest totals:* checkout, order and order history pages show the real EUR amount, with "You'll be charged
  €X (≈ $Y)" next to the Pay button. The product page adds "Charged in EUR: €X" under a converted price.
- *Price filter:* typed in the display currency ("Price range (USD)"), stored in the URL as EUR cents, so shared
  links mean the same thing in any currency and the backend keeps filtering in EUR. Each bound is the exact inverse
  of the display rounding: "From $X" becomes the lowest EUR price *shown* as at least $X, "To $Y" the highest
  shown as at most $Y, so a product shown as exactly $16.62 is never cut off by rounding.
  The URL also keeps what was typed and in which currency (`priceCur=PLN&minShown=34&maxShown=454`), display
  only: the inputs and the "Price: …" chip show "34", not the inverted "34.03". Shown values are used only if the
  currency matches and they still map to the same EUR bound (so an edited link or a new day's rate can't make
  them lie about the filter); switching currency drops them and shows the EUR bounds converted. Logic in
  `frontend/src/lib/priceFilter.ts`.

**Wishlist: localStorage for guests, server for accounts.** Guests can save products without signing up (IDs
only, so prices are always loaded fresh). On sign-in the list is merged into the account with one
`POST /api/me/wishlist/merge` and the local copy is cleared. Endpoints take a product ID, never a wishlist ID, and
every query filters by the signed-in user, so another user's list can't be addressed at all.

**Seed on boot, idempotent.** The container entrypoint runs migrations and `app:seed`, which does nothing if the
catalog exists. A fresh Neon database becomes a working shop on first deploy without manual steps.

## Security

**Passwords (NIST SP 800-63B).** 12-128 characters, any characters (spaces welcome), no composition rules.
Rejected: the top-10k common passwords (bundled list; also checked with trailing digits/symbols stripped and as
a repeated word), a single repeated character, anything containing the email's name, and passwords found in
breaches via the Have I Been Pwned range API. HIBP uses k-anonymity (only the first 5 hex characters of the SHA-1
leave the server, responses padded) and **fails open**: if it is down or slow (2 s timeout), sign-up still works
with the local list. The sign-up form shows a live strength meter with tips; the server is the authority
(`src/Security/PasswordPolicy.php`).

**Password storage.** Symfony's `auto` hasher, which in our production image resolves to **bcrypt, cost 13**
(hashes start with `$2y$13$`, checked in the built image). Symfony upgrades the algorithm transparently on login if
the default changes, and pre-hashes inputs over bcrypt's 72-byte limit. Only the hash is stored; passwords are
never logged (Monolog logs stack traces as file:line only, `zend.exception_ignore_args=On` drops call arguments
from traces, and request bodies are not logged).

**Email verification.** On sign-up the app creates a 256-bit random token, stores only its **SHA-256**, valid
**24 h**, **single use** (consumed atomically with `UPDATE … WHERE used_at IS NULL AND expires_at > now RETURNING`);
requesting a new link invalidates older ones. **Checkout requires a verified email** (enforced in `OrderService`,
403 `email_unverified`). There is no mail service, so a `Mailer` interface has a `DemoInboxMailer`
implementation that stores messages; the signed-in user reads them on the clearly labelled **Demo inbox** page
(`/inbox`). Swapping in a real provider means one new `Mailer` implementation. The verify page needs a click,
so link scanners can't consume the token. Demo trade-off: the demo inbox stores the email text, including the link.

**Rate limiting** (Symfony RateLimiter): login 5 failed attempts per email+IP (25 per IP) per 15 min
(`login_throttling`); sign-up 5/hour per IP; payment 10 attempts per 10 min per user; verification resend 3/hour
per user; token submission 20 per 10 min per IP. Responses are 429 with `Retry-After`. Behind Render's proxy the
client IP comes from `X-Forwarded-For` (`TRUSTED_PROXIES` in `.env.prod`). Counters live in the app cache
(filesystem): fine for one instance, but they reset on redeploy and wouldn't be shared across instances (Redis next).

**Sign-up without account enumeration.** `POST /auth/register` answers the same 202 "check your email" for new and
already-registered addresses and does the same work (the password is hashed either way), so neither the response
nor its timing reveals whether an account exists. A new user gets the verification email; an existing user gets a
"you already have an account" email in their Demo inbox. Input errors (format, password policy, terms) are still
shown, since they don't depend on the account existing. The user then signs in and opens the inbox.

*Why there's no automatic sign-in after sign-up.* Signing a new user straight in would be smoother, but it can only
happen for an address that had no account. For an existing address the server can't sign the visitor in (they don't
know that account's password, or know it and could just sign in). So "signed in" vs "not signed in" would reveal
whether the email was registered, which is exactly what the neutral 202 hides. Instead, both cases see the same
**"Check your inbox"** step: it repeats only the address that was typed, offers **Sign in** (email prefilled, cursor
in the password field) and "Use a different email", and notes that in this demo the email is in the Demo inbox after
signing in. The cost is one extra step for genuinely new users. Production apps often accept that cost, or sign in
via the emailed link instead.

**Password fields.** Every password input (sign-in, sign-up, confirm, delete account) has a show/hide toggle:
`type="button"` (never submits), a label that says what it will do ("Show password"/"Hide password"; no
`aria-pressed`, which screen readers would announce on top of the changing label), the caret kept in
place, and hidden again on submit. Visible passwords have spell-check and autocorrect off, so they aren't sent to a
spell-check service. `autocomplete` stays `current-password` or `new-password` for password managers. Sign-up has a
"Confirm password" field checked only in the browser (the API still receives one password), with an exact comparison:
spaces, case and accented-character encodings all count.

**Orders.** Unpaid (pending) orders expire after **30 minutes** (lazy expiry on order reads/writes, since the free
tier has no scheduler); paying an expired order returns 409. A user can have at most **5** pending orders (429).
The checkout page shows the payment deadline.

**Security headers.**
- *API* (`SecurityHeadersListener`): `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'` (it only
  serves JSON and images), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`,
  `Permissions-Policy`, HSTS on HTTPS. SVG covers get their own CSP (inline styles and `data:` images only, no
  scripts), so an SVG opened directly can't run code. Apache runs with `ServerTokens Prod` / `ServerSignature Off`,
  so the version isn't revealed.
- *Frontend* (`frontend/vercel.json`): a strict CSP with no `unsafe-inline` (`script-src 'self'`, `style-src 'self'`;
  images and API calls only from our own origin and the API), plus `frame-ancestors 'none'`, `nosniff`,
  `Referrer-Policy`, `Permissions-Policy` and HSTS. The CSP is the main defence for the token in `localStorage`:
  injected or third-party scripts can't run.
- *CORS*: exactly one origin, the production frontend.

**Sessions in production.** The demo uses one access token valid for 2 hours. A production setup would use a
short-lived access token (~5-15 min) kept in memory, plus a **refresh token** in an `httpOnly; Secure; SameSite`
cookie on the API's domain (or a same-domain API, so it's first-party). Refresh tokens would be stored **hashed** in
the database, **rotated** on every use (an old token used twice = theft: revoke the whole token family), and
**revocable**: on sign-out, password change, account deletion or "sign out everywhere". Revoking deletes the refresh
tokens, so the session ends when the short access token expires.

**Card validation.** Luhn-checked number, CVC 3-4 digits, expiry MM/YY (or MM/YYYY) with month 01-12, from the
current month up to 20 years ahead.

## API

All JSON, under `/api`. Prices in integer cents.

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/health` | | DB + pg_trgm check |
| GET | `/products?q=&ids=&platform=a,b&region=&type=&minPrice=&maxPrice=&sort=&page=` | | Listing/search + facet counts (`ids` loads a guest wishlist) |
| GET | `/products/{slug}` | | Product with all offers |
| GET | `/filters` | | Filter options |
| GET | `/rates` | | ECB reference rates for display currencies (cached 24 h, falls back to stored rates) |
| GET | `/search/suggest?q=` | | Autocomplete (6 results) |
| GET | `/home/layout`, `/home/banner`, `/home/bestsellers`, `/home/deals` | | Homepage blocks |
| GET | `/images/products/{slug}.svg`, `/images/banners/{name}.svg` | | Generated placeholder art |
| POST | `/auth/register` `{email, password, acceptTerms}` | | Sign up; neutral 202, no auto sign-in (rate limited) |
| POST | `/auth/login` `{email, password}` | | Sign in, returns JWT (throttled) |
| POST | `/auth/verify-email` `{token}` | | Consume a verification token |
| POST | `/me/verification-email` | JWT | Send a new verification link |
| GET | `/me/inbox` | JWT | Demo inbox (the user's demo emails) |
| GET / DELETE | `/me` (DELETE needs `{password}`) | JWT | Profile / delete account (cascades orders + keys) |
| GET | `/me/wishlist` | JWT | Wishlist as product cards, newest first |
| PUT / DELETE | `/me/wishlist/{productId}` | JWT | Add (idempotent, max 48) / remove (404 if not on your list) |
| POST | `/me/wishlist/merge` `{productIds}` | JWT | Merge the guest list after sign-in |
| GET / POST | `/orders` `{items:[{offerId, quantity}]}` | JWT | Order history / create pending order |
| GET | `/orders/{id}` | JWT | Order detail with keys (owner only, else 404) |
| POST | `/orders/{id}/pay` `{cardNumber, expiry, cvc}` | JWT | Simulated payment (verified email, rate limited) |

Errors are always `{"error": "...", "details"?: {...}}` (field errors for 422, per-item problems for 409).

## Scope: what I built in depth, what I cut

**In depth (as planned):** fuzzy search + autocomplete, and the full purchase flow (cart → server-priced
order → simulated payment with decline/sold-out handling → keys with reveal/copy → order history).

**Minimal but working:** store filters/sort/pagination, data-driven homepage, product page with offer
comparison, sign-up/sign-in/account deletion, Eneba-like styling.

**Cut, and why:**
- **GraphQL:** time; REST was lower risk for one evening (see above).
- **Automated tests:** partial. PHPUnit covers the password policy, card validation, `OrderService::pay()`
  against real Postgres, and the wishlist API over HTTP (auth, cross-user isolation, merge, cap); the rest was
  verified with scripted `curl` runs and a manual browser checklist. Next: functional tests for auth and orders,
  and Playwright for the purchase flow.
- **Real payment provider** (e.g. Stripe test mode): adds webhooks and async states; a simulator showed the
  same flow (validate → reserve → charge → fulfil) without external setup.
- **Refund flow, reviews, seller dashboard, admin panel:** not core to the assignment.
- **Wishlist price-drop alerts:** the wishlist page shows the sign-in hint, but no alerts are sent. They would need
  a scheduled job comparing each saved product's lowest price with the price when it was saved, plus a real mailer.
- **Stock reservation at order creation:** stock is checked when the order is created and enforced at
  payment. Reserving with expiry would need a scheduled job.
- **Multiple languages, and charging in other currencies:** English only; prices can be *shown* in USD/GBP/PLN, but
  every charge is in EUR (see "Display currencies" above).
- **Refresh tokens:** described under [Security](#security) as the production approach; the demo uses 2-hour access tokens.

## Known limitations

- **Render cold start:** after ~15 min idle the API sleeps; the first request takes ~30-60 s (the UI says so and retries).
- **JWT in localStorage**, 2 h lifetime and no refresh token: after expiry the app signs you out on the next 401,
  and a token can't be revoked before it expires (see "Sessions in production" under Security).
- **Rate-limit counters live in the container's filesystem cache**: they reset on every deploy/restart and
  wouldn't be shared if the API ran on several instances. Production would store them in Redis (Symfony's
  `cache.adapter.redis` as the limiter's cache pool) or the database, so limits hold across instances and restarts.
- **Pending orders don't hold stock**, so an item can sell out between creating the order and paying. This is
  handled safely (order marked failed, not charged), but it's a worse experience than a reservation.
  Unpaid orders expire after 30 minutes, and a user can have at most 5 unpaid orders.
- **Doctrine can't express the trigram index**, so a future `doctrine:migrations:diff` will propose dropping
  `product_name_trgm_idx`; delete that line (documented in `Product.php`).
- Generated SVG covers use system fonts (SVG loaded via `<img>` can't load web fonts), so they look slightly
  different across OSes.
- `app:seed --reset` truncates orders too; it is for local development only.
- **Display currencies are approximate**: ECB rates are published once per working day (so weekend prices use
  Friday's rate) and are reference rates, not what a card issuer would apply. After switching currency, the
  price filter shows its EUR bounds converted (e.g. 34.03 instead of the 34 typed in another currency), since
  the typed amounts only apply to the currency they were typed in.

## Compliance checklist

- **Images:** every product cover has alt text (`"<name> cover art"`); decorative images use `alt=""`.
- **Contrast:** all text/background pairs were checked against WCAG AA (≥ 4.5:1); e.g. pink region labels are
  only used on dark card backgrounds, where they reach 5.1-7.6:1.
- **Keyboard:** visible yellow focus ring everywhere, skip link, ARIA combobox for search (↑/↓/Enter/Esc),
  disclosure buttons for filter sections, ARIA tabs with arrow keys, card "Add to cart" appears on focus as
  well as hover, no `<button>` nested inside links.
- **No hidden fees:** itemized subtotal, service fee (free) and final total before payment; the pay button shows the amount.
- **Consent:** a required Terms/Privacy checkbox at sign-up (validated server-side, timestamp stored).
- **Account deletion:** self-service, confirmed with the password; deletes the account, orders and keys.
- **Footer and policies:** short Terms, Privacy and Refund pages for the fictional "PixelKey Demo Ltd.", plus
  "Demo project for Eneba internship, not affiliated with Eneba".
- **Privacy:** fonts self-hosted, no analytics or tracking, card details never stored.

## How I used AI

**Workflow.** I used Claude Code (Claude Opus) as a pair programmer, milestone by milestone: a short plan I
reviewed and adjusted, a deployable skeleton, then features in separate commits, styling and this README. The
full conversation is exported in [`/ai-logs`](ai-logs); [`ai-logs/README.md`](ai-logs/README.md) explains which
files to read (`session-04-final.md` and `session-08-final.md` together are the complete log).

**My decisions and input:**
- The stack and hosting: Symfony + React/TypeScript to match Eneba's own stack, Neon PostgreSQL for `pg_trgm`
  fuzzy search, Vercel + Render, and JWT in the `Authorization` header because of the cross-domain setup.
- Requirements added to the plan: integer cents with EUR, a `/home/layout` endpoint so the homepage is
  backend-driven, keys per order item with reveal/copy, "From €X" pricing from offers.
- Design direction: I gave it real Eneba screenshots (kept out of git) and a detailed spec to match.
- Bugs I found while testing: opening another user's order showed a misleading "server waking up" message
  (now a proper 404 state), and browsers kept showing old covers after the photo update (now cache-busted URLs).
- A friend peer-reviewed the live site and I passed their findings to Claude: password policy, email verification,
  card expiry validation, a full security review (fixes listed under [Security](#security)) and the mobile layout
  (header, menu drawer, homepage).

**What I verified myself:** the deployments (health check showing DB + `pg_trgm` on Neon) and the purchase
checklist in the browser (typo search, filters, cart, sign-up, declined and successful payment, key reveal/copy,
order history, another user's order, account deletion).

**What I did not do:** I didn't read every commit line by line. I reviewed the key parts and can explain them:
the payment flow (`OrderService::pay()`), search (`CatalogRepository::search()`/`conditions()`) and auth
(security config, sign-up and verification in `AuthController`).

**Where Claude corrected itself** (visible in the logs): it first charged the card before taking stock and
reordered that; it fixed a banner claiming "up to 55%" when the real maximum was 54%; and it fixed a README
edit that had duplicated a block of text.

## Credits

**Font:** Montserrat, SIL Open Font License 1.1.

**Common-password list:** `backend/resources/common-passwords.txt` is `10k-most-common.txt` from
[SecLists](https://github.com/danielmiessler/SecLists) (MIT License).

**Cover photos.** The 18 game covers use background photos from Wikimedia Commons. Each one is public domain or CC0;
I checked the license in the file's own Commons metadata (`extmetadata.License`), not just the search result.
Every photo was reviewed by eye before use: no logos, readable text, recognizable people or game/film art.
The files are cropped to 600x800 and stored in `backend/assets/covers/` (not hotlinked). The title and the
platform strip are drawn on top by our code. Gift cards, software, and any product without a photo keep the
generated SVG art as a fallback. Neither license requires attribution; it is listed here anyway.

| Product | Commons file | Author | License |
|---|---|---|---|
| Abyssal Depths | [Kelp forest, Channel Islands NMS.jpg](https://commons.wikimedia.org/wiki/File:Kelp_forest,_Channel_Islands_NMS.jpg) | NOAA Photo Library | Public domain |
| Cyber Ronin 2088 | [Night skyline of Toronto, Canada 374759.jpg](https://commons.wikimedia.org/wiki/File:Night_skyline_of_Toronto,_Canada_374759.jpg) | Andrew Gosine | CC0 |
| Dragonspire Legends | [View east from the summit of Cloud Peak, Big Horn Mountains, Wyoming, USA.jpg](https://commons.wikimedia.org/wiki/File:View_east_from_the_summit_of_Cloud_Peak,_Big_Horn_Mountains,_Wyoming,_USA.jpg) | PJsg1011 | CC0 |
| Galactic Frontier Tactics | [Hubble2005-01-barred-spiral-galaxy-NGC1300.jpg](https://commons.wikimedia.org/wiki/File:Hubble2005-01-barred-spiral-galaxy-NGC1300.jpg) | NASA, ESA, and The Hubble Heritage Team STScI/AURA) | Public domain |
| Hollow Lantern | [Light rays in a foggy forest (55092954957).jpg](https://commons.wikimedia.org/wiki/File:Light_rays_in_a_foggy_forest_(55092954957).jpg) | Ted Moravec | CC0 |
| Ironclad Siege | [Walls of Naganeupseong.jpg](https://commons.wikimedia.org/wiki/File:Walls_of_Naganeupseong.jpg) | Bernard Gagnon | CC0 |
| Kingdoms of Ashvale | [Foggy Forest (256920249).jpeg](https://commons.wikimedia.org/wiki/File:Foggy_Forest_(256920249).jpeg) | Phos4 | CC0 |
| Mech Arena Uprising | [Basketball Robot.JPG](https://commons.wikimedia.org/wiki/File:Basketball_Robot.JPG) | Photojunkie | Public domain |
| Moonlit Farmstead | [Barn in the Stars.jpg](https://commons.wikimedia.org/wiki/File:Barn_in_the_Stars.jpg) | 420 Photography | CC0 |
| Neon Drift Racing | [Highway light trains at night (Unsplash).jpg](https://commons.wikimedia.org/wiki/File:Highway_light_trains_at_night_(Unsplash).jpg) | Jamie Street jamie452 | CC0 |
| Pixel Dungeon Crawler | [Berlin Cathedral crypt room 4.jpg](https://commons.wikimedia.org/wiki/File:Berlin_Cathedral_crypt_room_4.jpg) | Syced | CC0 |
| Polar Rescue Squad | [Konrad Steffen Glacier Christiane Leister.jpg](https://commons.wikimedia.org/wiki/File:Konrad_Steffen_Glacier_Christiane_Leister.jpg) | Christiane Leister / Leister Expedition Go North 2022 | CC0 |
| Sands of Eternity | [Milky Way over dunes in Great Sand Dunes National Park, Colorado, United States.jpg](https://commons.wikimedia.org/wiki/File:Milky_Way_over_dunes_in_Great_Sand_Dunes_National_Park,_Colorado,_United_States.jpg) | NPS/Patrick Myers | Public domain |
| Shadow of the Iron Crown | [Gostynin castle in the fog by night.JPG](https://commons.wikimedia.org/wiki/File:Gostynin_castle_in_the_fog_by_night.JPG) | Zwisamito2 | Public domain |
| Sky Pirates of Zephyr | [Cumulus clouds over Tegucigalpa, Honduras.jpg](https://commons.wikimedia.org/wiki/File:Cumulus_clouds_over_Tegucigalpa,_Honduras.jpg) | Straggles | CC0 |
| Starfall Odyssey | [Keyhole Nebula - Hubble 1999.jpg](https://commons.wikimedia.org/wiki/File:Keyhole_Nebula_-_Hubble_1999.jpg) | NASA, The Hubble Heritage Team (AURA/STScI) | Public domain |
| Velocity Underground | [Long exposure traffic tunnel (Unsplash).jpg](https://commons.wikimedia.org/wiki/File:Long_exposure_traffic_tunnel_(Unsplash).jpg) | Alessio Lin lin_alessio | CC0 |
| Witchwood Chronicles | [Mist over a dark forest (Unsplash).jpg](https://commons.wikimedia.org/wiki/File:Mist_over_a_dark_forest_(Unsplash).jpg) | Paul Gilmore paulgilmore_ | CC0 |
