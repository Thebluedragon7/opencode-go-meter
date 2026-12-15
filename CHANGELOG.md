# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [0.3.0] - 2026-12-15

### Added

- 24-hour and 12-hour clock format setting for DeepSeek transitions.

### Changed

- Reworked the popup into a plain GNOME status menu: one monthly gauge, quiet window rows, a neutral DeepSeek timeline and a compact token composition bar.
- Replaced the local token ledger line with a total, an 8px stacked input/output/reasoning bar, a labeled dot legend and the cache-hit caption. Cache reads stay out of the bar so they do not flatten the other categories.
- Removed the redundant “this device” caption; the **Local tokens** heading carries the scope.
- Billing, auto-renewal and free-model quotas stay in the OpenCode Console because the local API does not expose them.

### Removed

- Dollar estimates, the static plan price and the related settings, formatting helpers and documentation. Percentages and reset times from the local API are the only usage figures shown.

### Fixed

- Reapplied `St.BoxLayout` spacing after theme style changes so sections no longer collapse together.

## [0.2.1] - 2026-12-15

### Fixed

- Added spacing between the status chip dot and its label.

## [0.2.0] - 2026-12-15

### Added

- Local Lefthook hooks for Conventional Commits, staged Biome checks and pre-push validation.
- Changelog preview task backed by changelogen.
- Panel label customization for monthly, 5-hour, weekly and least-remaining metrics, with optional reset or DeepSeek transition detail.
- Optional warning dot, panel detail and dollar-estimate settings.
- Local-day DeepSeek timeline with a moving now marker and local-time ticks.

### Changed

- Replaced Prettier and oxlint with Biome 2.6.
- Simplified the popup hierarchy: optional estimates, no plan price in the header, no repeated peak schedule text, and a fixed-height status chip.
- Replaced the monthly ring with a threshold gauge, made the window bars full width, and moved reset countdowns below their bars.
- Widened and re-spaced the popup for more breathing room, and increased the status-chip gap.
- Color-coded the DeepSeek timeline: green for off-peak, orange for peak, and the accent color for now.
- Moved the plan price from the popup header to About.

### Fixed

- Preference spinners now initialize from their saved values instead of showing 0.

## [0.1.0] - 2026-12-14

### Added

- GNOME Shell 51 panel indicator with monthly used, monthly remaining and least-remaining metrics.
- Popup with monthly allowance ring, estimated dollar value, 5-hour and weekly windows, and reset countdowns.
- DeepSeek peak/off-peak state, next transition, next-24-hours strip, and 2026–2027 Chinese public holiday support.
- Local token breakdown with cache hit rate, scoped to this device.
- CLI-only gateway that delegates authentication to `opencode api` and never reads credentials.
- Preferences for panel position (left, center, right; default left), panel metric, poll interval, allowance estimate, plan price, peak section, token section and OpenCode binary.
- Unit tests, GJS gateway smoke test, nested-shell UI test, fixture-based dev states and package verification.

### Changed

- Relicensed the project under GPL-2.0-or-later.
