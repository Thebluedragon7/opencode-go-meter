# 0006 · Build the extension zip with fflate

- Date: 2026-12-14
- Status: accepted; compiled schema removed by [0007](0007-schema-source-only.md)

## Context

`gnome-extensions pack` on this GNOME 51.2 installation omitted `lib/`, `ui/`, `LICENSE` and `schemas/gschemas.compiled` unless each path was passed separately. Even with `--extra-source=schemas`, the compiled schema was omitted. The resulting package installed but had no compiled settings schema.

## Decision

Build a files-only zip from `dist/extension` with `fflate`. Stage runtime assets, compile the schema with `glib-compile-schemas`, and verify the archive contents before release.

## Consequences

- The package includes nested runtime directories; the compiled schema was later dropped in favor of schema source (see 0007).
- The zip has no explicit directory entries; `gnome-extensions install` accepts it.
- No extra system packaging dependency beyond Node and `glib-compile-schemas`.
- EGO receives a standard zip regardless of how it was produced.
