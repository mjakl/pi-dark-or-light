import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";

import { detectAppearance } from "./detectors.js";
import { loadSettings } from "./settings.js";
import {
  extractTerminalDefaultColorResponses,
  TERMINAL_DEFAULT_COLOR_QUERY_SEQUENCE,
  type RgbColor,
} from "./terminal-colors.js";
import type { ExtensionState } from "./types.js";

const POLL_INTERVAL_MS = 5000;
const TERMINAL_COLOR_QUERY_TIMEOUT_MS = 500;

export default function (pi: ExtensionAPI) {
  let intervalId: ReturnType<typeof setInterval> | null = null;
  let isChecking = false;
  const state: ExtensionState = {};

  function applyTheme(ctx: ExtensionContext, themeName: string): boolean {
    const theme = ctx.ui.getTheme(themeName);
    return theme ? ctx.ui.setTheme(theme).success : false;
  }

  function queryTerminalBackgroundColor(ctx: ExtensionContext): Promise<RgbColor | undefined> {
    if (!ctx.hasUI || !process.stdout.isTTY) return Promise.resolve(undefined);

    return new Promise((resolve) => {
      let settled = false;
      let pending = "";
      let timeoutId: ReturnType<typeof setTimeout>;
      let unsubscribe: (() => void) | undefined;

      const finish = (color?: RgbColor) => {
        if (settled) return;

        settled = true;
        clearTimeout(timeoutId);
        unsubscribe?.();
        resolve(color);
      };

      unsubscribe = ctx.ui.onTerminalInput((data) => {
        const extracted = extractTerminalDefaultColorResponses(pending + data);
        pending = extracted.pending;

        let background: RgbColor | undefined;
        for (const response of extracted.responses) {
          if (response.kind === "background") background = response.color;
        }

        if (background) finish(background);

        if (extracted.text.length === 0 && (pending || extracted.responses.length > 0)) {
          return { consume: true };
        }

        if (pending || extracted.responses.length > 0 || extracted.text !== data) {
          return { data: extracted.text };
        }

        return undefined;
      });

      timeoutId = setTimeout(() => finish(), TERMINAL_COLOR_QUERY_TIMEOUT_MS);

      try {
        process.stdout.write(TERMINAL_DEFAULT_COLOR_QUERY_SEQUENCE);
      } catch {
        finish();
      }
    });
  }

  async function evaluateAndApply(ctx: ExtensionContext): Promise<void> {
    if (!ctx.hasUI || isChecking) return;

    isChecking = true;

    try {
      const settings = loadSettings(ctx.cwd);

      const detection = await detectAppearance(settings.darkOrLight?.default, {
        queryTerminalBackgroundColor: () => queryTerminalBackgroundColor(ctx),
      });
      const targetTheme = settings.darkOrLight?.[detection.mode] || detection.mode;

      if (
        state.lastDetected?.mode === detection.mode &&
        state.lastDetected?.source === detection.source &&
        state.lastAppliedTheme === targetTheme
      ) {
        return;
      }

      let appliedTheme: string | undefined;

      if (applyTheme(ctx, targetTheme)) {
        appliedTheme = targetTheme;
      } else if (targetTheme !== detection.mode && applyTheme(ctx, detection.mode)) {
        appliedTheme = detection.mode;
      }

      state.lastDetected = detection;
      state.lastAppliedTheme = appliedTheme;
    } finally {
      isChecking = false;
    }
  }

  pi.on("session_start", async (_event, ctx) => {
    // Hosts before Pi 0.78.1 expose hasUI but not mode.
    const mode = "mode" in ctx ? ctx.mode : undefined;
    if (mode ? mode !== "tui" : !ctx.hasUI) return;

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
