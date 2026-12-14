// SPDX-License-Identifier: GPL-2.0-or-later

import { OPENCODE_CONSOLE_PREFIX, OPENCODE_CONSOLE_URL } from './constants.ts';
import { clampPercent, roundPercent } from './format.ts';
import {
    AppError,
    type PanelDisplay,
    type PanelMetric,
    type ServerInfo,
    type ServiceState,
    type StatsRange,
    type StatusLevel,
    type TokenSummary,
    type UsageSnapshot,
    type UsageStatus,
    type UsageWindow,
    type WindowKey,
} from './types.ts';

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord | null {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        return null;
    }

    return value as UnknownRecord;
}

function readString(record: UnknownRecord, key: string): string | null {
    const value = record[key];
    return typeof value === 'string' ? value : null;
}

function readNumber(record: UnknownRecord, key: string): number | null {
    const value = record[key];
    if (typeof value !== 'number' || !Number.isFinite(value)) {
        return null;
    }

    return value;
}

function readTokenCount(record: UnknownRecord, key: string): number {
    if (!(key in record)) {
        return 0;
    }

    const value = record[key];
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
        throw new AppError('protocol');
    }

    return value;
}

function parseTimestamp(value: unknown): Date | null {
    if (typeof value === 'number' && Number.isFinite(value)) {
        return new Date(value);
    }

    if (typeof value === 'string') {
        const milliseconds = Date.parse(value);
        if (Number.isFinite(milliseconds)) {
            return new Date(milliseconds);
        }
    }

    return null;
}

function parseWindow(go: UnknownRecord, key: WindowKey): UsageWindow {
    const window = asRecord(go[key]);
    if (!window) {
        throw new AppError('protocol');
    }

    const percent = readNumber(window, 'percent');
    const resetsAt = parseTimestamp(window.resetsAt);
    if (percent === null || !resetsAt) {
        throw new AppError('protocol');
    }

    return {
        key,
        percent: clampPercent(percent),
        limited: window.limited === true,
        resetsAt,
    };
}

export function parseUsageLimits(raw: unknown, nowMs = Date.now()): UsageSnapshot {
    const root = asRecord(raw);
    if (!root) {
        throw new AppError('protocol');
    }

    const data = asRecord(root.data) ?? root;
    if (data.go === null) {
        throw new AppError('no-plan');
    }

    const go = asRecord(data.go);
    if (!go) {
        throw new AppError('protocol');
    }

    const workspace = asRecord(data.workspace) ?? {};
    return {
        fetchedAt: nowMs,
        workspace: {
            id: readString(workspace, 'id'),
            name: readString(workspace, 'name') ?? '',
            usageUrl: readString(workspace, 'usageURL') ?? readString(workspace, 'usageUrl'),
        },
        rolling: parseWindow(go, 'rolling'),
        weekly: parseWindow(go, 'weekly'),
        monthly: parseWindow(go, 'monthly'),
    };
}

export function parseServerInfo(raw: unknown): ServerInfo {
    const root = asRecord(raw);
    if (!root) {
        throw new AppError('protocol');
    }

    const data = asRecord(root.data) ?? root;
    const version = readString(data, 'version');
    if (!version) {
        throw new AppError('protocol');
    }

    return {
        version,
        pid: readNumber(data, 'pid'),
    };
}

export function parseSessionStats(raw: unknown): TokenSummary {
    const root = asRecord(raw);
    if (!root) {
        throw new AppError('protocol');
    }

    const data = asRecord(root.data) ?? root;
    const models = data.models;
    if (!Array.isArray(models)) {
        throw new AppError('protocol');
    }

    let input = 0;
    let output = 0;
    let reasoning = 0;
    let cacheRead = 0;
    let cacheWrite = 0;

    for (const entry of models) {
        const modelUsage = asRecord(entry);
        if (!modelUsage) {
            throw new AppError('protocol');
        }

        const model = asRecord(modelUsage.model);
        if (!model || readString(model, 'providerID') !== 'opencode-go') {
            continue;
        }

        const tokens = asRecord(modelUsage.tokens);
        if (!tokens) {
            throw new AppError('protocol');
        }

        const cache = asRecord(tokens.cache);
        input += readTokenCount(tokens, 'input');
        output += readTokenCount(tokens, 'output');
        reasoning += readTokenCount(tokens, 'reasoning');
        if (cache) {
            cacheRead += readTokenCount(cache, 'read');
            cacheWrite += readTokenCount(cache, 'write');
        }
    }

    const denominator = input + cacheRead;
    return {
        input,
        output,
        reasoning,
        cacheRead,
        cacheWrite,
        cachedPercent: denominator > 0 ? (cacheRead / denominator) * 100 : 0,
    };
}

