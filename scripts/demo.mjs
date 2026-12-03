// Builds and starts the app in demo mode: in-memory sample data, no database or sign-up needed.
// Usage: npm run demo            (serves on http://localhost:3200, override with PORT)
import { spawnSync, spawn } from "node:child_process";

const port = process.env.PORT ?? "3200";
const env = { ...process.env, DEMO_MODE: "1", NEXT_PUBLIC_DEMO_MODE: "1" };

// NEXT_PUBLIC_* values are inlined at build time, so the demo flag must be set for the build too.
const build = spawnSync("npx", ["next", "build"], { stdio: "inherit", shell: true, env });
if (build.status !== 0) process.exit(build.status ?? 1);

const child = spawn("npx", ["next", "start", "-p", port], { stdio: "inherit", shell: true, env });
child.on("exit", (code) => process.exit(code ?? 0));
