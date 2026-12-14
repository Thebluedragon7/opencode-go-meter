# OpenCode Go Meter

## Users

Developers running OpenCode Go with DeepSeek models on GNOME 51. They check the panel between tasks, want to avoid hitting a 5-hour or weekly limit mid-work, care what the subscription is consuming, and may be cost-sensitive enough to schedule work around DeepSeek's peak pricing. They are technical, privacy-conscious and likely to inspect the source.

## Product

A GNOME Shell panel indicator and popup. The panel answers "how much is left?"; the popup answers "what is it costing me, how many tokens did I use, and is now peak?". It reads usage through the local OpenCode CLI, not through an API key or browser session.

## Constraints

- GNOME Shell 51 only. St and Clutter in the shell; GTK 4 and libadwaita in preferences.
- OpenCode's local usage endpoints are experimental; the extension must degrade gracefully.
- Monthly token stats take about three seconds; the UI must render usage immediately and load tokens asynchronously.
- GNOME Shell extensions are reviewed; the package must be readable JavaScript, must not bundle binaries, and must not collect telemetry.
- The extension does not store credentials and makes no remote requests.

## Ethical stance

- Local only. No telemetry, analytics, clipboard access or credential storage.
- Estimates are labeled `≈`; the percentage is authoritative.
- Calm defaults: no notifications, no streaks, no gamification, no red until a limit is near.
- The user chooses the panel position, metric, optional detail and refresh interval.
- Dollar estimates are opt-in and secondary; the percentage is always the primary truth.
- The token section states its scope: this device, not the whole workspace.

## Success

- An existing Go user needs zero configuration.
- The three questions are answered in under five seconds without opening the OpenCode Console.
- The extension has no measurable idle cost and no errors across enable/disable cycles.
- The package passes EGO review with only factual corrections.

## Open questions

- Should an opt-in exact-spend mode read OpenCode's Console credential? It would improve dollar precision but broaden the secret surface.
- Is a peak/off-peak token split worth the extra stats queries?
- Should GNOME 50 be supported after testing?
- Should the panel show the binding window instead of a stable monthly metric when 5-hour usage is high?
