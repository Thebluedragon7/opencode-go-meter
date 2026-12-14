// SPDX-License-Identifier: GPL-2.0-or-later

import { spawnSync } from 'node:child_process';

import {
    buildStatsRange,
    parseServerInfo,
    parseSessionStats,
    parseUsageLimits,
} from '../../src/lib/usage-model.ts';

if (process.env.OPENCODE_GO_METER_LIVE !== '1') {
    console.log('Skipping live smoke test. Set OPENCODE_GO_METER_LIVE=1 to run it.');
    process.exit(0);
}

function request(path: string): unknown {
    const result = spawnSync('opencode', ['api', 'GET', path], {
        encoding: 'utf8',
        timeout: 20_000,
    });

    if (result.error) {
        throw result.error;
    }

    if (result.status !== 0) {
        throw new Error(result.stderr.trim() || `opencode api failed with ${result.status}`);
    }

    return JSON.parse(result.stdout);
}

const info = parseServerInfo(request('/api/info'));
const limits = parseUsageLimits(request('/api/experimental/usage/limits'));
const range = buildStatsRange(limits, Date.now());
const timeZone = encodeURIComponent(range.timeZone);
const stats = parseSessionStats(
    request(
        `/api/experimental/session/stats?from=${range.fromMs}&to=${range.toMs}` +
            `&timezone=${timeZone}`,
    ),
);

console.log(`OpenCode ${info.version}`);
console.log(`Workspace: ${limits.workspace.name || 'unknown'}`);
console.log(
    `Monthly: ${limits.monthly.percent}% · 5-hour: ${limits.rolling.percent}% · ` +
        `Weekly: ${limits.weekly.percent}%`,
);
console.log(
    `Go tokens on this device: ${stats.input} input, ${stats.output} output, ` +
        `${stats.reasoning} reasoning, ${stats.cacheRead} cached`,
);
