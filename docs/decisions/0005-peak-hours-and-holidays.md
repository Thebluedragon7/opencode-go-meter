# 0005 · Peak hours use UTC weekdays and Shanghai holidays

- Date: 2026-12-14
- Status: accepted

## Context

DeepSeek publishes peak hours as 01:00–04:00 and 06:00–10:00 UTC, Monday–Friday, excluding Chinese public holidays. The holiday dates are published in Beijing time. The extension runs in any local time zone and must handle midnight/DST boundaries without a timezone library.

## Decision

- Evaluate peak windows in UTC.
- Evaluate holiday membership by the Asia/Shanghai calendar date, using the fixed UTC+8 offset (China has no daylight saving).
- Ship 2026 and 2027 holiday ranges from the State Council notices.
- Treat make-up working days that fall on weekends as off-peak, because DeepSeek's rule is Monday–Friday in UTC.
- Compute peak segments by sampling the absolute timeline at one-minute resolution, which avoids local-midnight arithmetic and stays correct across DST (see [0008](0008-local-day-timeline.md) for the local-day presentation).

## Consequences

- The peak section is accurate to the minute and works in any time zone.
- Holiday data must be updated annually; the UI discloses the covered years.
- The exact hour at which a holiday begins/ends is interpreted in Beijing time, which is the official basis for the dates.
