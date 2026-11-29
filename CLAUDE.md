# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

MESA-AI is a restaurant QR-ordering system with an owner analytics/AI dashboard: customers order from a table QR, the cashier scans the order QR and confirms payment, the kitchen moves paid orders through prep, and every order feeds owner analytics, Gemini-generated insights, and inventory planning. `README.md` holds the full product scope and business rules; `docs/` holds API, database, progress, and deployment notes.

Two independent npm packages, no workspace tooling: `server/` (Node + Express 5, ES modules, Supabase) and `client/` (React 19 + Vite, oxlint). The root `package.json` is not used for development. Install and run each package from its own directory.

## Commands

Server (`cd server`):

```bash
npm run dev             # nodemon src/index.js, port 5000 by default
npm start
npm run test:db         # checks the Supabase connection
npm run test:critical   # node --test tests/critical-rules.test.js
```

Server unit tests use `node:test`. Most of them import `src/config/server-config.js`, which throws at import time unless the Supabase variables are set. Dummy values are enough because no connection is made:

```bash
SUPABASE_URL=http://localhost SUPABASE_SECRET_KEY=x SUPABASE_PUBLISHABLE_KEY=x \
  node --test tests/ai.test.js tests/planning.test.js tests/inventory.test.js tests/planning-fixture.test.js
node --test --test-name-pattern="stock ledger" tests/inventory.test.js   # a single test
```

`tests/menu.test.js`, `tests/staff.test.js` and `tests/tables.test.js` are not unit tests. They are scripts (`node tests/menu.test.js`) that call a running server at `API_URL` (default `http://localhost:5000/api`), sign in with seeded staff accounts, and change real Supabase data. `server/requests/*.http` are REST Client files for manual API testing.

Client (`cd client`):

```bash
npm run dev       # Vite, http://localhost:5173
npm run build
npm run lint      # oxlint (.oxlintrc.json: react + oxc plugins)
node --test tests/analytics.test.mjs
```

## Environment

Server (`server/.env`, loaded with dotenv): `SUPABASE_URL`, `SUPABASE_SECRET_KEY` (or legacy `SUPABASE_SERVICE_ROLE_KEY`), `SUPABASE_PUBLISHABLE_KEY` (or legacy `SUPABASE_ANON_KEY`) are required. Optional: `PORT`, `CLIENT_URL`, `GEMINI_API_KEY`, `GEMINI_MODEL` (default `gemini-2.5-flash`), `ORDER_EXPIRY_MINUTES` (default 20), `DATABASE_URL`, `ERROR_MONITOR_WEBHOOK_URL`. With `NODE_ENV=production`, startup refuses a `CLIENT_URL` that is not HTTPS. CORS allows any `http://localhost:*` origin plus `CLIENT_URL`.

Client: only `VITE_API_URL` (default `http://localhost:5000`). Supabase keys and the Gemini key must never reach the client. The browser talks only to the Express API.

## Architecture

### Server

- `src/index.js` mounts each module's router under `/api/...`, then `notFoundHandler` and `errorHandler`. A new module router must be added there. `modules/analytics/` exists but is not mounted.
- Each feature lives in `src/modules/<name>/` as `<name>.routes.js` (routing plus `authenticate`/`requireRoles` guards), `<name>.controller.js` (HTTP handlers that pass errors to `next`), `<name>.service.js` (Supabase queries and business logic), and optionally `<name>.validators.js` (pure input validation). Pure functions in services and validators are what the unit tests import.
- `src/config/supabase.js` exports two clients: `supabase` (secret key, bypasses RLS, used for all data access and token verification) and `supabaseAuth` (publishable key, used only for `signInWithPassword` and `refreshSession`).
- Auth: `middleware/auth.js` `authenticate` verifies the Supabase Bearer token, loads the active `staff_profiles` row, and sets `req.auth = { accessToken, user, staff: { id, fullName, role } }`. `requireRoles("admin", ...)` gates routes after it. The roles are admin (owner), cashier, and kitchen.
- Errors: throw `createAuthError(statusCode, code, message)` from `lib/errors.js` (it is the generic app-error helper despite its name; `error.details` is passed through). `errorHandler` returns `{ error: { code, message, details? } }` and hides messages for 500s. The client reads `payload.error.message`.
- Order lifecycle rules live in Postgres RPC functions called through `supabase.rpc(...)`: `create_order`, `confirm_order_payment`, `transition_order_status`, `expire_unpaid_orders`, `replace_menu_item_recipe`, `verify_staff_pin`, `set_staff_pin`. `lib/order-rules.js` mirrors those rules in JS for tests and guards. Keep the two in sync: payment status is separate from order status, unpaid orders never reach the kitchen, totals and prices come from the server, and price and cost are copied onto `order_items` at order time.
- AI: `modules/ai/gemini.client.js` wraps the Gemini REST API. `ai.service.js` is built with `createAiService({...})` dependency injection so tests can pass fakes, and exports the default `aiService`. The backend computes every number (snapshots, anomaly flags, baseline forecasts) and Gemini only explains them, with deterministic fallbacks when the model fails or returns invalid JSON. Responses keep data and AI interpretation separate. Say "gross profit"/"gross margin", never "net profit". `sourceMode: "preview"` serves built-in demo snapshots instead of live data.
- Inventory planning: `ai/planning.service.js` combines `inventory/paid-sales.service.js` (paid sales to recipe consumption), `inventory/inventory.service.js` (stock ledger from counts and adjustments), and `advisor/planning-events.service.js` (closures and promotions as demand adjustments). Planning only accepts the `Asia/Manila` timezone in v1.

### Client

- There is no router library. `App.jsx` switches between `/login` and `/owner` with `window.history`. Only the owner workspace (admin role) exists so far, lazy-loaded from `features/owner/OwnerHome.jsx`. The customer, cashier, and kitchen feature folders are empty placeholders.
- Auth state is in `context/AuthContext.jsx` (accessed through `useAuth`). `features/auth/authClient.js` stores the session in localStorage or sessionStorage ("remember device"), enforces a 6-hour shift limit, refreshes tokens behind one shared in-flight lock, and handles PIN lock and unlock.
- API calls go through `shared/api/apiClient.js` `createApiClient('/api/<module>')`, which delegates to `authClient.request` so every call shares the same token refresh. Add new API helpers there instead of calling `fetch` directly.
- Charts use Recharts (`features/owner/components/charts/`), even though the README lists Chart.js.

### Database (`supabase/`)

- Migrations are plain SQL named `YYYYMMDDHHMMSS_description.sql`, applied by hand in the Supabase SQL Editor in filename order. Never edit an existing migration; add a later one. Each migration needs header comments and a manual rollback block, and must be logged in `docs/DATABASE.md` (status Pending until applied).
- Seeds in `supabase/seed/` are DEV only and safe to re-run. `tests/planning-fixture.test.js` checks the contents of seed 002, so update it when you change that fixture.

## Team conventions

`docs/OWNERSHIP.md` assigns folders to team members. `client/src/shared`, `server/src/middleware`, `server/src/config` and `supabase/migrations` are shared and are changed by pull request only. When endpoints or tables change, update `docs/API.md` and `docs/DATABASE.md`.
