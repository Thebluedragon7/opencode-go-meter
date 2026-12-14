# 0009 · Adopt Biome and local quality hooks

- Date: 2026-12-15
- Status: accepted; supersedes [0002](0002-typescript-7-oxlint.md)

## Context

The project used Prettier for formatting and oxlint for correctness linting. They serve different purposes, but Biome 2.6 now covers both, including TypeScript, JavaScript, JSON, CSS, YAML and Markdown. Biome also has type-aware rules that do not depend on the TypeScript compiler, which matters because `typescript-eslint` still does not support TypeScript 7.

The repository is a single private GNOME extension rather than a published npm package. Changesets would add per-change metadata and npm-oriented release steps for no benefit. The repository uses SHA-256 Git objects, which git-cliff 2.14.2 cannot read (`unknown object format 'sha256'`).

## Decision

- Replace Prettier and oxlint with **Biome 2.6.11**. One `biome.json` owns formatting and linting; `scripts/verify-package.mjs` and shexli continue to enforce EGO-specific package rules.
- Add **Lefthook 2.3.3** for local hooks and **commitlint 21.3.0** with `@commitlint/config-conventional`:
    - `commit-msg` validates conventional commit messages.
    - `pre-commit` runs Biome on staged files and re-stages safe fixes.
    - `pre-push` runs `mise run check`, `mise run test-gjs` and `mise run shexli`.
- Use **changelogen 0.6.2** in preview-only mode (`mise run changelog`) to generate release notes from conventional commits. It uses the Git CLI and works with SHA-256. `CHANGELOG.md` remains curated at release time.
- Do not add Changesets.

## Consequences

- One formatter/linter tool and one lockfile dependency replace two.
- Local commits and pushes are guarded without changing CI; CI continues to run `mise run check`, `mise run pack` and `mise run shexli`.
- `mise run hooks` is required once per clone. Hooks can be bypassed with `LEFTHOOK=0`.
- Shexli remains on pre-push rather than pre-commit because it packs the extension and may install its Python environment on first use.
- Changelogen previews rather than rewriting the curated changelog; release tagging/version bumping remains a deliberate release step.
