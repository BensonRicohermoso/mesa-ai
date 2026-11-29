// Loaded with `node --test --import ./tests/setup-env.js` by `npm test`.
// Unit tests import src/config/server-config.js, which refuses to load without
// Supabase settings. They never connect, so placeholders are enough. Real
// values already in the environment are left alone.
const placeholders = {
  SUPABASE_URL: "http://localhost:54321",
  SUPABASE_SECRET_KEY: "unit-test-placeholder",
  SUPABASE_PUBLISHABLE_KEY: "unit-test-placeholder",
};
for (const [name, value] of Object.entries(placeholders)) {
  if (!process.env[name]) process.env[name] = value;
}
