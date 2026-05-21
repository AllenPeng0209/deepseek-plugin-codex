import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = path.join(ROOT, "plugins", "deepseek-flash", "scripts", "deepseek-delegate.mjs");

function run(args, options = {}) {
  return spawnSync(process.execPath, [SCRIPT, ...args], {
    cwd: ROOT,
    env: {
      ...process.env,
      ...options.env
    },
    encoding: "utf8"
  });
}

test("route command emits JSON decision", () => {
  const result = run(["route", "--json", "Explain this error message."]);

  assert.equal(result.status, 0, result.stderr);
  const payload = JSON.parse(result.stdout);
  assert.equal(payload.delegate, true);
  assert.equal(payload.category, "simple");
});

test("run command refuses complex work unless forced", () => {
  const result = run(["run", "--json", "Refactor the entire repository and update every test."], {
    env: { DEEPSEEK_API_KEY: "" }
  });

  assert.equal(result.status, 2);
  const payload = JSON.parse(result.stdout);
  assert.equal(payload.delegate, false);
  assert.match(payload.message, /kept in Codex/i);
});

test("setup command reports readiness without requiring network", () => {
  const result = run(["setup", "--json"], {
    env: { DEEPSEEK_API_KEY: "" }
  });

  assert.equal(result.status, 0, result.stderr);
  const payload = JSON.parse(result.stdout);
  assert.equal(payload.ready, false);
  assert.equal(payload.checks.apiKey.available, false);
});
