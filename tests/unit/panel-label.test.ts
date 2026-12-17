// SPDX-License-Identifier: GPL-2.0-or-later

import assert from 'node:assert/strict';
import test from 'node:test';

import {
    getPanelDetailText,
    parsePanelDetail,
    parsePanelMetric,
} from '../../src/lib/panel-label.ts';
import type { ServiceState, UsageSnapshot, UsageWindow, WindowKey } from '../../src/lib/types.ts';

function window(key: WindowKey, percent: number, resetsAt: Date): UsageWindow {
    return { key, percent, limited: false, resetsAt };
}

function state(): ServiceState {
    const limits: UsageSnapshot = {
        fetchedAt: Date.UTC(2026, 11, 14, 10, 0, 0),
        workspace: { id: 'wrk_demo', name: 'Demo', usageUrl: null },
        rolling: window('rolling', 10, new Date('2026-12-14T14:00:00Z')),
        weekly: window('weekly', 20, new Date('2026-12-21T00:00:00Z')),
        monthly: window('monthly', 73, new Date('2026-12-16T10:00:00Z')),
    };
    return {
        limits,
        limitsError: null,
        lastLimitsAt: Date.UTC(2026, 11, 14, 10, 0, 0),
        isRefreshingLimits: false,
        stats: null,
        statsWindow: null,
        statsError: null,
        statsLoading: false,
        lastStatsAt: null,
    };
}

test('parses panel metric and detail values with safe defaults', () => {
    assert.equal(parsePanelMetric('weekly-left'), 'weekly-left');
    assert.equal(parsePanelMetric('rolling-left'), 'rolling-left');
    assert.equal(parsePanelMetric('bogus'), 'monthly-used');
    assert.equal(parsePanelDetail('reset'), 'reset');
    assert.equal(parsePanelDetail('deepseek'), 'deepseek');
    assert.equal(parsePanelDetail('bogus'), 'none');
});

test('renders reset detail for the selected usage window', () => {
    const limits = state();
    const nowMs = Date.parse('2026-12-14T10:00:00Z');
    assert.equal(getPanelDetailText(limits, 'monthly-left', 'reset', nowMs), '· 2d');
    assert.equal(getPanelDetailText(limits, 'rolling-left', 'reset', nowMs), '· 4h');
    assert.equal(getPanelDetailText(limits, 'weekly-left', 'reset', nowMs), '· 6d 14h');
    assert.equal(getPanelDetailText(limits, 'least-left', 'reset', nowMs), '· 2d');
    assert.equal(getPanelDetailText(limits, 'monthly-left', 'none', nowMs), '');
});

test('renders the next DeepSeek transition in the panel detail', () => {
    const limits = state();
    assert.equal(
        getPanelDetailText(limits, 'monthly-used', 'deepseek', Date.parse('2026-12-14T10:00:00Z')),
        '· peak in 15h',
    );
    assert.equal(
        getPanelDetailText(limits, 'monthly-used', 'deepseek', Date.parse('2026-12-14T02:00:00Z')),
        '· off-peak in 2h',
    );
    assert.equal(
        getPanelDetailText(limits, 'monthly-used', 'deepseek', Date.parse('2026-02-16T02:00:00Z')),
        '· holiday',
    );
});

test('keeps minutes in panel countdowns instead of truncating them to hours', () => {
    const limits = state();
    assert.equal(
        getPanelDetailText(limits, 'monthly-used', 'deepseek', Date.parse('2026-12-14T02:08:00Z')),
        '· off-peak in 1h 52m',
    );
    assert.equal(
        getPanelDetailText(limits, 'rolling-left', 'reset', Date.parse('2026-12-14T09:21:00Z')),
        '· 4h 39m',
    );
});
