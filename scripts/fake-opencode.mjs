#!/usr/bin/env node
// SPDX-License-Identifier: GPL-2.0-or-later

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const fixtures = join(root, 'tests', 'fixtures');
const state = process.env.OPENCODE_GO_METER_FAKE_STATE ?? 'healthy';
const argv = process.argv.slice(2);
const method = argv[1];
const path = argv[2] ?? '';

function fail(message) {
    process.stderr.write(`Error: ${message}\n`);
    process.exit(1);
}

function readFixture(name) {
    return JSON.parse(readFileSync(join(fixtures, name), 'utf8'));
}

function output(value) {
    process.stdout.write(`${JSON.stringify(value)}\n`);
}

function usageForState() {
    const usage = readFixture('usage-healthy.json');
    if (state === 'warning') {
        usage.data.go.monthly.percent = 82;
        usage.data.go.weekly.percent = 52;
    } else if (state === 'critical') {
        usage.data.go.monthly.percent = 94;
        usage.data.go.rolling.percent = 91;
    } else if (state === 'limited') {
        usage.data.go.monthly.percent = 100;
        usage.data.go.monthly.limited = true;
        usage.data.go.rolling.percent = 100;
        usage.data.go.rolling.limited = true;
    }

    return usage;
}

if (state === 'offline') {
    fail('Could not reach server at http://127.0.0.1:49374: ECONNREFUSED: Unable to connect.');
}

if (state === 'auth') {
    fail('HTTP 401 Unauthorized: authentication required');
}

if (state === 'unsupported') {
    fail('HTTP 404 Not Found: unknown operation');
}

if (state === 'cli-failed') {
    fail('unexpected CLI failure');
}

if (method !== 'GET') {
    fail('Only GET is supported by the fixture');
}

if (path.startsWith('/api/info')) {
    output(readFixture('info.json'));
    process.exit(0);
}

if (path.startsWith('/api/experimental/usage/limits')) {
    if (state === 'no-plan') {
        output(readFixture('usage-no-plan.json'));
    } else {
        output(usageForState());
    }
    process.exit(0);
}

if (path.startsWith('/api/experimental/session/stats')) {
    const stats = readFixture('session-stats.json');
    if (state === 'empty-tokens') {
        stats.data.models = [];
    }
    output(stats);
    process.exit(0);
}

fail(`unknown path: ${path}`);