export function subtractOneMonthUtc(milliseconds: number): number {
    const date = new Date(milliseconds);
    const targetMonth = date.getUTCMonth() - 1;
    const targetYear = date.getUTCFullYear() + Math.floor(targetMonth / 12);
    const normalizedMonth = ((targetMonth % 12) + 12) % 12;
    const daysInTargetMonth = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate();
    const day = Math.min(date.getUTCDate(), daysInTargetMonth);

    return Date.UTC(
        targetYear,
        normalizedMonth,
        day,
        date.getUTCHours(),
        date.getUTCMinutes(),
        date.getUTCSeconds(),
        date.getUTCMilliseconds(),
    );
}

export function getLocalTimeZone(): string {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return typeof timeZone === 'string' && timeZone.length > 0 ? timeZone : 'UTC';
}

export function buildStatsRange(snapshot: UsageSnapshot | null, nowMs: number): StatsRange {
    const referenceMs = snapshot ? snapshot.monthly.resetsAt.getTime() : nowMs;
    return {
        fromMs: subtractOneMonthUtc(referenceMs),
        toMs: nowMs,
        timeZone: getLocalTimeZone(),
    };
}

export function computeBackoffSeconds(failures: number, intervalSeconds: number): number {
    const interval = Math.max(1, Math.floor(intervalSeconds));
    const exponent = Math.min(8, Math.max(0, failures - 1));
    return Math.min(interval, Math.min(300, 30 * 2 ** exponent));
}

export function deriveUsageStatus(snapshot: UsageSnapshot): UsageStatus {
    const windows: [UsageWindow, UsageWindow, UsageWindow] = [
        snapshot.rolling,
        snapshot.weekly,
        snapshot.monthly,
    ];
    let binding: UsageWindow = windows[0];
    for (const window of windows) {
        if (window.percent > binding.percent) {
            binding = window;
        }
    }

    const limited = windows.some((window) => window.limited || window.percent >= 100);
    let level: StatusLevel = 'ok';
    if (limited) {
        level = 'limited';
    } else if (binding.percent >= 90) {
        level = 'critical';
    } else if (binding.percent >= 75) {
        level = 'warning';
    }

    return { level, binding: limited || level !== 'ok' ? binding.key : null };
}

export function getLeastRemainingPercent(snapshot: UsageSnapshot): number {
    const remaining = [snapshot.rolling, snapshot.weekly, snapshot.monthly].map(
        (window) => 100 - window.percent,
    );
    return Math.max(0, Math.min(...remaining));
}

export function getPanelMetricWindow(snapshot: UsageSnapshot, metric: PanelMetric): UsageWindow {
    if (metric === 'rolling-left') {
        return snapshot.rolling;
    }

    if (metric === 'weekly-left') {
        return snapshot.weekly;
    }

    if (metric === 'least-left') {
        return [snapshot.rolling, snapshot.weekly, snapshot.monthly].reduce((least, window) =>
            window.percent > least.percent ? window : least,
        );
    }

    return snapshot.monthly;
}

export function getPanelDisplay(state: ServiceState, metric: PanelMetric): PanelDisplay {
    if (!state.limits) {
        return { text: 'Go —', level: 'unknown', dot: null };
    }

    const status = deriveUsageStatus(state.limits);
    if (status.level === 'limited') {
        return { text: 'Go limit', level: 'limited', dot: 'critical' };
    }

    let value: number;
    if (metric === 'monthly-left') {
        value = 100 - state.limits.monthly.percent;
    } else if (metric === 'rolling-left') {
        value = 100 - state.limits.rolling.percent;
    } else if (metric === 'weekly-left') {
        value = 100 - state.limits.weekly.percent;
    } else if (metric === 'least-left') {
        value = getLeastRemainingPercent(state.limits);
    } else {
        value = state.limits.monthly.percent;
    }

    return {
        text: `Go ${roundPercent(value)}%`,
        level: status.level,
        dot:
            status.level === 'warning'
                ? 'warning'
                : status.level === 'critical'
                  ? 'critical'
                  : null,
    };
}

export function getDashboardUrl(snapshot: UsageSnapshot | null): string {
    const url = snapshot?.workspace.usageUrl ?? '';
    return url.startsWith(OPENCODE_CONSOLE_PREFIX) ? url : OPENCODE_CONSOLE_URL;
}
