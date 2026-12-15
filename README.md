# OpenCode Go Meter

A calm, plain GNOME status-menu meter for OpenCode Go usage, local token counts, and DeepSeek peak hours. No dashboard and no speculative dollar estimates.

The panel shows the metric and optional secondary detail you choose. Click it for a popup with the monthly allowance, 5-hour and weekly windows, a local-day DeepSeek timeline, and the local token composition bar.

![OpenCode Go Meter popup showing the monthly allowance, 5-hour and weekly rows, DeepSeek timeline and local token breakdown](docs/screenshots/popup-healthy.png)

The screenshots come from nested-shell captures against fixture data and a demo workspace. See [Screenshots](#screenshots) for panel detail, limited, offline and preferences views.

## Status

Version 0.3.0, targeting GNOME Shell 51. The extension is not yet published on extensions.gnome.org.

## Features

- **Plain popup**: one monthly allowance gauge, quiet 5-hour and weekly rows, a neutral DeepSeek timeline, and a local token composition bar. No cards or dashboard widgets.
- **Panel usage**: monthly used or remaining, 5-hour or weekly remaining, or the least remaining of the three windows.
- **Panel detail**: optionally append a compact reset countdown or the next DeepSeek transition.
- **Monthly gauge**: a full-width allowance gauge with 75% and 90% threshold marks.
- **Panel position**: place the meter on the left, center or right of the top panel.
- **All three Go windows**: 5-hour, weekly and monthly percentages with reset times.
- **Local tokens**: a compact composition bar for input, output and reasoning tokens from this device, with cache hit rate.
- **DeepSeek hours**: live peak/off-peak state, next transition, a local-day timeline with a now marker, and 2026–2027 Chinese public holidays.
- **Clock format**: choose 24-hour or 12-hour time for DeepSeek transitions.
- **Zero configuration**: reads usage through the local OpenCode CLI. No API key, cookie or login.
- **Local only**: no telemetry and no remote requests from the extension. No credentials are read, stored or logged.

## Screenshots

### Panel secondary detail

The optional secondary detail appears next to the panel metric. Choose **Reset countdown** or **DeepSeek transition** in Settings.

| Reset countdown                                                                                 | DeepSeek transition                                                                                        |
| ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| ![Top panel reading Go 73% with a 21h reset countdown](docs/screenshots/panel-detail-reset.png) | ![Top panel reading Go 73% with the next DeepSeek peak in 12h](docs/screenshots/panel-detail-deepseek.png) |

### Popup states

| Limited                                                                                 | Offline                                                                |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| ![Popup with the monthly and 5-hour limits reached](docs/screenshots/popup-limited.png) | ![Popup while OpenCode is offline](docs/screenshots/popup-offline.png) |

### Preferences

![OpenCode Go Meter preferences showing Panel, Popup content with the clock format setting, and Refresh](docs/screenshots/preferences.png)

## Requirements

- GNOME Shell 51.
- OpenCode 2.5 or newer, with its background service running and an active OpenCode Go subscription.
- The `opencode` binary available in the session `PATH`, or set explicitly in Settings.
- Optional for development: `mise`, `pnpm` and the GNOME Shell development packages (see [Development](#development)).

The extension calls the local OpenCode server through `opencode api`. It does not bundle or install OpenCode.

## Install from source

```bash
mise trust
mise install
mise run setup
mise run hooks
mise run check
mise run pack
gnome-extensions install --force dist/opencode-go-meter@thebluedragon7.github.io.shell-extension.zip
```

Enable **OpenCode Go Meter** in the Extensions app. On Wayland, a newly installed extension may require signing out and back in before the shell discovers it.

## How it works

The extension uses two read-only local endpoints through the OpenCode CLI:

| Data                                                                | Source                            |
| ------------------------------------------------------------------- | --------------------------------- |
| Usage percentages, limit state, resets, workspace and dashboard URL | `/api/experimental/usage/limits`  |
| Token totals for the current allowance period                       | `/api/experimental/session/stats` |

Authentication is delegated to OpenCode's own CLI. The extension passes fixed arguments to `opencode api`; it never reads the local server password, API keys or browser cookies. See [PRIVACY.md](PRIVACY.md).

### Usage without speculative figures

The usage endpoint returns whole-number percentages and reset times, so the extension shows those directly and does not estimate dollar amounts. Billing, auto-renewal status and free-model quotas are not exposed by the local API; use **Open dashboard** for Console billing and plan details.

### Tokens are local

The allowance is workspace-wide, but token counts come from the OpenCode history on this device. The popup’s **Local tokens** heading marks the scope without repeating a second label. The thin bar shows the relative share of uncached input, output and reasoning tokens. Cache reads stay out of the bar because their much larger count would flatten the other categories; the cache-hit rate is shown below it.

### DeepSeek peak hours

DeepSeek prices peak hours at 01:00–04:00 and 06:00–10:00 UTC, Monday to Friday, excluding Chinese public holidays. Off-peak is 50% cheaper. The extension computes the state locally from the official schedule and holiday dates for 2026–2027, and shows a local-day timeline with the current time marked. The section is informational for DeepSeek API pricing; OpenCode Go's included allowance is metered by OpenCode itself.

## Settings

| Setting           | Default      | Purpose                                                                |
| ----------------- | ------------ | ---------------------------------------------------------------------- |
| Panel metric      | Monthly used | Monthly used/remaining, 5-hour or weekly remaining, or least remaining |
| Secondary detail  | None         | None, reset countdown, or the next DeepSeek transition                 |
| Panel position    | Left         | Left, center, or right section of the top panel                        |
| Warning dot       | On           | Orange at 75% used, red at 90% or when a window is limited             |
| Poll interval     | 300 s        | How often to read usage limits                                         |
| Show peak hours   | On           | DeepSeek timeline, state and next transition                           |
| Show local tokens | On           | Token section in the popup                                             |
| Clock format      | 24-hour      | 24-hour or 12-hour DeepSeek transition times                           |
| OpenCode binary   | `opencode`   | Command or absolute path                                               |

## Development

Everything goes through mise:

```bash
mise trust
mise install
mise run setup      # pnpm install --frozen-lockfile
mise run hooks      # install local Lefthook hooks (commitlint, Biome, shexli)
mise run check      # Biome, typecheck, unit tests
mise run build      # tsc + stage runtime assets
mise run pack       # build, zip, verify package contents
mise run test-gjs   # real Gio.Subprocess gateway smoke test
mise run test-ui    # open the real popup in a nested headless shell
mise run shexli     # shexli static analysis in an isolated .shexli-venv
mise run changelog  # preview conventional-commit release notes
mise run dev        # nested GNOME Shell with fixture data
OGM_USE_REAL=1 mise run dev  # nested shell against real OpenCode
```

Local hooks are optional per clone: `mise run hooks` installs commitlint on commit messages, Biome on staged files, and check/GJS/shexli on push. Bypass them with `LEFTHOOK=0` when necessary.

Nested-shell tasks (`mise run dev`, `mise run test-ui`) need the Mutter development kit: `mutter-devkit` on Arch or Fedora, or `mutter-dev-bin` on Debian or Ubuntu. They also need GNOME Shell 51, `gjs`, `gnome-extensions`, `dbus-run-session`, `glib-compile-schemas` and `unzip`; on Debian and Ubuntu, `glib-compile-schemas` is in `libglib2.0-bin`. These are development-only requirements and are not needed to install or use the extension. See [CONTRIBUTING.md](CONTRIBUTING.md#development-prerequisites) for details.

`mise run dev` uses a fake `opencode` binary and fixture data by default, so UI work is deterministic. Set `OGM_FAKE_STATE=warning`, `critical`, `limited`, `no-plan`, `empty-tokens`, `offline`, `auth`, `unsupported`, or `cli-failed` to exercise other states. `OGM_HEADLESS=1` runs the nested shell without a window.

The repository uses TypeScript 7 and pnpm 12, both pinned by `mise.toml`. TypeScript is compiled with `tsc` only: no bundler, no minifier, and the extension package contains readable JavaScript. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Testing

- **Unit tests**: peak boundaries, weekends and Chinese holidays, Kathmandu/UTC clock formatting, token formatting, response parsing, CLI error classification, panel metrics, panel detail, panel placement and backoff.
- **GJS smoke test**: real `Gio.Subprocess` gateway against a fake `opencode` binary.
- **UI test**: opens the real popup in a nested GNOME Shell and verifies the panel label, menu size, gauge/timeline/token-bar allocation, peak, token and panel-detail labels.
- **Live smoke test**: `OPENCODE_GO_METER_LIVE=1 mise exec -- pnpm test:live` against the running local OpenCode service.

## Packaging notes

`scripts/pack.mjs` builds the zip with `fflate` so the GSettings schema source and nested runtime directories are included reliably. `scripts/verify-package.mjs` rejects TypeScript sources, tests, scripts, source maps, forbidden imports, compiled schemas and missing runtime files.

The extension package contains only runtime JavaScript, `metadata.json`, `stylesheet.css`, the schema source, and `LICENSE`.

## Troubleshooting

- **OpenCode CLI not found**: set the binary path in Settings. `mise run test-ui` shows the expected behavior with fixtures.
- **OpenCode is not running**: start OpenCode; the panel keeps the last reading and marks it stale.
- **No Go plan**: the workspace has no active OpenCode Go subscription.
- **Unsupported API**: update OpenCode to 2.5 or newer.
- **Limit reached**: wait for the reset shown in the popup. The panel clears shortly after the reset.

## License

GPL-2.0-or-later. Copyright © 2026 Milan Gurung. See [LICENSE](LICENSE).

OpenCode, DeepSeek and GNOME are trademarks of their respective owners. This project is not affiliated with OpenCode or DeepSeek.
