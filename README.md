# Eneba-style digital key marketplace (internship demo)

A small full-stack marketplace for game keys, gift cards and software in the style of eneba.com:
store with filters and typo-tolerant search, product pages comparing several sellers' offers,
cart → simulated payment → instant digital keys, and order history.

**Live demo:** https://eneba-marketplace-roan.vercel.app · **API:** https://eneba-marketplace-api-oasn.onrender.com/api/health
(the API runs on Render's free tier, so the first request after idling can take up to a minute, see [Known limitations](#known-limitations))

**Try it:** search `witchwod` or `drgonspire` (typos on purpose), add something to the cart, sign up, pay with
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
/ai-logs      Exported Claude Code sessions (the full AI-assisted development log)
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

**Run the tests:** `cd backend && vendor/bin/phpunit` (needs the docker compose Postgres; the
`OrderService::pay()` tests create and migrate an `app_test` database on first run). 39 tests: password
policy, card validation, and `pay()` (success, idempotency, decline rollback, sold out, invalid card, unverified email).

**Test the production image locally:** `docker compose up --build` runs the same Dockerfile Render uses on
http://localhost:8080 (migrations and seed run on start). Build the frontend with `VITE_API_URL=http://localhost:8080`.

## Deployment and environment variables

| Where | Variable | Value |
|---|---|---|
| Render | `DATABASE_URL` | Neon connection string (direct, not pooled; `sslmode=require`) |
| Render | `APP_SECRET` | generated by the blueprint |
| Render | `JWT_SECRET_KEY` / `JWT_PUBLIC_KEY` | the **PEM contents** of the keys (Lexik accepts key contents as well as paths) |
| Render | `JWT_PASSPHRASE` | passphrase of the private key |
| Render | `CORS_ALLOW_ORIGIN` | `^https://eneba-marketplace(-[a-z0-9-]+)?\.vercel\.app$` (production + preview URLs) |
| Vercel | `VITE_API_URL` | `https://<service>.onrender.com` |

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
  Vercel origins, `VITE_API_URL` is baked in at build time, and auth uses a Bearer token rather than cookies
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
is mitigated by React's output escaping (no `dangerouslySetInnerHTML`), a 24 h token lifetime and no third-party
scripts. With one shared domain I would switch to an httpOnly cookie. Passwords are hashed with Symfony's
`auto` hasher (bcrypt/argon2id).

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
(hashes start with `$2y$13# Eneba-style digital key marketplace (internship demo)

A small full-stack marketplace for game keys, gift cards and software in the style of eneba.com:
store with filters and typo-tolerant search, product pages comparing several sellers' offers,
cart → simulated payment → instant digital keys, and order history.

**Live demo:** https://eneba-marketplace-roan.vercel.app · **API:** https://eneba-marketplace-api-oasn.onrender.com/api/health
(the API runs on Render's free tier, so the first request after idling can take up to a minute, see [Known limitations](#known-limitations))

**Try it:** search `witchwod` or `drgonspire` (typos on purpose), add something to the cart, sign up, pay with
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
/ai-logs      Exported Claude Code sessions (the full AI-assisted development log)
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

**Run the tests:** `cd backend && vendor/bin/phpunit` (needs the docker compose Postgres; the
`OrderService::pay()` tests create and migrate an `app_test` database on first run). 39 tests: password
policy, card validation, and `pay()` (success, idempotency, decline rollback, sold out, invalid card, unverified email).

**Test the production image locally:** `docker compose up --build` runs the same Dockerfile Render uses on
http://localhost:8080 (migrations and seed run on start). Build the frontend with `VITE_API_URL=http://localhost:8080`.

## Deployment and environment variables

| Where | Variable | Value |
|---|---|---|
| Render | `DATABASE_URL` | Neon connection string (direct, not pooled; `sslmode=require`) |
| Render | `APP_SECRET` | generated by the blueprint |
| Render | `JWT_SECRET_KEY` / `JWT_PUBLIC_KEY` | the **PEM contents** of the keys (Lexik accepts key contents as well as paths) |
| Render | `JWT_PASSPHRASE` | passphrase of the private key |
| Render | `CORS_ALLOW_ORIGIN` | `^https://eneba-marketplace(-[a-z0-9-]+)?\.vercel\.app$` (production + preview URLs) |
| Vercel | `VITE_API_URL` | `https://<service>.onrender.com` |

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
  Vercel origins, `VITE_API_URL` is baked in at build time, and auth uses a Bearer token rather than cookies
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
is mitigated by React's output escaping (no `dangerouslySetInnerHTML`), a 24 h token lifetime and no third-party
scripts. With one shared domain I would switch to an httpOnly cookie. Passwords are hashed with Symfony's
`auto` hasher (bcrypt/argon2id).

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

**Seed on boot, idempotent.** The container entrypoint runs migrations and `app:seed`, which does nothing if the
catalog exists. A fresh Neon database becomes a working shop on first deploy without manual steps.

, checked in the built image). Symfony upgrades the algorithm transparently on login if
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

**Card validation.** Luhn-checked number, CVC 3-4 digits, expiry MM/YY (or MM/YYYY) with month 01-12, from the
current month up to 20 years ahead.

## API

All JSON, under `/api`. Prices in integer cents.

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/health` | | DB + pg_trgm check |
| GET | `/products?q=&platform=a,b&region=&type=&minPrice=&maxPrice=&sort=&page=` | | Listing/search + facet counts |
| GET | `/products/{slug}` | | Product with all offers |
| GET | `/filters` | | Filter options |
| GET | `/search/suggest?q=` | | Autocomplete (6 results) |
| GET | `/home/layout`, `/home/banner`, `/home/bestsellers`, `/home/deals` | | Homepage blocks |
| GET | `/images/products/{slug}.svg`, `/images/banners/{name}.svg` | | Generated placeholder art |
| POST | `/auth/register` `{email, password, acceptTerms}` | | Sign up, returns JWT |
| POST | `/auth/login` `{email, password}` | | Sign in, returns JWT (throttled) |
| POST | `/auth/verify-email` `{token}` | | Consume a verification token |
| POST | `/me/verification-email` | JWT | Send a new verification link |
| GET | `/me/inbox` | JWT | Demo inbox (the user's demo emails) |
| GET / DELETE | `/me` (DELETE needs `{password}`) | JWT | Profile / delete account (cascades orders + keys) |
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
- **Automated tests:** partial. PHPUnit covers the password policy, card validation and `OrderService::pay()`
  against real Postgres; the rest was verified with scripted `curl` runs and a manual browser checklist. Next:
  API functional tests (auth, IDOR) and Playwright for the purchase flow.
- **Real payment provider** (e.g. Stripe test mode): adds webhooks and async states; a simulator showed the
  same flow (validate → reserve → charge → fulfil) without external setup.
- **Refund flow, wishlists, reviews, seller dashboard, admin panel:** not core to the assignment.
- **Stock reservation at order creation:** stock is checked when the order is created and enforced at
  payment. Reserving with expiry would need a scheduled job.
- **Multiple currencies/languages:** EUR and English only.
- **Refresh tokens, rate limiting on login, email verification:** standard production hardening, not needed for the demo.

## Known limitations

- **Render cold start:** after ~15 min idle the API sleeps; the first request takes ~30-60 s (the UI says so and retries).
- **JWT in localStorage**, 24 h lifetime and no refresh token: after expiry the app signs you out on the next 401.
- **Pending orders don't hold stock**, so an item can sell out between creating the order and paying. This is
  handled safely (order marked failed, not charged), but it's a worse experience than a reservation.
- **Doctrine can't express the trigram index**, so a future `doctrine:migrations:diff` will propose dropping
  `product_name_trgm_idx`; delete that line (documented in `Product.php`).
- Generated SVG covers use system fonts (SVG loaded via `<img>` can't load web fonts), so they look slightly
  different across OSes.
- `app:seed --reset` truncates orders too; it is for local development only.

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

**Workflow.** I used Claude Code (Claude Opus) as a pair programmer in milestones: first a short plan (schema,
endpoints, folders) which I reviewed and adjusted, then a deployable skeleton that **I** deployed to
Neon/Render/Vercel by following its click-by-click instructions, then features in separate commits, then a
browser test checklist, then styling and this README. The complete conversation is exported in [`/ai-logs`](ai-logs).

**Where I steered or corrected it:**
- Added requirements to the initial plan: integer cents with explicit EUR, a `/home/layout` endpoint so the
  homepage is fully backend-driven, JWT in the header because of the cross-domain deploy, keys stored per order
  item with reveal/copy, and "From €X" pricing from offers.
- Before the first push, asked it to verify `.gitignore` and scan the git history for secrets (it added a
  repo-wide `*.pem` rule).
- The first UI was too far from eneba.com. I gave it real Eneba screenshots (kept out of git) and a precise
  spec: violet background, card layout, region colours, filter sidebar with counts, chips, Montserrat, a
  generated-cover approach.
- While testing, I found that opening another user's order showed a message blaming the server cold start;
  that led to a proper "not found" state for 404s.
- Asked for the hosting rationale in this README.

**Where it caught or fixed its own mistakes** (visible in the logs): it first charged the card *before* taking
stock, then reordered to validate → reserve → charge so a sell-out can't happen after charging; it corrected a
banner that claimed "up to 55%" when the real maximum was 54%; it fixed Doctrine/Symfony deprecations seen in
the production-image logs, and broken words in generated covers after rendering them.

**What I verified manually:** the deployments (health endpoint showing DB + pg_trgm on Neon), the purchase flow
in the browser following the checklist (search with typos, filters, cart, sign-up with terms, declined and
successful payment, key reveal/copy, order history, access to another user's order, account deletion), and
every design comparison against the reference screenshots. I read through each commit so I can explain the
code: the parts I'd point to first are `CatalogRepository::search()`/`conditions()` (search and facets) and
`OrderService::pay()` (the checkout transaction).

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
