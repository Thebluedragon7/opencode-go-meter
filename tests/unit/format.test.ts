// SPDX-License-Identifier: GPL-2.0-or-later

import assert from 'node:assert/strict';
import test from 'node:test';

import {
    formatAllowanceEstimate,
    formatCachedPercent,
    formatClock,
    formatCompactDuration,
    formatDuration,
    formatNextTransition,
    formatPercent,
    formatPlanPrice,
    formatResetRelative,
    formatTokens,
    formatUpdatedRelative,
    formatUsdCents,
    truncateText,
} from '../../src/lib/format.ts';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

test('formats USD values and allowance estimates', () => {
    assert.equal(formatUsdCents(4380), '$43.80');
    assert.equal(formatUsdCents(6000, true), '$60');
    assert.equal(formatUsdCents(6001, true), '$60.01');
    assert.equal(formatAllowanceEstimate(73, 6000), '≈ $43.80 of $60');
    assert.equal(formatAllowanceEstimate(100, 6000), '≈ $60 of $60');
    assert.equal(formatAllowanceEstimate(73, 0), '');
    assert.equal(formatPlanPrice(1000), '$10/mo');
    assert.equal(formatPlanPrice(0), '');
});

test('formats percentages and token counts', () => {
    assert.equal(formatPercent(73.4), '73%');
    assert.equal(formatPercent(-1), '0%');
    assert.equal(formatPercent(150), '100%');
    assert.equal(formatTokens(0), '0');
    assert.equal(formatTokens(999), '999');
    assert.equal(formatTokens(1000), '1K');
    assert.equal(formatTokens(116_801_379), '116.8M');
    assert.equal(formatTokens(7_339_272_763), '7.34B');
});

test('formats durations, resets and relative updates', () => {
    assert.equal(formatDuration(4 * HOUR + 39 * MINUTE), '4h 39m');
    assert.equal(formatDuration(DAY + 14 * HOUR), '1d 14h');
    assert.equal(formatDuration(12 * MINUTE), '12m');
    assert.equal(formatDuration(59_000), '<1m');
    assert.equal(formatDuration(0), '0m');
    assert.equal(formatCompactDuration(DAY + 14 * HOUR), '1d');
    assert.equal(formatCompactDuration(4 * HOUR + 39 * MINUTE), '4h');
    assert.equal(formatCompactDuration(12 * MINUTE), '12m');
    assert.equal(formatCompactDuration(30_000), '<1m');
    assert.equal(formatCompactDuration(0), '0m');
    assert.equal(formatResetRelative(1_000 + 4 * HOUR, 1_000), 'Resets in 4h');
    assert.equal(formatResetRelative(1_000, 2_000), 'Resets shortly');
    assert.equal(formatNextTransition(1_000 + 2 * HOUR + 5 * MINUTE, 1_000), 'in 2h 05m');
    assert.equal(formatUpdatedRelative(null, 1_000), 'Not updated yet');
    assert.equal(formatUpdatedRelative(1_000, 1_000 + 5_000), 'Updated just now');
    assert.equal(formatUpdatedRelative(1_000, 1_000 + 5 * MINUTE), 'Updated 5m ago');
});

test('formats clocks in an explicit time zone', () => {
    const instant = Date.parse('2026-12-14T01:00:00Z');
    assert.equal(formatClock(instant, 'Asia/Kathmandu'), '06:45');
    assert.equal(formatClock(instant, 'Asia/Kathmandu', true), '6:45 AM');
    assert.equal(formatClock(instant, 'UTC'), '01:00');
    assert.equal(
        formatClock(Date.parse('2026-12-14T18:15:00Z'), 'Asia/Kathmandu', true),
        '12:00 AM',
    );
});

test('formats cache percentages and truncates long text', () => {
    assert.equal(formatCachedPercent(0), '0% cached');
    assert.equal(formatCachedPercent(0.4), '<1% cached');
    assert.equal(formatCachedPercent(98.4), '98% cached');
    assert.equal(truncateText('abcdefghijkl', 5), 'abcd…');
    assert.equal(truncateText('short', 10), 'short');
});
