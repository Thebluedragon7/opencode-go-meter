// SPDX-License-Identifier: GPL-2.0-or-later

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
    buildInfoInvocation,
    buildLimitsInvocation,
    buildStatsInvocation,
    classifyCliFailure,
    normalizeBinary,
    parseCliJson,
} from '../../src/lib/cli-protocol.ts';
import { AppError } from '../../src/lib/types.ts';

test('builds fixed CLI invocations', () => {
    assert.deepEqual(buildInfoInvocation('opencode').argv, ['opencode', 'api', 'GET', '/api/info']);
    assert.deepEqual(buildLimitsInvocation('/opt/opencode').argv, [
        '/opt/opencode',
        'api',
        'GET',
        '/api/experimental/usage/limits',
    ]);

    const stats = buildStatsInvocation('opencode', {
        fromMs: 1000,
        toMs: 2000,
        timeZone: 'Asia/Kathmandu',
    });
    assert.equal(
        stats.argv[3],
        '/api/experimental/session/stats?from=1000&to=2000&timezone=Asia%2FKathmandu',
    );
});

test('normalizes an empty binary to the default command', () => {
    assert.equal(normalizeBinary(''), 'opencode');
    assert.equal(normalizeBinary('  opencode  '), 'opencode');
});

test('classifies CLI failures without exposing raw stderr', () => {
    const cases = [
        ['Could not reach server at 127.0.0.1: ECONNREFUSED', 'offline'],
        ['HTTP 401 Unauthorized: authentication required', 'auth'],
        ['EntitlementError: OpenCode Go subscription required', 'no-plan'],
        ['HTTP 404 Not Found', 'unsupported'],
        ['something unexpected', 'cli-failed'],
    ] as const;

    for (const [stderr, code] of cases) {
        const error = classifyCliFailure({
            timedOut: false,
            cancelled: false,
            exitStatus: 1,
            signal: null,
            stderr,
        });
        assert.equal(error.code, code);
    }

    assert.equal(
        classifyCliFailure({
            timedOut: true,
            cancelled: false,
            exitStatus: null,
            signal: null,
            stderr: '',
        }).code,
        'timeout',
    );
    assert.equal(
        classifyCliFailure({
            timedOut: false,
            cancelled: true,
            exitStatus: null,
            signal: null,
            stderr: '',
        }).code,
        'cancelled',
    );
});

test('parses CLI JSON and rejects empty or invalid output', () => {
    assert.deepEqual(parseCliJson('{"ok":true}'), { ok: true });
    assert.throws(
        () => parseCliJson(''),
        (error) => error instanceof AppError && error.code === 'protocol',
    );
    assert.throws(
        () => parseCliJson('not json'),
        (error) => error instanceof AppError && error.code === 'protocol',
    );
});

test('fixtures remain valid JSON', () => {
    for (const name of [
        'usage-healthy.json',
        'usage-no-plan.json',
        'session-stats.json',
        'info.json',
    ]) {
        const text = readFileSync(new URL(`../fixtures/${name}`, import.meta.url), 'utf8');
        assert.doesNotThrow(() => JSON.parse(text));
    }
});
