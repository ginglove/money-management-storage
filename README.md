# Ledgerly — personal money manager

A Money Lover-style web app for tracking everyday money: multiple accounts and wallets,
income / expense / transfer transactions, categories, monthly budgets, savings goals,
reports with charts and CSV export. Light and dark themes, mobile-first layout.

- **Framework:** Next.js 15 (App Router) + React 19 + TypeScript
- **Database:** Neon Postgres via Drizzle ORM (`@neondatabase/serverless`, HTTP driver)
- **Auth:** guest-first. Anyone can tap "Start now" and use the app at once; the guest profile
  becomes a real account later (email + password, bcrypt cost 12) and keeps every entry. Opaque
  session token in an `httpOnly` cookie, hashed in the database, 30-day expiry
- **Validation:** zod on every API input; same-origin check on every mutating request
- **Charts:** Recharts
- **Hosting:** Vercel

## Features

| Area | What you can do |
| --- | --- |
| Accounts | Cash, bank, credit card, savings, e-wallet. Opening balance, colour, archive, delete. Balances are computed from the ledger, never stored twice. |
| Transactions | Income, expense, transfer between accounts. Date, category, note. Edit, delete, search notes, filter by type/account/category/month, load more, all-time view. |
| Categories | Ten starter spending categories and five income categories, plus your own with icon and colour. |
| Budgets | Monthly limit per spending category with live progress and over-budget warnings. |
| Goals | Savings targets with optional date, add/withdraw progress, reached-state. |
| Loans | Money you have lent to someone: amount, promised date, part payments, and a reminder that starts a few days before it is due (and keeps showing while overdue) on the Overview, a nav badge and a once-a-day toast. |
| Overview | Total balance, income vs. spending this month, six-month cash-flow chart, spending donut, budgets, accounts, goals, recent activity. |
| Reports | Any date range (presets included): totals, spending and income by category, account balances, CSV export. |
| Settings | Display name and main currency (VND, USD, EUR, GBP, JPY, SGD, AUD, CAD). |

## Project layout

```
src/
  app/
    (auth)/login, register        sign-in / sign-up pages
    (app)/dashboard, transactions, accounts, budgets, goals, loans,
          reports, categories, settings, more
    api/                          REST route handlers (JSON, zod-validated)
  components/                     UI primitives, app shell, forms, charts
  db/
    schema.ts                     Drizzle schema (source of truth)
    index.ts                      lazy Neon client
  lib/
    auth.ts                       password hashing, sessions, cookies
    http.ts                       request parsing, error envelope, CSRF origin check
    validation.ts                 zod schemas
    queries.ts                    balance and aggregation SQL
    ownership.ts                  "this record belongs to you" checks
    money.ts / dates.ts           minor-unit money and month helpers
drizzle/                          generated SQL migrations
tests/                            API smoke test (needs a running server + database)
```

### Data model

Money is stored as **integers in the currency's minor unit** (VND: 1 = 1 dong; USD: 100 = $1),
so no floating point ever touches stored amounts. Every table with user data carries `user_id`,
and every query filters by the signed-in user.

- `users`, `sessions` (token stored as SHA-256 hash). A guest is a user with `is_guest = true`
  and no email or password; registering upgrades that row in place, so data is never copied.
- `accounts` (opening balance; balance = opening + income − expense − transfers out + transfers in)
- `categories` (kind: income | expense)
- `transactions` (type, amount > 0, account, optional `to_account` for transfers, optional category)
- `budgets` (one per user × expense category, unique)
- `goals` (target, saved, optional date)
- `loans` (borrower, amount, repaid, lent and due dates, reminder lead time; a ledger that does not touch wallet balances)

## Run it locally

Prerequisites: Node.js 20+ and a Neon project (free tier is fine).

1. Install dependencies

   ```powershell
   npm install
   ```

2. Create `.env.local` in the project root (never commit it):

   ```powershell
   Copy-Item .env.example .env.local
   ```

   Put your Neon connection string into `DATABASE_URL`.

3. Create the tables

   ```powershell
   npm run db:migrate
   ```

4. Start the app and open http://localhost:3000

   ```powershell
   npm run dev
   ```

### Demo mode (no database needed)

To look around without Neon, run the demo. It uses an in-process Postgres (PGlite) with the
same migrations and queries, filled with six months of sample data. Nothing is persisted; data
resets on each start.

```powershell
npm run demo
```

Then open http://localhost:3200. Sign in with `demo@ledgerly.app` / `demo-password`, or tap
"Start now" to try the guest flow. Demo mode is enabled only by `DEMO_MODE=1` and must never be
used in production.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm run typecheck` | TypeScript, no emit |
| `npm run lint` | ESLint (Next.js rules) |
| `npm test` | Unit tests (money, dates, validation, password hashing) |
| `npm run db:generate` | Create a new migration after changing `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations to `DATABASE_URL` |
| `npm run db:studio` | Drizzle Studio to browse data |
| `npm run demo` | Build and start the in-memory demo on port 3200 (no database) |

### API smoke test

With the database migrated and the app running:

```powershell
$env:TEST_BASE_URL = "http://localhost:3000"
npm test
```

It registers a throwaway user and exercises the whole flow: balances after income, expense and
transfer; dashboard totals; budgets; goals; CSV export including formula-injection protection;
cross-user isolation; logout. Without `TEST_BASE_URL` it is skipped.

## Deploy to Vercel with Neon

1. **Neon:** create a project and copy the connection string (use the pooled or direct URL, with
   `sslmode=require`).
2. **Vercel:** import this Git repository as a new project. Framework preset: Next.js.
3. **Environment variables** (Project → Settings → Environment Variables):
   - `DATABASE_URL` = your Neon connection string (Production and Preview)
4. **Build command:** leave the default. `package.json` defines `vercel-build`, which runs
   `drizzle-kit migrate` before `next build`, so the schema is applied on every deploy.
5. Deploy. Session cookies are `Secure` in production automatically.

## Security notes

- Passwords: bcrypt (cost 12). Login takes the same time whether or not the email exists.
- Sessions: 256-bit random tokens; only their SHA-256 is stored; `httpOnly`, `SameSite=Lax`,
  `Secure` in production; expire after 30 days; deleted on sign-out.
- Input: every body and query string is validated with zod; all SQL goes through Drizzle's
  parameterised query builder (no string-built SQL with user input; `LIKE` wildcards are escaped).
- Authorisation: every read/update/delete is scoped to `user_id`; foreign ids (accounts,
  categories) are checked for ownership and category kind before writes. Other users' records
  return 404.
- CSRF: mutating requests with an `Origin` header must match the host.
- Headers: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, strict referrer policy.
- CSV export neutralises spreadsheet formulas (cells starting with `= + - @`).

**Known limitations:** there is no rate limiting on login yet (add Upstash/Vercel WAF rules before
opening to the public), no password reset or email verification, and no bank sync.

## Currency note

Amounts are stored in minor units, so switching the main currency in Settings re-displays existing
amounts in the new currency. Pick it once when you start.
