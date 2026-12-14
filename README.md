# OpenCode Go Meter

A calm GNOME Shell panel meter for OpenCode Go usage, estimated allowance value, local token counts, and DeepSeek peak hours.

The panel shows the metric and optional detail you choose. Click it for a popup with monthly, 5-hour and weekly usage, reset countdowns, a local-day DeepSeek timeline, and token usage from this device.

![Popup showing monthly, weekly and 5-hour usage](docs/screenshots/popup-healthy.png)

The screenshots use fixture data and a demo workspace. See also [limited usage](docs/screenshots/popup-limited.png) and [OpenCode offline](docs/screenshots/popup-offline.png).

## Status

Version 0.1.0, targeting GNOME Shell 51. The extension is not yet published on extensions.gnome.org.

## Features

- **Panel usage**: monthly used or remaining, 5-hour or weekly remaining, or the least remaining of the three windows.
- **Panel detail**: optionally append a compact reset countdown or the next DeepSeek transition.
- **Monthly gauge**: a full-width allowance gauge with 75% and 90% threshold marks.
- **Panel position**: place the meter on the left, center or right of the top panel.
- **All three Go windows**: 5-hour, weekly and monthly percentages with reset times.
- **Optional allowance estimate**: `≈ $43.80 of $60`, hidden by default; derived from the authoritative percentage.
- **Local tokens**: input, output and reasoning tokens from this device, with cache hit rate.
- **DeepSeek hours**: live peak/off-peak state, next transition, a local-day timeline with a now marker, and 2026–2027 Chinese public holidays.
- **Zero configuration**: reads usage through the local OpenCode CLI. No API key, cookie or login.
- **Local only**: no telemetry and no remote requests from the extension. No credentials are read, stored or logged.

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

### Money is optional and estimated

Dollar estimates are off by default. When enabled in Settings, the local API's whole percentage is multiplied by the configured monthly allowance:

`73% × $60 = ≈ $43.80`

The exact meter on the OpenCode Console can differ by a few cents because it uses unrounded micro-cents. The percentage is authoritative; dollar values are labeled with `≈`. Set the monthly allowance in Settings to match your plan. The plan price is shown in About, not in the popup header.

### Tokens are local

The allowance is workspace-wide, but token counts come from the OpenCode history on this device. The popup labels the token section **this device** so the two scopes are not confused.

### DeepSeek peak hours

DeepSeek prices peak hours at 01:00–04:00 and 06:00–10:00 UTC, Monday to Friday, excluding Chinese public holidays. Off-peak is 50% cheaper. The extension computes the state locally from the official schedule and holiday dates for 2026–2027, and shows a local-day timeline with the current time marked. The section is informational for DeepSeek API pricing; OpenCode Go's included allowance is metered by OpenCode itself.

## Settings

| Setting               | Default      | Purpose                                                                |
| --------------------- | ------------ | ---------------------------------------------------------------------- |
| Panel metric          | Monthly used | Monthly used/remaining, 5-hour or weekly remaining, or least remaining |
| Secondary detail      | None         | None, reset countdown, or the next DeepSeek transition                 |
| Panel position        | Left         | Left, center, or right section of the top panel                        |
| Warning dot           | On           | Orange at 75% used, red at 90% or when a window is limited             |
| Poll interval         | 300 s        | How often to read usage limits                                         |
| Show dollar estimates | Off          | Optional local allowance estimate; percentage remains authoritative    |
| Monthly allowance     | $60.00       | Used only when dollar estimates are shown                              |
| Plan price            | $10.00/mo    | Shown in About                                                         |
| Show peak hours       | On           | DeepSeek timeline, state and next transition                           |
| Show local tokens     | On           | Token section in the popup                                             |
| OpenCode binary       | `opencode`   | Command or absolute path                                               |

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

- **Unit tests**: peak boundaries, weekends and Chinese holidays, Kathmandu/UTC clock formatting, allowance math, token formatting, response parsing, CLI error classification, panel metrics, panel detail, panel placement and backoff.
- **GJS smoke test**: real `Gio.Subprocess` gateway against a fake `opencode` binary.
- **UI test**: opens the real popup in a nested GNOME Shell and verifies the panel label, menu size, gauge/bar/timeline allocation, optional estimate, peak, token and panel-detail labels.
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
