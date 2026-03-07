import type { ExtensionAPI, ExtensionContext } from "@mariozechner/pi-coding-agent";

import { detectAppearance } from "./detectors.js";
import { loadSettings } from "./settings.js";
import type { ExtensionState } from "./types.js";

const POLL_INTERVAL_MS = 5000;

export default function (pi: ExtensionAPI) {
  let intervalId: ReturnType<typeof setInterval> | null = null;
  let isChecking = false;
  const state: ExtensionState = {
    disabledByExplicitTheme: false,
  };

  async function evaluateAndApply(ctx: ExtensionContext): Promise<void> {
    if (!ctx.hasUI || isChecking) return;

    isChecking = true;

    try {
      const settings = loadSettings(ctx.cwd);
      if (settings.theme) {
        state.disabledByExplicitTheme = true;
        state.lastAppliedTheme = undefined;
        return;
      }

      state.disabledByExplicitTheme = false;

      const detection = await detectAppearance();
      const targetTheme = settings.darkOrLight?.[detection.mode] || detection.mode;

      if (
        state.lastDetected?.mode === detection.mode &&
        state.lastDetected?.source === detection.source &&
        state.lastAppliedTheme === targetTheme
      ) {
        return;
      }

      let appliedTheme = targetTheme;
      let result = ctx.ui.setTheme(targetTheme);

      if (!result.success && targetTheme !== detection.mode) {
        appliedTheme = detection.mode;
        result = ctx.ui.setTheme(detection.mode);
      }

      if (!result.success) {
        appliedTheme = detection.mode;
      }

      state.lastDetected = detection;
      state.lastAppliedTheme = result.success ? appliedTheme : undefined;
    } finally {
      isChecking = false;
    }
  }

  pi.on("session_start", async (_event, ctx) => {
    if (!ctx.hasUI) return;

    await evaluateAndApply(ctx);

    intervalId = setInterval(async () => {
      try {
        await evaluateAndApply(ctx);
      } catch {
        // Ignore polling errors to keep the extension non-intrusive.
      }
    }, POLL_INTERVAL_MS);
  });

  pi.on("session_shutdown", () => {
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }
  });
}
