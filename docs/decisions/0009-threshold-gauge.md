# 0009 · Monthly threshold gauge replaces the ring

- Date: 2026-12-15
- Status: accepted

## Context

The month ring and the remaining percentage repeated the same figure as two competing primary elements. The ring also did not show the 75% warning and 90% critical thresholds used by the panel dot, and it made the popup taller than the rest of the hierarchy needed.

## Decision

- Anchor the popup with a full-width horizontal gauge showing monthly usage.
- Make `% left` the primary number and `% used` the supporting value.
- Draw neutral threshold marks at 75% and 90% on the gauge and include both thresholds in its accessible name.
- Use full-width bars for the 5-hour and weekly windows, with reset countdowns below each bar.
- Remove internal dividers and use a 16px section rhythm instead.

## Consequences

- The popup settled at 545px tall at 1280×800 at this stage (557px after the later token composition bar) with a wider 400px content area and working section spacing; the spacing reset fix is documented in [0010](0010-layout-spacing.md).
- The gauge and timeline share one horizontal measurement language; the later 0.3.0 plain popup replaced the 5-hour and weekly bars with one-line rows.
- The panel warning dot and popup gauge now describe the same thresholds.
- `MeterRing` is removed; `MeterGauge` owns the monthly gauge drawing.
