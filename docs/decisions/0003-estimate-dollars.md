# 0003 · Estimate dollars from the percentage

- Date: 2026-12-14
- Status: superseded by [0011](0011-remove-estimates.md)

## Context

The local usage endpoint returns whole-number percentages. The OpenCode Console endpoint returns exact `usedMicroCents` and `limitMicroCents`, but reading it requires the Console OAuth credential stored by OpenCode. That credential expires, is broader than usage, and would make the extension responsible for token handling. A sample month was $44.24 exact versus $43.80 from `73% × $60`.

## Decision

Show the percentage as authoritative and derive dollars:

```
estimate = round(percent / 100 × monthlyAllowanceCents)
```

The monthly allowance defaults to $60 for Go/DeepSeek Flash and is configurable. Dollar values are labeled `≈`.

## Consequences

- The extension stays credential-free.
- Dollar values can be off by a few cents relative to the Console.
- The user can set the allowance for Go Plus/Teams or set it to 0 to hide estimates.
- A future opt-in exact mode is possible but must disclose the credential tradeoff.
