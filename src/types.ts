export type AppearanceMode = "dark" | "light";

export interface DetectionResult {
  mode: AppearanceMode;
  source: string;
}

export interface DarkOrLightConfig {
  dark?: string;
  light?: string;
}

export interface LoadedSettings {
  darkOrLight?: DarkOrLightConfig;
}

export interface ExtensionState {
  lastDetected?: DetectionResult;
  lastAppliedTheme?: string;
}
