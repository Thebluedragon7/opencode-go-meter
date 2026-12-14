# Design

## Mode

Operate. The visitor completes a task: read usage, understand cost, check DeepSeek timing. Ambition is precision and restraint, not spectacle.

## Point of view

A quiet instrument, not a dashboard. The panel is a fuel gauge. The popup is a small instrument panel with one anchor (the monthly ring), two interrupt risks (5-hour and weekly), one timing signal (DeepSeek), and one factual ledger (tokens).

## Panel

- Label: `Go 73%`, `Go 27%` or `Go 4%` depending on the metric.
- Warning dot at 75%; critical dot at 90%; `Go limit` with a critical dot when a window is limited.
- No dot in the normal state. No peak indicator in the panel; peak belongs to the popup.
- The panel is quiet; the popup carries detail.

## Popup anatomy

Measured in the nested-shell UI test: **374×466**, content **360×346** at 1280×800. Limited usage measures the same; the offline state is **374×281**. This fits a 768px-tall screen with the panel.

1. Header: `OpenCode Go`; workspace name · plan price; peak chip.
2. Hero: 92px ring, `73%` and `used`; `≈ $43.80 of $60`; `27% left · resets in 1d 23h`.
3. Windows: 5-hour and weekly rows with a roughly 234×5 bar and reset countdown.
4. Divider.
5. DeepSeek: live state, next transition in local time, 328×10 peak strip, next-24-hours schedule.
6. Divider.
7. Tokens: input, output, reasoning; cache footnote; `this device`.
8. Status: `Local data · updated just now`, or the error and last update.
9. Native actions: Refresh now, Open dashboard, Settings. Compact 31px rows.

## Visual system

- Spacing: 8px between sections, 4px inside columns, 16px popup padding.
- Type: system font. Hero ring number 1.35em/700; section titles 0.82em/700; body 0.9em; captions 0.78em at 66% opacity. Tabular figures for numeric labels.
- Color: theme foreground; neutral track `rgba(0.5, 0.5, 0.5, 0.22)`; GNOME accent for healthy progress; `#e5a50a` warning and peak; `#e01b24` critical. Text always carries the meaning.
- The ring and bars are drawn with Cairo; the ring uses the user's GNOME accent color.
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
- `Off-peak is 50% cheaper` is a DeepSeek fact, not a claim about the Go allowance.
- Errors name the next action, not a raw CLI stack trace.

## Accessibility

- Accessible name on the panel summarizes the three windows and current peak state.
- The ring and strip have accessible names; all meaning is also in text.
- Native menu actions are keyboard reachable.
- Contrast: captions remain above 4.5:1 on the native menu surface; status color is never the only signal.
- Test at 1.5× text and 2× scale. Fixed popup width and bar width are deliberate; labels are short to avoid clipping.

## Non-goals in 0.1

Exact dollar accounting, peak/off-peak token split, historical charts, streaks, notifications, translations, GNOME 50, and a Quick Settings tile.
