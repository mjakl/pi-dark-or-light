export type AppearanceMode = "dark" | "light";

export interface DetectionResult {
  mode: AppearanceMode;
  source: string;
}

export interface DarkOrLightConfig {
  dark?: string;
  light?: string;
  default?: AppearanceMode;
}

export interface LoadedSettings {
  darkOrLight?: DarkOrLightConfig;
}

export interface ExtensionState {
  lastDetected?: DetectionResult;
  lastAppliedTheme?: string;
}
