import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const host = "@earendil-works/pi-coding-agent";
const [floorPrefix, ...extra] = process.argv.slice(2);
if (extra.length) throw new Error("Usage: npm test -- [Pi 1.0.0 npm prefix]");
const hostModules = floorPrefix ? join(resolve(floorPrefix), "node_modules") : fileURLToPath(new URL("../node_modules", import.meta.url));
const expected = floorPrefix ? "1.0.0" : createRequire(import.meta.url)("../package.json").devDependencies[host];
const temp = mkdtempSync(join(tmpdir(), "pi-dark-or-light-test-"));

try {
  const home = join(temp, "home");
  const agentDir = join(home, ".pi", "agent");
  const cwd = join(temp, "workspace");
  mkdirSync(agentDir, { recursive: true });
  mkdirSync(cwd);
  const env = {
    PATH: process.env.PATH,
    HOME: home,
    PI_CODING_AGENT_DIR: agentDir,
    PI_OFFLINE: "1",
    npm_config_cache: join(temp, "npm-cache"),
  };
  const [{ filename }] = JSON.parse(execFileSync("npm", [
    "pack", "--offline", "--ignore-scripts", "--json", "--pack-destination", temp,
  ], { env, encoding: "utf8" }));
  execFileSync("tar", ["-xzf", join(temp, filename), "-C", temp], { env });
  writeFileSync(join(agentDir, "settings.json"), JSON.stringify({
    packages: [join(temp, "package")],
    "dark-or-light": { light: "smoke-light", dark: "smoke-dark" },
  }));

  const harness = join(temp, "harness");
  mkdirSync(harness);
  const testFile = join(harness, "session.test.mjs");
  copyFileSync(new URL("session.test.mjs", import.meta.url), testFile);
  symlinkSync(hostModules, join(harness, "node_modules"), "dir");
  execFileSync(process.execPath, ["--test", testFile], {
    cwd,
    env: { ...env, PI_TEST_VERSION: expected },
    stdio: "inherit",
    timeout: 60_000,
  });
} finally {
  rmSync(temp, { recursive: true, force: true });
}
