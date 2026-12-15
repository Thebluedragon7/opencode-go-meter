# 0011 · Remove dollar estimates

- Date: 2026-12-15
- Status: accepted

## Context

The popup estimated dollar usage from the whole-number percentage and a configured monthly allowance. The figure could differ from the Console and still looked precise, so it was not a trustworthy second source of truth. The local OpenCode API exposes neither exact billing amounts nor auto-renewal status or free-model quotas.

## Decision

- Remove the popup dollar estimate, the `show-estimate` and `monthly-allowance-cents` settings, estimate math and their documentation.
- Remove the static `plan-price-cents` setting and price line; it only decorated the About text.
- Keep percentages and reset times from the local API as the sole usage figures.
- Do not infer auto-renewal status or free-model limits. The Console remains the place for billing, plan and quota details.
- Replace the single-line local token ledger with a compact composition bar, total and dot legend so input, output and reasoning shares are readable at a glance.

## Consequences

- The extension stays credential-free and avoids showing approximate dollar figures as if they were authoritative.
- Users who want exact spend, renewal or free-tier quota details use **Open dashboard**.
- Cache reads stay out of the token bar because their much larger count would flatten the other categories; the cache-hit caption still reports them.
- Settings no longer have an Estimates group or plan price field.
