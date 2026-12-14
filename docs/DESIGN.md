# Design

## Mode

Operate. The visitor completes a task: read usage, understand cost, check DeepSeek timing. Ambition is precision and restraint, not spectacle.

## Point of view

A quiet instrument, not a dashboard. The panel is a fuel gauge. The popup is a small instrument panel with one anchor (the monthly threshold gauge), two interrupt risks (5-hour and weekly), one timing signal (DeepSeek), and one factual ledger (tokens).

## Panel

- Label: `Go 73%`, `Go 27%`, `Go 4%`, `Go 5%` or `Go 12%` depending on the chosen window.
- Optional detail: a compact reset countdown (`· 1d`) or DeepSeek transition (`· peak in 5h`).
- Warning dot at 75%; critical dot at 90%; `Go limit` with a critical dot when a window is limited. The dot can be turned off in Settings.
- No dot in the normal state. No peak indicator in the panel; peak belongs to the popup.
- The panel is quiet; the popup carries detail.

## Popup anatomy

Measured in the nested-shell UI test: **414×460**, content **400×340** at 1280×800. Limited usage measures the same; the offline state is **414×316**. This fits a 768px-tall screen with the panel.

1. Header: `OpenCode Go`; workspace name; centered peak/holiday chip.
2. Hero: `This month`, reset countdown, `27% left`, `73% used`, and a full-width 356×12 threshold gauge with 75/90 marks. The optional `≈ $43.80 of $60` estimate sits below the gauge.
3. Windows: `5-hour` and `Week` rows with a full-width 356×6 bar, percentage on the label line, and reset countdown below the bar.
4. DeepSeek pricing: live state, a next-peak range line, a compact countdown line, a local-day `00–24` timeline with amber peak bands and a moving now marker, and local-time tick labels.
5. Local tokens: input, output, reasoning; cache footnote; `this device`.
6. Status: hidden in the healthy state; shown only for stale/error data.
7. Native actions: Refresh now, Open dashboard, Settings. Compact 31px rows.

## Visual system

- Spacing: 24px between popup sections, 18px between window rows, 5–8px inside text groups, 22px popup padding. The local-day timeline uses 16px between title, status, countdown, strip and tick labels. No internal dividers; section titles and spacing carry structure.
- Type: system font. Remaining value 1.35em/700; used value 0.9em/600; section titles 0.84em/700; body 0.92em; captions 0.8em at 66% opacity; timeline ticks 0.74em. Tabular figures for numeric labels.
- Color: theme foreground; neutral track `rgba(0.5, 0.5, 0.5, 0.22)`; GNOME accent for healthy progress and the now marker; off-peak green `#2ec27e`, peak orange `#ff7800`, holiday blue `#3584e4`; warning `#e5a50a` and critical `#e01b24`. The gauge thresholds use neutral gray marks so they remain visible over any status fill.
- The chip is a fixed-height 24px pill with 9px internal gap and centered contents. The timeline is a 12px track with 3px now marker.
- The gauge, bars and timeline are drawn with Cairo; the gauge fill and now marker use the user's GNOME accent color in the healthy state.
- No nested cards. No decorative dividers.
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
| Limited         | Panel `Go limit`; gauge and windows show the limited window; reset countdown      |
| Token loading   | Data visible; token values `—`; `Loading tokens…`                                 |
| Token error     | Data visible; `Token stats unavailable`                                           |

## Copy rules

- Factual, calm, specific. No urgency, no shame, no gamification.
- `≈` for estimates. `this device` for local token scope.
- Dollar estimates are optional and muted. The percentage is the primary truth.
- The monthly hero leads with `% left`; `% used` is supporting context on the same line.
- `Off-peak is 50% cheaper` is a DeepSeek fact, not a claim about the Go allowance. It stays in the timeline's accessible description and the README rather than competing with the timeline.
- The panel detail is compact (`· 1d`, `· peak in 5h`); the popup carries the full transition time.
- Errors name the next action, not a raw CLI stack trace.

## Accessibility

- Accessible name on the panel summarizes the three windows and current peak state.
- The gauge and strip have accessible names; the gauge name includes the 75% and 90% thresholds.
- Native menu actions are keyboard reachable.
- Contrast: captions remain above 4.5:1 on the native menu surface; status color is never the only signal.
- Test at 1.5× text and 2× scale. The popup width is fixed; long transition copy wraps instead of clipping.

## Non-goals in 0.1

Exact dollar accounting, peak/off-peak token split, historical charts, streaks, notifications, translations, GNOME 50, and a Quick Settings tile.
