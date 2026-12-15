// SPDX-License-Identifier: GPL-2.0-or-later

export const EXTENSION_UUID = 'opencode-go-meter@thebluedragon7.github.io';
export const EXTENSION_NAME = 'OpenCode Go Meter';
export const EXTENSION_VERSION = '0.3.0';
export const SETTINGS_SCHEMA_ID = 'org.gnome.shell.extensions.opencode-go-meter';

export const OPENCODE_CONSOLE_URL = 'https://opencode.ai/console';
export const OPENCODE_CONSOLE_PREFIX = 'https://opencode.ai/';

export const API_INFO_PATH = '/api/info';
export const API_USAGE_LIMITS_PATH = '/api/experimental/usage/limits';
export const API_SESSION_STATS_PATH = '/api/experimental/session/stats';

export const LIMITS_TIMEOUT_SECONDS = 8;
export const STATS_TIMEOUT_SECONDS = 20;

export const STATS_CACHE_MS = 5 * 60 * 1000;
export const POPUP_STALE_MS = 30 * 1000;
export const POPUP_TICK_SECONDS = 15;
export const MAX_BACKOFF_SECONDS = 300;

/** DeepSeek peak windows, in minutes from 00:00 UTC. End is exclusive. */
export const PEAK_WINDOWS_UTC = [
    [60, 240],
    [360, 600],
] as const;

export const WINDOW_LABELS = {
    rolling: '5-hour window',
    weekly: 'Weekly window',
    monthly: 'Monthly allowance',
} as const;

export const WINDOW_SHORT_LABELS = {
    rolling: '5h',
    weekly: 'Weekly',
    monthly: 'Monthly',
} as const;

export const PANEL_METRICS = [
    'monthly-used',
    'monthly-left',
    'rolling-left',
    'weekly-left',
    'least-left',
] as const;
export const PANEL_DETAILS = ['none', 'reset', 'deepseek'] as const;
export const PANEL_POSITIONS = ['left', 'center', 'right'] as const;
export const TIME_FORMATS = ['24h', '12h'] as const;

export const DEFAULT_OPENCODE_BINARY = 'opencode';
