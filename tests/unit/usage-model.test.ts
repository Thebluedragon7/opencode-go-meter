// SPDX-License-Identifier: GPL-2.0-or-later

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
    buildStatsRange,
    computeBackoffSeconds,
    deriveUsageStatus,
    getDashboardUrl,
    getPanelDisplay,
    getPanelMetricWindow,
    getLeastRemainingPercent,
    parseServerInfo,
    parseSessionStats,
    parseUsageLimits,
    subtractOneMonthUtc,
} from '../../src/lib/usage-model.ts';
import {
    AppError,
    type ServiceState,
    type UsageSnapshot,
    type UsageWindow,
    type WindowKey,
} from '../../src/lib/types.ts';

function fixture(name: string): unknown {
    return JSON.parse(readFileSync(new URL(`../fixtures/${name}`, import.meta.url), 'utf8'));
}

function window(key: WindowKey, percent: number, limited = false): UsageWindow {
    return {
        key,
        percent,
        limited,
        resetsAt: new Date(Date.UTC(2026, 11, 16, 9, 48, 9)),
    };
}

function snapshot(
    rolling: number,
    weekly: number,
    monthly: number,
    limited?: WindowKey,
): UsageSnapshot {
    return {
        fetchedAt: Date.UTC(2026, 11, 14, 13, 0, 0),
        workspace: {
            id: 'wrk_demo',
            name: 'Demo Workspace',
            usageUrl: 'https://opencode.ai/console/wrk_demo/activity/overview',
        },
        rolling: window('rolling', rolling, limited === 'rolling'),
        weekly: window('weekly', weekly, limited === 'weekly'),
        monthly: window('monthly', monthly, limited === 'monthly'),
    };
}

function state(limits: UsageSnapshot | null): ServiceState {
    return {
        limits,
        limitsError: null,
        lastLimitsAt: limits ? Date.UTC(2026, 11, 14, 13, 0, 0) : null,
        isRefreshingLimits: false,
        stats: null,
        statsWindow: null,
        statsError: null,
        statsLoading: false,
        lastStatsAt: null,
    };
}

test('parses a healthy usage response', () => {
    const now = Date.UTC(2026, 11, 14, 13, 0, 0);
    const snapshot = parseUsageLimits(fixture('usage-healthy.json'), now);
    assert.equal(snapshot.fetchedAt, now);
    assert.equal(snapshot.workspace.name, 'Demo Workspace');
    assert.equal(
        snapshot.workspace.usageUrl,
        'https://opencode.ai/console/wrk_demo/activity/overview',
    );
    assert.equal(snapshot.monthly.percent, 73);
    assert.equal(snapshot.weekly.percent, 4);
    assert.equal(snapshot.rolling.percent, 0);
    assert.equal(snapshot.monthly.resetsAt.toISOString(), '2026-12-16T09:48:09.000Z');
});

test('parses ISO reset timestamps and clamps percentages', () => {
    const snapshot = parseUsageLimits({
        data: {
            workspace: { name: 'Demo' },
            go: {
                rolling: { percent: 120, limited: false, resetsAt: '2026-12-14T18:05:45.000Z' },
                weekly: { percent: -4, limited: false, resetsAt: '2026-12-21T00:00:00.000Z' },
                monthly: { percent: 73, limited: false, resetsAt: '2026-12-16T09:48:09.000Z' },
            },
        },
    });

    assert.equal(snapshot.rolling.percent, 100);
    assert.equal(snapshot.weekly.percent, 0);
    assert.equal(snapshot.rolling.resetsAt.toISOString(), '2026-12-14T18:05:45.000Z');
});

test('reports a missing Go plan as no-plan', () => {
    assert.throws(
        () => parseUsageLimits(fixture('usage-no-plan.json')),
        (error) => error instanceof AppError && error.code === 'no-plan',
    );
});

test('parses server info', () => {
    const info = parseServerInfo(fixture('info.json'));
    assert.equal(info.version, '2.5.1');
    assert.equal(info.pid, 12345);
});

test('sums only OpenCode Go models in session stats', () => {
    const stats = parseSessionStats(fixture('session-stats.json'));
    assert.equal(stats.input, 73_441_320);
    assert.equal(stats.output, 6_452_232);
    assert.equal(stats.reasoning, 9_485_129);
    assert.equal(stats.cacheRead, 5_074_141_627);
    assert.equal(stats.cacheWrite, 0);
    assert.ok(stats.cachedPercent > 98 && stats.cachedPercent < 99);
});

test('rejects malformed session stats', () => {
    assert.throws(
        () => parseSessionStats({ data: { models: 'nope' } }),
        (error) => error instanceof AppError && error.code === 'protocol',
    );
});

