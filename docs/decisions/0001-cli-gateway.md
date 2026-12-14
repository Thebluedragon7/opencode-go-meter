# 0001 · Use the OpenCode CLI as the only gateway

- Date: 2026-12-14
- Status: accepted

## Context

The local OpenCode server supports HTTP Basic auth with a generated password in a 0600 `service.json`. It also supports a pairing flow that redeems a short-lived code for a session token, but that token is used as the Basic password, grants full server access, and is only revoked by changing the server password. The public Go usage API supports Bearer API keys, but it returns only percentages and requires an outbound request and a stored inference-capable key.

## Decision

Use `opencode api GET <fixed path>` for all reads. The extension never reads `service.json`, API keys, cookies or OAuth credentials.

## Consequences

- Authentication and credential storage remain OpenCode's responsibility.
- The extension spawns a user-owned binary with fixed arguments and no shell. This needs careful timeout/cancel/cleanup handling and a pref for the binary path.
- A typical limits read is 0.5–0.8s instead of 0.4s. That is acceptable at a 5-minute interval.
- EGO review sees an external process. The rationale must be documented and the process must exit cleanly.
- If OpenCode ships a scoped read-only local token, a future `TokenGateway` can be added behind the same interface.
