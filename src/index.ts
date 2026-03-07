import type { ExtensionAPI, ExtensionContext } from "@mariozechner/pi-coding-agent";

import { detectAppearance } from "./detectors.js";
import { loadSettings } from "./settings.js";
import type { ExtensionState } from "./types.js";

const POLL_INTERVAL_MS = 5000;

export default function (pi: ExtensionAPI) {
  let intervalId: ReturnType<typeof setInterval> | null = null;
  let isChecking = false;
  const state: ExtensionState = {};

  async function evaluateAndApply(ctx: ExtensionContext): Promise<void> {
    if (!ctx.hasUI || isChecking) return;

    isChecking = true;

    try {
      const settings = loadSettings(ctx.cwd);

      const detection = await detectAppearance(settings.darkOrLight?.default);
      const targetTheme = settings.darkOrLight?.[detection.mode] || detection.mode;

      if (
        state.lastDetected?.mode === detection.mode &&
        state.lastDetected?.source === detection.source &&
        state.lastAppliedTheme === targetTheme
      ) {
        return;
      }

      let appliedTheme: string | undefined;
      let result: { success: boolean; error?: string } = { success: false };

      const targetThemeObject = ctx.ui.getTheme(targetTheme);
      if (targetThemeObject) {
        result = ctx.ui.setTheme(targetThemeObject);
        if (result.success) {
          appliedTheme = targetTheme;
        }
      }

      if (!result.success && targetTheme !== detection.mode) {
        const fallbackThemeObject = ctx.ui.getTheme(detection.mode);
        if (fallbackThemeObject) {
          result = ctx.ui.setTheme(fallbackThemeObject);
          if (result.success) {
            appliedTheme = detection.mode;
          }
        }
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