test('subtracts one UTC month with day clamping', () => {
    assert.equal(
        subtractOneMonthUtc(Date.UTC(2026, 11, 16, 9, 48, 9)),
        Date.UTC(2026, 10, 16, 9, 48, 9),
    );
    assert.equal(
        subtractOneMonthUtc(Date.UTC(2026, 2, 31, 12, 0, 0)),
        Date.UTC(2026, 1, 28, 12, 0, 0),
    );
});

test('builds the stats range from the monthly reset', () => {
    const limits = parseUsageLimits(fixture('usage-healthy.json'));
    const now = Date.UTC(2026, 11, 14, 13, 0, 0);
    const range = buildStatsRange(limits, now);
    assert.equal(range.fromMs, Date.UTC(2026, 10, 16, 9, 48, 9));
    assert.equal(range.toMs, now);
    assert.ok(range.timeZone.length > 0);
});

test('computes backoff delays and caps them', () => {
    assert.equal(computeBackoffSeconds(1, 300), 30);
    assert.equal(computeBackoffSeconds(2, 300), 60);
    assert.equal(computeBackoffSeconds(3, 300), 120);
    assert.equal(computeBackoffSeconds(4, 300), 240);
    assert.equal(computeBackoffSeconds(5, 300), 300);
    assert.equal(computeBackoffSeconds(2, 60), 60);
});

test('derives status levels and bindings', () => {
    assert.deepEqual(deriveUsageStatus(snapshot(10, 10, 10)), {
        level: 'ok',
        binding: null,
    });
    assert.deepEqual(deriveUsageStatus(snapshot(10, 10, 75)), {
        level: 'warning',
        binding: 'monthly',
    });
    assert.deepEqual(deriveUsageStatus(snapshot(91, 10, 20)), {
        level: 'critical',
        binding: 'rolling',
    });
    assert.deepEqual(deriveUsageStatus(snapshot(100, 10, 20, 'rolling')), {
        level: 'limited',
        binding: 'rolling',
    });
});

test('derives panel text for each metric and the limit state', () => {
    const limits = snapshot(10, 4, 73);
    assert.deepEqual(getPanelDisplay(state(limits), 'monthly-used'), {
        text: 'Go 73%',
        level: 'ok',
        dot: null,
    });
    assert.deepEqual(getPanelDisplay(state(limits), 'monthly-left'), {
        text: 'Go 27%',
        level: 'ok',
        dot: null,
    });
    assert.equal(getLeastRemainingPercent(limits), 27);
    assert.equal(getPanelDisplay(state(limits), 'least-left').text, 'Go 27%');
    assert.deepEqual(getPanelDisplay(state(limits), 'rolling-left'), {
        text: 'Go 90%',
        level: 'ok',
        dot: null,
    });
    assert.deepEqual(getPanelDisplay(state(limits), 'weekly-left'), {
        text: 'Go 96%',
        level: 'ok',
        dot: null,
    });
    assert.equal(getPanelMetricWindow(limits, 'rolling-left').key, 'rolling');
    assert.equal(getPanelMetricWindow(limits, 'weekly-left').key, 'weekly');
    assert.equal(getPanelMetricWindow(limits, 'least-left').key, 'monthly');
    assert.equal(getPanelMetricWindow(limits, 'monthly-left').key, 'monthly');

    assert.deepEqual(getPanelDisplay(state(snapshot(96, 4, 73)), 'least-left'), {
        text: 'Go 4%',
        level: 'critical',
        dot: 'critical',
    });
    assert.deepEqual(getPanelDisplay(state(snapshot(10, 82, 20)), 'monthly-used'), {
        text: 'Go 20%',
        level: 'warning',
        dot: 'warning',
    });
    assert.deepEqual(getPanelDisplay(state(snapshot(100, 10, 20, 'rolling')), 'monthly-used'), {
        text: 'Go limit',
        level: 'limited',
        dot: 'critical',
    });
    assert.deepEqual(getPanelDisplay(state(null), 'monthly-used'), {
        text: 'Go —',
        level: 'unknown',
        dot: null,
    });
});

test('falls back to the console URL when the workspace URL is not trusted', () => {
    assert.equal(
        getDashboardUrl(snapshot(0, 0, 0)),
        'https://opencode.ai/console/wrk_demo/activity/overview',
    );
    const untrusted = snapshot(0, 0, 0);
    untrusted.workspace.usageUrl = 'https://example.com/steal';
    assert.equal(getDashboardUrl(untrusted), 'https://opencode.ai/console');
    assert.equal(getDashboardUrl(null), 'https://opencode.ai/console');
});
