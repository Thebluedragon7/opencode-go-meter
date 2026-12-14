# 0007 · Ship GSettings schema source, not gschemas.compiled

- Date: 2026-12-14
- Status: accepted

## Context

shexli, the static analyzer used for extensions.gnome.org reviews, reports `EGO-P-006` when a package includes `schemas/gschemas.compiled`. GNOME Shell 45+ compiles `schemas/*.gschema.xml` with `glib-compile-schemas --strict` itself when installing or updating an extension.

## Decision

- Validate the schema at build time with `glib-compile-schemas --strict --dry-run`.
- Copy only `schemas/*.gschema.xml` into `dist/extension` and the release zip.
- Reject `schemas/gschemas.compiled` in `scripts/verify-package.mjs`.
- Compile the schema inside the temporary install directory in the dev shell and UI test harness, matching what GNOME Shell does on install.

## Consequences

- The extension package contains no compiled schema cache, satisfying `EGO-P-006`.
- `gnome-extensions install` still produces a working compiled schema in the user's extension directory.
- Test harnesses that copy `dist/extension` directly must compile the schema in their temporary copy, as `scripts/dev-shell.sh` and `scripts/run-ui-tests.mjs` now do.
