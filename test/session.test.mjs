import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate } from "node:timers/promises";
import { createAgentSession, SessionManager, VERSION } from "@earendil-works/pi-coding-agent";

assert.equal(VERSION, process.env.PI_TEST_VERSION);

for (const mode of ["tui", "rpc", "json", "print"]) {
  test(`Pi ${VERSION} ${mode}: ${mode === "tui" ? "applies and polls for themes" : "does not touch themes or poll"}`, async (t) => {
    process.env.DARK_MODE = "light";
    const { session, extensionsResult } = await createAgentSession({
      sessionManager: SessionManager.inMemory(),
      noTools: true,
    });
    t.after(() => session.dispose());
    assert.deepEqual(extensionsResult.errors, []);

    const lookups = [];
    let theme = "initial";
    const errors = [];
    t.mock.timers.enable({ apis: ["setInterval"] });
    const poll = t.mock.method(globalThis, "setInterval");
    // Record UI effects even in modes that would ignore theme operations in the CLI.
    await session.bindExtensions({
      mode,
      uiContext: {
        getTheme(name) {
          lookups.push(name);
          return { name };
        },
        setTheme(next) {
          theme = next.name;
          return { success: true };
        },
      },
      onError: (error) => errors.push(error),
    });
    assert.deepEqual(errors, []);

    if (mode === "tui") {
      assert.equal(theme, "smoke-light", "applies the configured theme on startup");
      process.env.DARK_MODE = "dark";
      t.mock.timers.tick(5000);
      await setImmediate();
      assert.equal(theme, "smoke-dark", "applies the new theme on the next poll");
    } else {
      assert.deepEqual(lookups, []);
      assert.equal(theme, "initial");
      assert.equal(poll.mock.callCount(), 0, "does not schedule polling");
    }
  });
}
