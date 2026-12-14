// SPDX-License-Identifier: GPL-2.0-or-later

import GLib from 'gi://GLib';

import { CliGateway } from '../../dist/extension/lib/cli-gateway.js';

const binary = GLib.getenv('OPENCODE_GO_METER_FAKE_BINARY');
if (!binary) {
    throw new Error('OPENCODE_GO_METER_FAKE_BINARY is not set');
}

function assert(condition, message) {
    if (!condition) {
        throw new Error(message);
    }
}

const gateway = new CliGateway(binary);
try {
    const info = await gateway.fetchInfo();
    assert(info.version === '2.5.1', `unexpected OpenCode version: ${info.version}`);

    const limits = await gateway.fetchLimits();
    assert(limits.monthly.percent === 73, `unexpected monthly percent: ${limits.monthly.percent}`);
    assert(limits.workspace.name === 'Demo Workspace', 'unexpected workspace name');

    const stats = await gateway.fetchStats({
        fromMs: Date.UTC(2026, 10, 16),
        toMs: Date.UTC(2026, 11, 14),
        timeZone: 'Asia/Kathmandu',
    });
    assert(stats.input === 73441320, `unexpected input tokens: ${stats.input}`);
    assert(stats.output === 6452232, `unexpected output tokens: ${stats.output}`);
    assert(stats.reasoning === 9485129, `unexpected reasoning tokens: ${stats.reasoning}`);
    assert(stats.cacheRead === 5074141627, `unexpected cache tokens: ${stats.cacheRead}`);

    console.log('GJS gateway smoke test passed');
} finally {
    gateway.cancelAll();
}
