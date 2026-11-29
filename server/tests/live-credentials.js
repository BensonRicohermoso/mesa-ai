// Staff logins for the live API scripts (menu, staff and tables .test.js).
// Credentials come from the environment and are never committed. Set them in
// server/.env or your shell before running a live script:
//   TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD, TEST_CASHIER_EMAIL, TEST_CASHIER_PASSWORD
function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set. Live API scripts read staff logins from the environment.`);
  }
  return value;
}

export const liveAdmin = () => ({ email: required("TEST_ADMIN_EMAIL"), password: required("TEST_ADMIN_PASSWORD") });
export const liveCashier = () => ({ email: required("TEST_CASHIER_EMAIL"), password: required("TEST_CASHIER_PASSWORD") });
