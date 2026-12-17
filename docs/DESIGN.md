# Design

## Mode

Operate. The visitor completes a task: read usage, check token composition, time DeepSeek work. Ambition is precision and restraint, not spectacle.

## Point of view

A quiet instrument, not a dashboard. The panel is a fuel gauge. The popup is a small instrument panel with one anchor (the monthly threshold gauge), two interrupt risks (5-hour and weekly), one timing signal (DeepSeek), and one compact token composition (local tokens).

## Panel

- Label: `Go 73%`, `Go 27%`, `Go 4%`, `Go 5%` or `Go 12%` depending on the chosen window.
- Optional detail: a compact reset countdown (`· 4h 39m`) or DeepSeek transition (`· peak in 5h 10m`).
- Warning dot at 75%; critical dot at 90%; `Go limit` with a critical dot when a window is limited. The dot can be turned off in Settings.
- No dot in the normal state. No peak indicator in the panel; peak belongs to the popup.
- The panel is quiet; the popup carries detail.

## Popup anatomy

Measured in the nested-shell UI test: **414×557**, content **400×437** at 1280×800. Limited usage measures the same; the offline state is **414×369**. This fits a 768px-tall screen with the panel.

1. Header: `OpenCode Go`; workspace name; centered peak/holiday chip.
2. Monthly allowance: `% left` as the primary value, one `% used · reset` line, and a thin 356×8 threshold gauge with 75/90 marks.
3. Windows: `5-hour` and `Week` as plain one-line rows with `% used · reset` on the right. No window bars.
4. DeepSeek pricing: live state and next transition in one line, plus a quiet neutral `00–24` timeline with muted peak bands and a now marker. No tick labels.
5. Local tokens: heading with a right-aligned total (`89.38M total`), a thin 356×8 stacked bar for uncached input, output and reasoning, a compact dot legend with values, and the cache-hit caption. Cache reads stay out of the bar because their scale would flatten the other categories. The **Local tokens** heading carries the scope.
6. Status: hidden in the healthy state; shown only for stale/error data.
7. Native actions: Refresh now, Open dashboard, Settings. Compact 31px rows.

## Visual system

- Spacing: 24px between popup sections, 12px between window rows, 6–8px inside text groups, 22px popup padding. No internal dividers; section titles and spacing carry structure. `St.BoxLayout` spacing is reapplied after theme style changes so it is not reset to zero.
- Type: system font. Remaining value 1.2em/700; section titles 0.84em/700; body 0.92em; captions 0.8em at 66% opacity. Tabular figures for numeric labels.
- Color: theme foreground; neutral track `rgba(0.5, 0.5, 0.5, 0.22)`; GNOME accent for healthy progress and the now marker; off-peak green `#2ec27e`, peak orange `#ff7800`, holiday blue `#3584e4`; warning `#e5a50a` and critical `#e01b24`; tokens use input blue `#3584e4`, output green `#2ec27e`, reasoning purple `#9141ac`. Peak timeline bands are muted; the timeline base remains neutral. The gauge thresholds use neutral gray marks.
- The chip is a fixed-height 24px pill with 9px internal gap and centered contents. The timeline is an 8px track with 3px now marker. The token bar is an 8px stacked track with the same rounded ends.
- The gauge, timeline and token bar are drawn with Cairo; the gauge fill and now marker use the user's GNOME accent color in the healthy state.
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
| Token loading   | Data visible; bar hidden; legend values `—`; `Loading tokens…`                    |
| Token error     | Data visible; bar hidden; `Token stats unavailable`                               |
| No local tokens | Token bar hidden; `No local Go usage in this period`                              |

## Copy rules

- Factual, calm, specific. No urgency, no shame, no gamification.
- Percentages and reset times are the only usage figures. No dollar estimates, plan price, auto-renewal status or free-model quotas are inferred; the Console owns billing and plan details.
- The monthly row leads with `% left`; `% used` and reset are supporting context on the next line.
- DeepSeek times follow the configured 24-hour or 12-hour clock format.
- `Off-peak is 50% cheaper` is a DeepSeek fact, not a claim about the Go allowance. It stays in the timeline's accessible description and the README rather than competing with the timeline.
- The panel detail stays compact but keeps minutes (`· 4h 39m`, `· peak in 5h 10m`); the popup carries the full timeline and transition clock.
- Errors name the next action, not a raw CLI stack trace.

## Accessibility

- Accessible name on the panel summarizes the three windows and current peak state.
- The gauge, timeline and token bar have accessible names; the gauge name includes the 75% and 90% thresholds, and the token bar name lists input, output, reasoning and cache-hit values.
- The timeline’s accessible name includes the full peak schedule even though visual tick labels are omitted.
- Native menu actions are keyboard reachable.
- Contrast: captions remain above 4.5:1 on the native menu surface; status color is never the only signal.
- Test at 1.5× text and 2× scale. The popup width is fixed; long transition copy wraps instead of clipping.

## Non-goals

Dollar estimates and billing/auto-renewal status, free-model quotas (not exposed by the local API), peak/off-peak token split, historical charts, streaks, notifications, translations, GNOME 50, and a Quick Settings tile.
