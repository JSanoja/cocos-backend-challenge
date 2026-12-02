# Cocos Capital — Backend Challenge

A trading API for the [Cocos Capital backend challenge](challenge.md). It serves a user's **portfolio**, **searches instruments** and **sends and cancels orders** (MARKET / LIMIT, BUY / SELL, CASH_IN / CASH_OUT) on top of an existing PostgreSQL database.

It is built as two NestJS apps in one monorepo: an HTTP **BFF** and a TCP **core-api** microservice that owns the data and the business rules.

> **Scope:** this is a demo meant to run locally. The production concerns found in the final review are listed under [Known limitations](#known-limitations-and-production-improvements).

---

## Contents

- [Getting started](#getting-started) (locally with Node or with Docker)
- [Environment variables](#environment-variables)
- [Architecture](#architecture)
- [API](#api)
- [Business rules](#business-rules)
- [Tests](#tests)
- [Postman and Swagger](#postman-and-swagger)
- [Assumptions and decisions](#assumptions-and-decisions)
- [Known limitations and production improvements](#known-limitations-and-production-improvements)
- [AI-assisted workflow](#ai-assisted-workflow)

---

## Getting started

The database already exists (PostgreSQL on Neon); there are no migrations to run. There are two ways to run the stack: **locally with Node** or **with Docker**. Both use the same `.env` and expose the same API on `http://localhost:3000`.

### 1. Configure the environment (both options)

```bash
cp .env.example .env        # then fill in DATABASE_URL and JWT_SECRET
```

See [Environment variables](#environment-variables) for every variable. `.env` is git-ignored and never copied into a Docker image.

### 2a. Option A: run locally with Node

Requirements: **Node 26** (`.nvmrc`) and npm.

```bash
nvm use
npm install
```

Run each app in its own terminal (core-api first):

```bash
npm run start:dev:core      # core-api: TCP microservice (CORE_API_HOST:CORE_API_PORT)
npm run start:dev:bff       # BFF: HTTP on BFF_PORT (3000 by default)
```

Both run in watch mode, so this is the option for development. Stop them with `Ctrl+C`.

### 2b. Option B: run with Docker

Requirements: Docker with Compose v2. Node is not needed.

```bash
docker compose up --build   # builds both images and starts core-api, then the BFF
```

| Command | What it does |
|---|---|
| `docker compose up --build -d` | Same, in the background |
| `docker compose ps` | Shows both services and their health |
| `docker compose logs -f bff core-api` | Follows the logs |
| `docker compose down` | Stops and removes the containers |

- One `Dockerfile`, two images (`--target core-api`, `--target bff`): production dependencies only, non-root user, no `.env` inside the image.
- Compose reads the local `.env` and hands each service only the variables it validates. The BFF never receives `DATABASE_URL`. If `DATABASE_URL` or `JWT_SECRET` is missing, Compose stops with an error before starting anything.
- core-api listens inside the compose network and publishes no port: only the BFF can reach it. The BFF starts once core-api is healthy. `CORE_API_HOST` from `.env` is ignored here; Compose sets it per service.
- Images are not rebuilt on code changes: run `docker compose up --build` again. Details in [ADR-019](.claude/discovery/04-architecture-decisions.md).

### 3. Try it (both options)

```bash
curl localhost:3000/health                       # {"bff":"up","coreApi":"up","db":"up"}
open http://localhost:3000/docs                  # Swagger UI
```

Get a token and call the API:

```bash
TOKEN=$(curl -s -X POST localhost:3000/auth/token \
  -H 'Content-Type: application/json' -d '{"accountNumber":"10001"}' | jq -r .accessToken)

curl -H "Authorization: Bearer $TOKEN" localhost:3000/portfolio
```

Or import the [Postman collection](#postman-and-swagger).

### npm scripts

| Script | What it does |
|---|---|
| `npm run build` | Compiles both apps to `dist/apps/*` |
| `npm run start:core` / `start:bff` | Runs the compiled apps |
| `npm run lint` | ESLint, including the architecture boundary rules |
| `npm test` / `npm run test:cov` | Jest functional tests / with coverage |
| `npm run db:inspect` | Read-only inspection of the real schema |

---

## Environment variables

Both apps validate their environment with Zod at startup and fail fast. Error messages never echo the rejected values. There is a single environment: `.env`, with `.env.example` as the template.

| Variable | Used by | Description |
|---|---|---|
| `NODE_ENV` | both | `development` / `production` / `test` |
| `CORE_API_HOST` | both | Host core-api listens on and the BFF connects to. Keep it on loopback (see [limitations](#known-limitations-and-production-improvements)); Docker Compose overrides it per service. |
| `CORE_API_PORT` | both | core-api TCP port |
| `BFF_PORT` | BFF | HTTP port (`3000`) |
| `DATABASE_URL` | core-api only | `postgres://` / `postgresql://` connection string. The BFF never receives it. |
| `DB_SSL` | core-api | `true` to use TLS (Neon) |
| `JWT_SECRET` | BFF | HS256 key, at least 32 characters |
| `JWT_EXPIRES_IN` | BFF | Token lifetime: `3600`, `15m`, `1h`, `1d` (60 s to 7 days) |

`.env` is git-ignored. The connection string is never logged and never appears in code, docs, tests or the Postman collection.

---

## Architecture

```mermaid
flowchart LR
  C[Client<br/>Postman · curl · Swagger] -- "HTTP + Bearer JWT" --> B
  subgraph B[apps/bff · HTTP]
    direction TB
    B1[JWT guard · ValidationPipe] --> B2[Controllers]
    B2 --> B3[CoreApiClient<br/>timeout 5 s · traceId · RPC→HTTP errors]
  end
  B3 -- "TCP · @nestjs/microservices<br/>patterns from libs/contracts" --> A
  subgraph A[apps/core-api · TCP]
    direction TB
    A1[interface<br/>@MessagePattern] --> A2[application<br/>use cases + ports]
    A2 --> A3[domain<br/>Ledger · order policy · valuation]
    A4[infrastructure<br/>TypeORM repositories] -.implements.-> A2
  end
  A4 -- "TypeORM · pg" --> D[(PostgreSQL<br/>existing schema)]
```

| Piece | Responsibility | Never does |
|---|---|---|
| `apps/bff` | The only HTTP entry point: JWT, DTO validation, RPC→HTTP error mapping, Swagger, `/health` | Import TypeORM, `pg` or entities; apply business rules |
| `apps/core-api` | Business rules, persistence, transactions; one module per capability (`orders`, `portfolio`, `instruments`, `users`, `health`) | Expose HTTP or know about JWT |
| `libs/contracts` | Message patterns, request/response DTOs, error codes | Depend on anything internal |
| `libs/common` | RPC error mapping, env validation helpers | — |

Inside core-api every module is layered as `domain → application → infrastructure / interface`. The domain is pure TypeScript plus `decimal.js`. Lint rules (`no-restricted-imports`) enforce these boundaries, so `npm run lint` fails if the BFF imports TypeORM or if a domain file imports Nest.

**A request end to end** (`POST /orders`):

1. The BFF validates the JWT. The `userId` comes **only** from the `sub` claim, never from the body, query or URL.
2. `ValidationPipe` checks the DTO shape, for example "exactly one of `size` or `amount`" and "LIMIT requires `price`". Invalid input gets a 400 without reaching core-api.
3. `CoreApiClient` sends `orders.create` over TCP with `{ userId, traceId, ...order }` and a 5 s timeout.
4. core-api re-validates the request (it owns the rules), then opens a transaction:
   - `SELECT … FOR UPDATE` on the user row serializes that user's orders;
   - it rebuilds the `Ledger` from the user's orders;
   - it decides FILLED / NEW / REJECTED and inserts the order.
5. A domain error becomes `{ code, message, details }`. The BFF maps it to an HTTP status and renders `{ statusCode, code, message, details?, traceId }`.

---

## API

All routes except `/health` and `/auth/token` require `Authorization: Bearer <token>`.

| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | BFF, core-api and database status. Returns 503 if core-api or the database is down. |
| `POST` | `/auth/token` | Demo token for an existing user, by `email` **or** `accountNumber` (no password) |
| `GET` | `/auth/me` | The user behind the token |
| `GET` | `/portfolio` | Total account value, cash available to trade, positions with quantity, market value and returns |
| `GET` | `/instruments?q=&ticker=&name=&limit=&offset=` | Search by ticker and/or name, with last price and daily return |
| `POST` | `/orders` | Send an order: by `size` or by `amount` in pesos. Returns **201 even when REJECTED.** |
| `PATCH` | `/orders/:id/cancel` | Cancel one of your `NEW` orders |
| `GET` | `/orders?status=` | Your orders, newest first |

Order request examples (PAMP = 47, METR = 54):

```jsonc
{ "instrumentId": 47, "side": "BUY",  "type": "MARKET", "size": 10 }
{ "instrumentId": 47, "side": "BUY",  "type": "MARKET", "amount": "10000" }   // floor(10000 / close) shares
{ "instrumentId": 47, "side": "SELL", "type": "LIMIT",  "size": 5, "price": "1000.00" }
{ "side": "CASH_IN",  "amount": "100000" }                                     // whole pesos
```

Money is always a **decimal string** in responses (`"925.85"`). Requests accept a string or a number, normalized to a string before the RPC call.

**Errors:**

| Code | HTTP | When |
|---|---|---|
| `VALIDATION_ERROR` | 400 | Invalid input. Nothing is persisted. |
| `UNAUTHORIZED` | 401 | Missing, invalid or expired token; unknown user on `/auth/token` |
| `INSTRUMENT_NOT_FOUND`, `ORDER_NOT_FOUND` | 404 | Another user's order is also 404, so its existence is not revealed |
| `ORDER_NOT_CANCELLABLE` | 409 | The order is no longer `NEW` |
| `CORE_UNAVAILABLE` | 503 | core-api unreachable |
| `CORE_TIMEOUT` | 504 | core-api did not answer in time. On `POST /orders` the outcome is unknown: check `GET /orders` before retrying. |
| `INTERNAL_ERROR` | 500 | Anything else, without internal details |

A **REJECTED order is not an error**. It is a valid business outcome, persisted with status `REJECTED`, and the response is 201 with a `rejectionReason`: `INSUFFICIENT_FUNDS`, `INSUFFICIENT_SHARES`, `AMOUNT_TOO_LOW` or `NO_MARKET_PRICE`.

---

## Business rules

Every balance is computed from the `orders` table. Nothing is stored or cached.

| Rule | Formula |
|---|---|
| Net cash | Σ CASH_IN − Σ CASH_OUT − Σ BUY(size·price) + Σ SELL(size·price), FILLED orders only |
| Reserved / available cash | Reserved = Σ size·price of `NEW` LIMIT BUYs; available = net − reserved |
| Position quantity | Σ BUY − Σ SELL (FILLED). Available shares = quantity − `NEW` LIMIT SELLs. |
| Average cost | Weighted by size, in chronological order; a SELL does not change it |
| Market value / returns | value = qty · close; total return = (close − avg) / avg; daily return = (close − previousClose) / previousClose |
| Account value | Net cash + Σ market value of positions with quantity > 0 |
| Execution price | MARKET: last `close`; LIMIT: the requested price; CASH: 1 |
| Size by amount | `floor(amount / price)`; 0 shares → REJECTED `AMOUNT_TOO_LOW` |

Worked example (seed user 10001): net cash 753 000 − reserved 125 500 = **627 500.00 available**. PAMP 40 × 925.85 + METR 500 × 229.50 = 151 784, so the total is **904 784.00**. Every rule is worked out by hand in [`03-business-rules.md`](.claude/discovery/03-business-rules.md).

All money arithmetic uses `decimal.js`. `numeric` columns are converted to `Decimal` by a TypeORM transformer, and there is no `float` anywhere in the money path.

---

## Tests

```bash
npm test          # 32 suites, 346 tests
npm run test:cov  # coverage report in ./coverage
```

The tests are **functional**: they run the real use cases against in-memory fakes of the same ports, with no database and no network, and are named in business language. For example:

- `should reject a BUY when available cash is insufficient`
- `should count NEW LIMIT BUY orders as reserved cash`
- `should not let two simultaneous orders of the same user spend the same cash`

BFF HTTP tests boot the real `AppModule` with a fake core-api client.

Coverage of core-api `domain/` and `application/` is **99 % of statements and 96 % of branches**. [`WU-08`](.claude/work-units/WU-08-functional-tests.md) maps every acceptance criterion to its test.

---

## Postman and Swagger

- **Postman**: import [`postman/cocos-challenge.postman_collection.json`](postman/cocos-challenge.postman_collection.json) and [`postman/local.postman_environment.json`](postman/local.postman_environment.json), then *Run collection*.
  - There are 30 requests in run order. Each one has a description, test scripts and a saved real response.
  - The collection covers every case in the challenge: buys by size and by amount, LIMIT orders, sells, the three rejections, cash in and out, cancellations (200 / 409 / 404) and searches.
  - ⚠️ **Each run creates 10 orders** for the demo account 10004.
- **Swagger**: `http://localhost:3000/docs`, with the raw spec at `/docs-json`. The examples were captured from real responses and checked against the collection.

---

## Assumptions and decisions

Everything is documented under [`.claude/discovery/`](.claude/discovery/): the [assumptions](.claude/discovery/05-assumptions.md) (A-01 … A-31, all confirmed) and the [architecture decisions](.claude/discovery/04-architecture-decisions.md) (ADR-001 … ADR-018). The design document is [RFC-001](.claude/rfc/RFC-001-cocos-backend.md).

The most relevant ones:

- **No schema changes.** The database belongs to Cocos, so the app runs no DDL, no `synchronize` and no migrations. The only writes are inserting orders and setting `CANCELLED`. The indexes we would add are proposed, not applied, in [`docs/proposed-indexes.sql`](docs/proposed-indexes.sql) (ADR-008).
- **Reservations.** `NEW` LIMIT BUYs reserve cash and `NEW` LIMIT SELLs reserve shares, so two pending orders cannot spend the same money (A-01).
- **Concurrency.** A pessimistic lock per user (`SELECT … FOR UPDATE` on `users`) serializes one user's orders while other users run in parallel. Cancelling is a single conditional `UPDATE` (ADR-006, ADR-016).
- **REJECTED → 201.** The rejection reason is returned but not persisted, because there is no column for it (ADR-011, A-08).
- **No matching engine.** A LIMIT order stays `NEW` until it is cancelled (A-14).
- **Inconsistent seed data.** The seed user has a −10 BMA position (sold 30, bought 20). It is excluded from the portfolio and the total, and logged as a warning (A-03).
- **Instruments without market data.** A MARKET order on them is REJECTED `NO_MARKET_PRICE`. In the portfolio they are listed with `null` prices and left out of the total (A-05, A-25).
- **Auth.** The challenge does not require authentication. `/auth/token` issues a short-lived HS256 JWT for an existing user so that `userId` never travels in the request (ADR-007).
- **Why BFF + microservice?** To keep HTTP/auth concerns apart from the domain and to show explicit boundaries. For a challenge this size a modular monolith would also be fine; ADR-001 records the trade-off.

---

## Known limitations and production improvements

This is a local demo. The final review ([WU-10](.claude/work-units/WU-10-final-review.md), [ADR-018](.claude/discovery/04-architecture-decisions.md)) lists what would change before production:

| Area | Today (local demo) | Production |
|---|---|---|
| BFF ↔ core-api trust | core-api trusts the `userId` in the TCP payload; it must only be reachable by the BFF (loopback) | Private network plus mTLS or a service token |
| Retries | A 504 on `POST /orders` is ambiguous; orders are never retried automatically | `Idempotency-Key` header with a keys table |
| Auth | Token by account number or email, without password or rate limit | OIDC provider or hashed credentials, rate limiting, `aud`/`iss`, refresh tokens |
| Database TLS | `rejectUnauthorized: false` | `sslmode=verify-full` with the provider CA |
| Scale | Balances are rebuilt from all of a user's orders on every request | Balance/position snapshots, plus the proposed indexes |
| Exposure | Swagger is always on; no CORS or `helmet` | Swagger off or behind auth; CORS and security headers |
| Operations | Logs with `traceId` | OpenTelemetry traces, metrics, CI (build, lint, test), marketdata cache, an outbox if other systems need order events |

---

## AI-assisted workflow

This repository was built with **Claude Code** following an explicit, reviewable process. Everything that steered the AI lives in [`.claude/`](.claude/) and is committed, so the process can be audited.

| Path | Purpose |
|---|---|
| [`CLAUDE.md`](CLAUDE.md) | Entry point: what the project is and what to read first |
| [`.claude/rules/golden-rules.md`](.claude/rules/golden-rules.md) | Non-negotiable rules, for example: never commit, never run DDL, money is always decimal, `userId` only from the JWT, never read `.env` |
| [`.claude/rules/`](.claude/rules/) | Architecture boundaries and coding standards |
| [`.claude/discovery/`](.claude/discovery/) | Challenge analysis, domain model, business rules with worked numbers, ADRs and assumptions |
| [`.claude/rfc/`](.claude/rfc/) | The design document every work unit implements |
| [`.claude/work-units/`](.claude/work-units/) | The plan: 11 work units, each with acceptance criteria, a plan, verification output and a suggested commit |
| [`.claude/skills/`](.claude/skills/), [`.claude/commands/`](.claude/commands/) | Reusable procedures (add a module, write a functional test, run a work unit) and slash commands (`/wu-start`, `/wu-close`, `/review`) |
| [`.claude/settings.json`](.claude/settings.json) | Permissions: git history writes are denied and `.env` cannot be read |

**The loop:** discovery → RFC → one work unit at a time. Each work unit went through the same steps:

1. `/wu-start` writes the plan and waits for human approval.
2. Implementation, with functional tests.
3. `/wu-close` runs `build`, `lint` and `test`, checks the diff against the golden rules and proposes a commit.

The human reviewed every plan, decided every open question (recorded as assumptions or ADRs), chose the account used for smoke tests that write to the database, and made every commit. The AI never committed, never saw the database credentials, and only wrote to the database through the API, using the demo account.

The work-unit notes also record what went wrong: a spec overwritten without reading it first (and restored from git), and findings from the final self-review with how each was resolved.
