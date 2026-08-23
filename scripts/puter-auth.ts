/**
 * One-time Puter.com login for Node.js CLI scripts.
 * Opens browser, captures auth token, appends PUTER_AUTH_TOKEN to .env.local.
 *
 * Usage: npm run puter:auth
 */
import { createServer } from "http";
import { readFileSync, writeFileSync, existsSync } from "fs";
import path from "path";
import { loadEnvLocal } from "../src/lib/load-env-local";

const ROOT = path.resolve(import.meta.dirname, "..");
const ENV_PATH = path.join(ROOT, ".env.local");
const GUI_ORIGIN = process.env.PUTER_ORIGIN ?? "https://puter.com";

loadEnvLocal(ROOT);

async function openBrowser(url: string) {
  const open = (await import("open")).default;
  await open(url);
}

function upsertEnv(key: string, value: string) {
  const lines = existsSync(ENV_PATH) ? readFileSync(ENV_PATH, "utf8").split(/\r?\n/) : [];
  let found = false;
  const out = lines.map((line) => {
    if (line.startsWith(`${key}=`)) {
      found = true;
      return `${key}=${value}`;
    }
    return line;
  });
  if (!found) out.push(`${key}=${value}`);
  writeFileSync(ENV_PATH, `${out.filter((l, i, arr) => !(i === arr.length - 1 && l === "")).join("\n")}\n`);
}

async function main() {
  const token = await new Promise<string | null>((resolve) => {
    const server = createServer((req, res) => {
      const url = new URL(req.url ?? "/", "http://localhost");
      const authToken = url.searchParams.get("token");
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end(`<!DOCTYPE html><html><body style="font-family:sans-serif;padding:40px"><h1>Puter auth OK</h1><p>Return to the terminal.</p></body></html>`);
      resolve(authToken);
      server.close();
    });

    server.listen(0, async () => {
      const addr = server.address();
      const port = typeof addr === "object" && addr ? addr.port : 0;
      const redirect = `http://localhost:${port}`;
      const loginUrl = `${GUI_ORIGIN}/?action=authme&redirectURL=${encodeURIComponent(redirect)}`;
      console.log("Opening Puter login in your browser...");
      console.log(loginUrl);
      await openBrowser(loginUrl);
    });

    setTimeout(() => {
      resolve(null);
      server.close();
    }, 120_000);
  });

  if (!token) {
    console.error("Timed out waiting for Puter auth token.");
    process.exit(1);
  }

  upsertEnv("PUTER_AUTH_TOKEN", token);
  upsertEnv("PUTER_ENABLED", "true");
  console.log(`\nSaved PUTER_AUTH_TOKEN to ${ENV_PATH}`);
  console.log("You can now run: npm run review:extraction -- --folder 77");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
