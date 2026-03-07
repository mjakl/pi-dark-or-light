# pi-dark-or-light

A focused [pi](https://github.com/badlogic/pi-mono) extension that chooses a light or dark theme using a detector chain instead of pi's built-in `COLORFGBG` fallback alone.

## Why this exists

pi currently defaults to `dark` unless `COLORFGBG` is set. That works in some terminals, but it misses better signals available on modern systems.

This extension adds a higher-level detector chain:

1. **If `theme` is explicitly set in `settings.json`, do nothing**
2. **macOS native detection** via `osascript`
3. **Windows native detection** via PowerShell registry query
4. **tmux native detection** via `#{client_theme}`
5. **`DARK_MODE` env var** (`0`/`1`, also accepts `false`/`true`)
6. **`COLORFGBG` heuristic** like pi uses today
7. Fallback to `dark`

If you want custom themes instead of pi's built-in `dark` / `light`, you can map them in `settings.json`.

## Install

### Local path

```bash
pi install ~/Projects/pi-dark-or-light
```

### Development / one-off testing

```bash
pi -e ~/Projects/pi-dark-or-light/src/index.ts
```

## Configuration

### 1. Let the extension manage dark vs light

Do **not** set a top-level `theme` in `settings.json`.

If you do this:

```json
{
  "theme": "my-theme"
}
```

then the extension stays inactive on purpose.

### 2. Optional dark/light theme mapping

Add this to `~/.pi/agent/settings.json` or `.pi/settings.json`:

```json
{
  "dark-or-light": {
    "dark": "dark",
    "light": "light"
  }
}
```

Example with custom themes:

```json
{
  "dark-or-light": {
    "dark": "tokyo-night",
    "light": "github-light"
  }
}
```

If the block is missing, the extension uses pi's built-in `dark` and `light` themes.

If a mapped theme cannot be loaded, the extension falls back to the corresponding built-in theme.

## Behavior

- The extension evaluates the detector chain on startup.
- It re-checks every 5 seconds, so theme changes in macOS, tmux, or config are picked up automatically.
- Project settings override global settings, following pi's normal settings behavior.
- The `dark-or-light` block is deep-merged between global and project settings.

## Notes

### Why Windows is included

You asked whether Windows should get a native detector too. I added one because it is a strong signal and fits the same idea as the macOS detector:

- `AppsUseLightTheme = 0` -> dark
- `AppsUseLightTheme = 1` -> light

### Why Linux desktop detection is not included yet

Linux desktop appearance detection is much less uniform across GNOME, KDE, sway, Hyprland, remote shells, containers, and headless sessions. tmux + env var + `COLORFGBG` already cover many terminal-first Linux setups without baking in desktop-specific assumptions.

## Project structure

```text
src/index.ts       Extension entry point and polling loop
src/detectors.ts   Dark/light detector chain
src/settings.ts    settings.json loading and config parsing
src/types.ts       Shared types
```

## License

MIT
