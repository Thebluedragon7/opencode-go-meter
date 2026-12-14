// SPDX-License-Identifier: GPL-2.0-or-later

import { PANEL_DETAILS, PANEL_METRICS } from './constants.ts';
import { formatCompactDuration } from './format.ts';
import { getNextOffPeakStart, getNextPeakStart, getPeakState } from './peak-hours.ts';
import { getPanelMetricWindow } from './usage-model.ts';
import type { PanelDetail, PanelMetric, ServiceState } from './types.ts';

export function parsePanelMetric(value: string): PanelMetric {
    return (PANEL_METRICS as readonly string[]).includes(value)
        ? (value as PanelMetric)
        : 'monthly-used';
}

export function parsePanelDetail(value: string): PanelDetail {
    return (PANEL_DETAILS as readonly string[]).includes(value) ? (value as PanelDetail) : 'none';
}

export function getPanelDetailText(
    state: Readonly<ServiceState>,
    metric: PanelMetric,
    detail: PanelDetail,
    nowMs = Date.now(),
): string {
    if (!state.limits || detail === 'none') {
        return '';
    }

    if (detail === 'reset') {
        const window = getPanelMetricWindow(state.limits, metric);
        const remainingMs = window.resetsAt.getTime() - nowMs;
        return remainingMs > 0 ? `· ${formatCompactDuration(remainingMs)}` : '· soon';
    }

    const now = new Date(nowMs);
    const peak = getPeakState(now);
    if (peak.kind === 'holiday') {
        return '· holiday';
    }

    const next = peak.kind === 'peak' ? getNextOffPeakStart(now) : getNextPeakStart(now);
    if (!next) {
        return '';
    }

    const prefix = peak.kind === 'peak' ? 'off-peak' : 'peak';
    return `· ${prefix} in ${formatCompactDuration(next.getTime() - nowMs)}`;
}
