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
  theme?: string;
  darkOrLight?: DarkOrLightConfig;
}

export interface ExtensionState {
  disabledByExplicitTheme: boolean;
  lastDetected?: DetectionResult;
  lastAppliedTheme?: string;
}
