# Contributing

Thanks for taking the time to improve OpenCode Go Meter.

## Development prerequisites

Installing and using the extension only needs GNOME Shell 51 and OpenCode. Building, testing and debugging from source also needs:

- GNOME Shell 51, `gjs`, `gnome-extensions`, `gsettings`, `glib-compile-schemas` and `dbus-run-session`.
- The Mutter development kit for the nested Wayland shell used by `mise run dev` and `mise run test-ui`: `mutter-devkit` on Arch and Fedora, or `mutter-dev-bin` on Debian and Ubuntu. Without it, GNOME Shell cannot start the nested shell. `OGM_HEADLESS=1 mise run dev` skips the window but still requires the devkit.
- `unzip` for package verification (`mise run pack`).
- `mise` for the pinned toolchain. `mise install` provides Node, pnpm, Python, uv and Lefthook.

On Debian and Ubuntu, `glib-compile-schemas` is provided by `libglib2.0-bin`. The CI workflow installs `libglib2.0-bin` and `unzip`; CI does not run the nested-shell tasks.

## Setup

The project uses [mise](https://mise.jdx.dev/) for the toolchain and pnpm for dependencies:

```bash
mise trust
mise install
mise run setup
mise run hooks
mise run check
```

`mise.toml` pins Node 24.24.0, pnpm 12.29.0, Python 3.14.10, uv 0.13.10 and Lefthook 2.3.3. Do not add a separate Node or pnpm version file. Python tools such as shexli run in the project-local `.shexli-venv` created with mise's uv; do not install them into the system Python.

## Everyday commands

```bash
mise run check      # Biome, typecheck, unit tests
mise run hooks      # install local Lefthook hooks
mise run build      # tsc emit + runtime asset staging
mise run pack       # build, zip, verify contents
mise run test-gjs   # GJS gateway integration smoke test
mise run test-ui    # real popup in a nested GNOME Shell
mise run shexli     # official extensions.gnome.org static analysis
mise run changelog  # preview conventional-commit release notes
mise run dev        # nested shell with fixture data
```

Use `OGM_FAKE_STATE=limited`, `offline`, `no-plan`, `empty-tokens` and similar values with `mise run dev` or `mise run test-ui` inputs to exercise UI states.

## TypeScript and formatting

- TypeScript 7, strict mode, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`, `erasableSyntaxOnly`.
- Relative imports use `.ts`; `tsc` rewrites them to `.js` in `dist/extension`.
- No enums, parameter properties or runtime namespaces. Tests run the TypeScript source directly on Node 24.
- `tsc` is the only transpiler. Do not add a bundler, minifier or source maps to the shipped package.
- Biome 2.6 owns formatting and linting. `biome.json` matches the existing style: four spaces, single quotes, semicolons, trailing commas and 100-column lines.
- Biome runs across TypeScript, JavaScript, JSON, Markdown, YAML and CSS. GJS-only test harnesses are excluded from linting because they use shell globals.

## Local hooks

Lefthook installs local Git hooks with `mise run hooks`:

- `commit-msg`: commitlint enforces Conventional Commits.
- `pre-commit`: Biome checks and formats staged files, then re-stages safe fixes.
- `pre-push`: `mise run check`, `mise run test-gjs` and `mise run shexli`.

Use `LEFTHOOK=0 git commit` only when you intentionally need to bypass the hooks. `mise run test-ui` is not in pre-push because it needs a running GNOME Shell; run it manually for UI changes.

Release notes are previewed with `mise run changelog` and generated from conventional commits by changelogen. Keep `CHANGELOG.md` curated at release time; there is no Changesets workflow.

## Code style

- Four spaces, single quotes, semicolons, trailing commas.
- Keep shell-only imports out of `prefs.ts` and GTK/Adw imports out of the shell runtime. `scripts/verify-package.mjs` enforces this.
- Do not add optional chaining or broad try/catch around APIs that are guaranteed to exist. Catch only at I/O boundaries and convert to `AppError`.
- No `console.log` in runtime code. Errors are represented in the UI; unexpected failures should not dump credentials or raw CLI stack traces.
- Keep GJS adapter code thin and pure logic testable without `gi://`.
- Add tests for any behavior that changes a number, a time boundary, an error state or a panel metric.

## Data source rules

- Use only the local OpenCode CLI with fixed read-only arguments.
- Never read the OpenCode server password, API keys, cookies or account OAuth tokens.
- Never add telemetry, analytics, remote logging or clipboard access.
- The only browser navigation is the user-initiated **Open dashboard** action.

## Updating holiday data

DeepSeek excludes Chinese public holidays from peak pricing. The holiday ranges live in `src/lib/holidays.ts` and are interpreted in Asia/Shanghai. When the State Council publishes the next year's schedule:

1. Add the year's ranges with the official notice as the source comment.
2. Update `HOLIDAY_DATA_LAST_YEAR`.
3. Add boundary tests in `tests/unit/peak-hours.test.ts`.
4. Note the change in the changelog.

Make-up working days that fall on weekends remain off-peak under DeepSeek's Monday–Friday UTC rule.

## Testing checklist

Before opening a pull request:

```bash
mise run check
mise run test-gjs
mise run test-ui
mise run pack
mise run shexli
```

UI changes should be checked in light and dark themes, at 1× and 2× scale, with a long workspace name, and in the limited/offline states.

## Review and EGO

This extension is intended for extensions.gnome.org. Keep the package small and explainable:

- Every runtime file must be reviewable JavaScript emitted by `tsc`.
- Do not add unused files, generated boilerplate, placeholder lifecycle methods or imaginary APIs.
- Keep `metadata.json` accurate: `shell-version` only claims tested releases.
- Maintain GPL-2.0-or-later licensing and SPDX headers.
- Verify enable/disable cycles leave no timers, subprocesses or signal handlers behind.
- The maintainer must be able to explain every change; AI-assisted work is held to the same standard as hand-written work.

## License

By contributing, you agree that your contribution is licensed under GPL-2.0-or-later.
