# Architecture

## Shape

```
GNOME Shell
  extension.ts
    ├─ UsageService ──► CliGateway ──► `opencode api GET …` ──► local OpenCode
    ├─ peak-hours.ts + holidays.ts (pure)
    └─ PanelIndicator
         └─ PopupContent
              ├─ MeterGauge (St.DrawingArea + Cairo)
              ├─ PeakStrip  (St.DrawingArea + Cairo)
              └─ TokenBar   (St.DrawingArea + Cairo)
```

The extension has no network client. Authentication is delegated to OpenCode's own CLI; the extension never reads the server password or any API key.

## Data sources

- `GET /api/experimental/usage/limits`: rolling, weekly and monthly percentages, `limited`, `resetsAt`, workspace name and dashboard URL.
- `GET /api/experimental/session/stats?from=&to=&timezone=`: per-model tokens. Only models with `providerID === "opencode-go"` are summed.
- `GET /api/info`: OpenCode version, used by the preferences connection test.

The local endpoints are experimental. Parsers validate shape and surface `AppError('protocol')` or `AppError('unsupported')` instead of crashing.

## Gateway

`CliGateway` resolves the configured binary (absolute path, `PATH`, or common install locations), spawns:

```
opencode api GET <fixed path>
```

with `Gio.Subprocess`, no shell, fixed arguments, stdout/stderr pipes, an 8s/20s timeout and a `Gio.Cancellable`. `cancelAll()` is synchronous and is called from `UsageService.stop()` during `disable()`. Stderr is classified into short error codes; raw stack traces never reach the UI.

## Refresh

- Limits: 300s default (60–600s setting), plus a refresh when the popup opens if older than 30s.
- Failures: 30s, 60s, 120s, 240s, 300s backoff, capped by the poll interval.
- Limited window: a one-shot timer refreshes just after the earliest reset.
- Monthly stats: on popup open, cached for 5 minutes, never polled in the background. The 3s query cannot block the panel or usage rendering.
- State is in memory only. There is no disk cache.

## State and errors

`ServiceState` holds limits, the last limits error, stats, stats loading/error, timestamps and refresh flags. `AppErrorCode` maps to user copy in `errors.ts`. Cancelled requests are ignored. Stale data remains visible with a status line.

## UI

`PanelIndicator` builds the panel button, popup section and native actions. The extension places it in the left, center or right panel box from the `panel-position` setting; changing the setting recreates the indicator in the new box while keeping the usage service state. The label composes a `panel-metric` value with an optional `panel-detail` reset countdown or DeepSeek transition; a minute timer keeps the detail current. `PopupContent` owns the custom actor tree and updates labels/bars on state or clock changes. The drawing widgets use Cairo; the gauge fill and timeline now marker pick up the GNOME accent color.

The popup is fixed at 400px of content and 414px total. Measured height with all sections is 557px at 1280×800; the offline state is 369px. Both fit a 768px screen with the top panel. `St.BoxLayout` spacing is reapplied on style changes and mapping because the theme handler otherwise resets it. The token composition bar uses the same 356×8 drawing language as the gauge and timeline.

## Build

- TypeScript 7, `tsc` only. No bundler, no minification, no source maps.
- `src/` → `dist/extension/`; `static/` and `schemas/*.gschema.xml` are staged; `glib-compile-schemas --strict --dry-run` validates the schema without shipping `gschemas.compiled` (GNOME Shell compiles it on install).
- `scripts/pack.mjs` uses `fflate` to write a files-only zip; this includes nested directories and the schema source that `gnome-extensions pack` omits in this environment.
- `scripts/verify-package.mjs` enforces the runtime package contract: no TS/tests/scripts/node_modules/maps, no forbidden imports, no `console.log`, matching version strings.

## Testing

1. Unit tests on Node 24's native TypeScript support: peak boundaries, holidays, local-day timeline ranges, time zones, token formatting, parsers, CLI classification, panel metrics and details, backoff.
2. GJS smoke test: the real gateway class against a fake `opencode` binary.
3. UI test: a dev-only test extension opens the real popup in a nested headless shell and asserts labels, panel position/detail, token-bar geometry/accessibility and allocation sizes.
4. Live smoke test: the actual local CLI, gated by an environment variable.
5. Manual: light/dark, 1×/2×, long workspace names, limited/offline/no-plan states, enable/disable cycles.
