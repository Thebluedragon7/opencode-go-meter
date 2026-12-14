# 0002 · TypeScript 7 with oxlint

- Date: 2026-12-14
- Status: superseded by [0009](0009-biome-and-hooks.md)

## Context

TypeScript 7.0.2 is the current compiler and ships native platform binaries. `typescript-eslint@8.75.0` declares a peer range of `>=4.8.4 <6.1.0`, so it does not support TypeScript 7. EGO accepts TypeScript if the shipped JavaScript is readable; it does not require a particular compiler.

## Decision

- Pin TypeScript 7.0.2.
- Use `tsc` only; no bundler, minifier or source maps in the package.
- Use oxlint 1.98 for correctness linting and Prettier for formatting.
- Run unit tests directly on Node 24's TypeScript type stripping.
- Use `erasableSyntaxOnly` so the same source is valid under Node's stripping and `tsc` emit.
- Add `rewriteRelativeImportExtensions` so `.ts` imports in source become `.js` in the package.

## Consequences

- We give up type-aware ESLint rules until typescript-eslint supports TypeScript 7. Strict `tsc` and the unit tests cover most of the same ground.
- The emitted JavaScript is reviewable and source files are not shipped.
- Relative imports in source use `.ts`; the build rewrites them.
