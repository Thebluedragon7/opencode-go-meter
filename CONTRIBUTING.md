# Contributing

Thanks for taking the time to improve OpenCode Go Meter.

## Setup

The project uses [mise](https://mise.jdx.dev/) for the toolchain and pnpm for dependencies:

```bash
mise trust
mise install
mise run setup
mise run check
```

`mise.toml` pins Node 24.24.0, pnpm 12.29.0, Python 3.14.10 and uv 0.13.10. Do not add a separate Node or pnpm version file. Python tools such as shexli run in the project-local `.shexli-venv` created with mise's uv; do not install them into the system Python.

## Everyday commands

```bash
mise run check      # prettier, oxlint, typecheck, unit tests
mise run build      # tsc emit + runtime asset staging
mise run pack       # build, zip, verify contents
mise run test-gjs   # GJS gateway integration smoke test
mise run test-ui    # real popup in a nested GNOME Shell
mise run shexli     # official extensions.gnome.org static analysis
mise run dev        # nested shell with fixture data
```

Use `OGM_FAKE_STATE=limited`, `offline`, `no-plan`, `empty-tokens` and similar values with `mise run dev` or `mise run test-ui` inputs to exercise UI states.

## TypeScript and formatting

- TypeScript 7, strict mode, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`, `erasableSyntaxOnly`.
- Relative imports use `.ts`; `tsc` rewrites them to `.js` in `dist/extension`.
- No enums, parameter properties or runtime namespaces. Tests run the TypeScript source directly on Node 24.
- `tsc` is the only transpiler. Do not add a bundler, minifier or source maps to the shipped package.
- Oxlint is used instead of typescript-eslint because the current typescript-eslint release does not support TypeScript 7 yet. Prettier owns formatting.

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
