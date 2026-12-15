# 0010 · Reapply BoxLayout spacing after theme updates

- Date: 2026-12-15
- Status: accepted

## Context

Popup section spacing was set on the `Clutter.BoxLayout` manager, but GNOME Shell reapplies CSS layout properties on style changes. The theme handler reset `spacing` to zero, so every section collapsed together even though the source values looked correct.

## Decision

- Centralize horizontal and vertical box creation in helpers that own their spacing.
- Apply the spacing immediately, again after `style-changed` with `connect_after`, and again when the actor is mapped.
- Keep the visual spacing values in the popup source instead of duplicating them in CSS.

## Consequences

- Section rhythm now matches the source values in the nested shell and the real session.
- The popup height increased because the intended whitespace is finally rendered.
- The same helper prevents the chip, window rows, and section stacks from collapsing when the theme changes.
