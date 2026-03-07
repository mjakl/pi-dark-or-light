import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { getAgentDir } from "@mariozechner/pi-coding-agent";

import type { DarkOrLightConfig, LoadedSettings } from "./types.js";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function deepMerge<T extends Record<string, unknown>>(base: T, override: Record<string, unknown>): T {
  const result: Record<string, unknown> = { ...base };

  for (const [key, overrideValue] of Object.entries(override)) {
    const baseValue = result[key];

    if (
      isRecord(baseValue) &&
      isRecord(overrideValue)
    ) {
      result[key] = deepMerge(baseValue, overrideValue);
      continue;
    }

    result[key] = overrideValue;
  }

  return result as T;
}

function readJsonFile(filePath: string): Record<string, unknown> {
  try {
    if (!existsSync(filePath)) return {};
    const parsed = JSON.parse(readFileSync(filePath, "utf-8"));
    return isRecord(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function normalizeDarkOrLightConfig(value: unknown): DarkOrLightConfig | undefined {
  if (!isRecord(value)) return undefined;

  const dark = typeof value.dark === "string" && value.dark.trim() ? value.dark.trim() : undefined;
  const light = typeof value.light === "string" && value.light.trim() ? value.light.trim() : undefined;

  return { dark, light };
}

export function loadSettings(cwd: string): LoadedSettings {
  const globalSettingsPath = join(getAgentDir(), "settings.json");
  const projectSettingsPath = join(cwd, ".pi", "settings.json");

  const merged = deepMerge(
    readJsonFile(globalSettingsPath),
    readJsonFile(projectSettingsPath),
  );

  const darkOrLight = normalizeDarkOrLightConfig(
    merged["dark-or-light"] ?? merged.darkOrLight,
  );

  return {
    theme: typeof merged.theme === "string" && merged.theme.trim() ? merged.theme.trim() : undefined,
    darkOrLight,
  };
}

export function hasExplicitTheme(cwd: string): boolean {
  return Boolean(loadSettings(cwd).theme);
}
