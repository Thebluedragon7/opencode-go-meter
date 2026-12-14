# Privacy

OpenCode Go Meter is designed to be local first.

## What the extension reads

- Usage percentages, resets, workspace name and dashboard URL through the local OpenCode CLI.
- Token totals from the local OpenCode history through the local usage endpoint.
- Your extension settings from dconf.

The extension does **not** read, store or log:

- OpenCode server passwords or pairing tokens.
- API keys or browser cookies.
- Clipboard contents.
- Session prompts, message text, file contents or paths.
- Telemetry or analytics.

## What leaves the device

Nothing, from the extension. It makes no internet requests and contacts only the local OpenCode CLI. The CLI itself may contact OpenCode to read account usage; that traffic is controlled by OpenCode and covered by its own privacy policy.

The **Open dashboard** action opens `opencode.ai` in your default browser. That is a user-initiated browser navigation, not a request from the extension.

## Storage

The extension stores only its preferences in dconf under `org.gnome.shell.extensions.opencode-go-meter`. Usage readings are kept in memory for the current shell session and are discarded when the extension is disabled or the session ends. There is no history database, cache file, or telemetry identifier.

## Permissions and processes

The extension spawns the configured `opencode` binary with fixed read-only arguments. It does not use a shell, does not pass user-controlled arguments, and terminates the process on timeout or disable. It does not run privileged commands.

## Contact

Report privacy issues at the repository issue tracker:
https://github.com/Thebluedragon7/opencode-go-meter/issues
