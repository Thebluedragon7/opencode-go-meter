# 0008 · DeepSeek timeline shows the local day

- Date: 2026-12-15
- Status: accepted

## Context

The first popup used a next-24-hours strip that always began at the current time, so the now marker sat at the left edge and the strip did not answer “where are we today?” The surrounding copy repeated the state, next transition and peak windows in three places.

## Decision

- Draw the timeline for the local calendar day, from local midnight to the next local midnight, with a now marker at the current position.
- Show peak bands in amber, a next-peak range above the track, and a compact countdown line below it.
- Use local-time tick labels at 00, 06, 12, 18 and 24.
- Keep the full peak schedule in the strip's accessible name rather than repeating it visually.
- Handle 23/25-hour DST days by taking the end of the range from the local calendar, not by adding a fixed 24 hours.

## Consequences

- The timeline answers both “what time is it?” and “when is the next peak?” without a separate schedule paragraph.
- The timeline is empty on a holiday; the chip and status line carry the holiday explanation.
- The next transition line still covers a peak that begins after the current local day.
