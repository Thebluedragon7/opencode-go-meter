# Design

## Mode

Operate. The visitor completes a task: read usage, understand cost, check DeepSeek timing. Ambition is precision and restraint, not spectacle.

## Point of view

A quiet instrument, not a dashboard. The panel is a fuel gauge. The popup is a small instrument panel with one anchor (the monthly ring), two interrupt risks (5-hour and weekly), one timing signal (DeepSeek), and one factual ledger (tokens).

## Panel

- Label: `Go 73%`, `Go 27%`, `Go 4%`, `Go 5%` or `Go 12%` depending on the chosen window.
- Optional detail: a compact reset countdown (`· 1d`) or DeepSeek transition (`· peak in 5h`).
- Warning dot at 75%; critical dot at 90%; `Go limit` with a critical dot when a window is limited. The dot can be turned off in Settings.
- No dot in the normal state. No peak indicator in the panel; peak belongs to the popup.
- The panel is quiet; the popup carries detail.

## Popup anatomy

Measured in the nested-shell UI test: **374×454**, content **360×334** at 1280×800. Limited usage measures the same; the offline state is **374×283**. This fits a 768px-tall screen with the panel.

1. Header: `OpenCode Go`; workspace name; centered peak/holiday chip.
2. Hero: 92px ring, `73%` and `used`; `27% left`; `resets in 1d 14h`; optional muted `≈ $43.80 of $60` estimate.
3. Windows: `5-hour` and `Week` rows with a roughly 228×5 bar and reset countdown.
4. Divider.
5. DeepSeek: live state, one next-transition line, a local-day `00–24` timeline with amber peak bands and a moving now marker, and local-time tick labels.
6. Divider.
7. Local tokens: input, output, reasoning; cache footnote; `this device`.
8. Status: hidden in the healthy state; shown only for stale/error data.
9. Native actions: Refresh now, Open dashboard, Settings. Compact 31px rows.

## Visual system

- Spacing: 12px between popup sections, 8px between window rows, 3–4px inside text columns, 16px popup padding. The local-day timeline uses 8px between title, status, strip and tick labels.
- Type: system font. Hero ring number 1.35em/700; remaining value 1.05em/600; section titles 0.82em/700; body 0.9em; captions 0.78em at 66% opacity; timeline ticks 0.68em. Tabular figures for numeric labels.
- Color: theme foreground; neutral track `rgba(0.5, 0.5, 0.5, 0.22)`; GNOME accent for healthy progress and the now marker; `#e5a50a` warning and peak; `#e01b24` critical. Text always carries the meaning.
- The chip is a fixed-height 22px pill with 6px internal gap and centered contents. The timeline is a 10px track with 3px now marker.
- The ring, bars and timeline are drawn with Cairo; the ring and now marker use the user's GNOME accent color.
- No nested cards. One-pixel dividers and spacing carry structure.
- No custom motion. Native menu animation only.

## States

| State           | Presentation                                                                      |
| --------------- | --------------------------------------------------------------------------------- |
| First load      | `Go …`; popup empty state `Connecting to OpenCode…`; peak section still available |
| Live            | Full data                                                                         |
| Stale           | Data remains; status says offline and when it was last updated; panel dims        |
| Offline         | Empty state `OpenCode is not running`; peak section remains                       |
| No plan         | `No OpenCode Go plan`; dashboard action                                           |
| Unsupported API | `Unsupported OpenCode API`; update guidance                                       |
| Limited         | Panel `Go limit`; hero and windows show the limited window; reset countdown       |
| Token loading   | Data visible; token values `—`; `Loading tokens…`                                 |
| Token error     | Data visible; `Token stats unavailable`                                           |

## Copy rules

- Factual, calm, specific. No urgency, no shame, no gamification.
- `≈` for estimates. `this device` for local token scope.
- Dollar estimates are optional and muted. The percentage is the primary truth.
- `Off-peak is 50% cheaper` is a DeepSeek fact, not a claim about the Go allowance.
- The panel detail is compact (`· 1d`, `· peak in 5h`); the popup carries the full transition time.
- Errors name the next action, not a raw CLI stack trace.

## Accessibility

- Accessible name on the panel summarizes the three windows and current peak state.
- The ring and strip have accessible names; all meaning is also in text.
- Native menu actions are keyboard reachable.
- Contrast: captions remain above 4.5:1 on the native menu surface; status color is never the only signal.
- Test at 1.5× text and 2× scale. Fixed popup width and bar width are deliberate; labels are short to avoid clipping.

## Non-goals in 0.1

Exact dollar accounting, peak/off-peak token split, historical charts, streaks, notifications, translations, GNOME 50, and a Quick Settings tile.
