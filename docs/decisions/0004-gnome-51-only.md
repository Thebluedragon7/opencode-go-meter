# 0004 · Target GNOME Shell 51 only

- Date: 2026-12-14
- Status: accepted

## Context

The development machine runs GNOME Shell 51.2. GNOME 51 removed the `vertical` property, requires synchronous `disable()`, and adds `St.ReducedMotion` and other changes. Claiming older versions without testing would be inaccurate.

## Decision

Ship `shell-version: ["51"]`. Do not claim 50 or a future release.

## Consequences

- Users on older GNOME versions cannot install from EGO.
- Adding GNOME 50 later requires a real test pass and a porting review.
- The GJS type definitions come from `@girs/gnome-shell@51.0.1`.
