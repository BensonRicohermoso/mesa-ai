# MESA-AI Repository Structure

- `client/` contains the React + Vite application. Feature code belongs under `client/src/features`, while reusable UI, hooks, API helpers, layouts, and utilities belong under `client/src/shared`.
- Routing lives in `client/src/App.jsx` (no router library): `/t/:tableCode` for customers, `/login`, `/owner`, `/cashier`, `/kitchen` for staff. `client/src/shared/realtime/` holds the Supabase Realtime helpers and `client/src/shared/theme/` the light/dark theme.
- `server/` contains the Node.js + Express ES module application. Runtime source is under `server/src`, and database scripts are under `server/scripts`.
- `server/src/config/` contains environment and external-service configuration.
- `server/src/middleware/` contains authentication, role guards, validation, and error handling.
- `server/src/modules/` contains backend feature modules. Each module uses `<module>.routes.js`, `<module>.controller.js`, and `<module>.service.js` files for route, HTTP handler, and business/service logic respectively.
- `server/src/jobs/` contains background jobs (the unpaid-order expiry job). `server/src/lib/` holds small shared helpers (errors, order rules, staff order formatting). Realtime is handled by Supabase, so the server has no realtime code.
- `supabase/migrations/` contains SQL migrations, `supabase/seed/` contains DEV-only seed data, and `supabase/checks/` contains read-only SQL checks (for example which migrations are applied).
- `docs/` contains repository documentation, wireframes, and test cases.
- `docs/SCOPE.md` is the original specification. `docs/API.md` documents every endpoint, `docs/DATABASE.md` the schema and migration log, `docs/PROGRESS.md` progress, `docs/DEPLOYMENT_CHECKLIST.md` release steps, and `docs/DESIGN_SYSTEM.md` the UI rules.
- `server/requests/` contains VS Code REST Client request files for manual API testing.

Keep changes inside the owning developer's area unless the change is shared or explicitly assigned to another owner. Use pull requests for shared folders.
