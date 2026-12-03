/**
 * Runs once when the Node.js server starts. In demo mode (DEMO_MODE=1) it sets up the
 * in-memory sample database; in every other environment it does nothing.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.DEMO_MODE !== "1") return;
  const { initDemoDatabase } = await import("./demo/database");
  await initDemoDatabase();
  console.info("[demo] Sample data loaded. Sign in with demo@ledgerly.app / demo-password");
}
