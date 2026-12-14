// SPDX-License-Identifier: GPL-2.0-or-later

import assert from 'node:assert/strict';
import test from 'node:test';

import {
    getNextOffPeakStart,
    getLocalDayPeakSegments,
    getLocalDayRange,
    getNextPeakStart,
    getNextPeakWindow,
    getPeakState,
    getUpcomingPeakSegments,
    isHolidayDataAvailable,
} from '../../src/lib/peak-hours.ts';

function at(iso: string): Date {
    return new Date(iso);
}

function kind(iso: string): string {
    return getPeakState(at(iso)).kind;
}

test('uses DeepSeek UTC peak boundaries on weekdays', () => {
    assert.equal(kind('2026-12-14T00:59:00Z'), 'off-peak');
    assert.equal(kind('2026-12-14T01:00:00Z'), 'peak');
    assert.equal(kind('2026-12-14T03:59:00Z'), 'peak');
    assert.equal(kind('2026-12-14T04:00:00Z'), 'off-peak');
    assert.equal(kind('2026-12-14T05:59:00Z'), 'off-peak');
    assert.equal(kind('2026-12-14T06:00:00Z'), 'peak');
    assert.equal(kind('2026-12-14T09:59:00Z'), 'peak');
    assert.equal(kind('2026-12-14T10:00:00Z'), 'off-peak');
});

test('weekends are off-peak all day', () => {
    assert.equal(kind('2026-12-19T02:00:00Z'), 'off-peak');
    assert.equal(kind('2026-12-20T07:00:00Z'), 'off-peak');
});

test('Chinese public holidays are off-peak in Asia/Shanghai', () => {
    const holiday = getPeakState(at('2026-02-16T02:00:00Z'));
    assert.equal(holiday.kind, 'holiday');
    assert.equal(holiday.holidayName, 'Spring Festival');

    assert.equal(kind('2026-02-14T15:59:00Z'), 'off-peak');
    assert.equal(kind('2026-02-14T16:00:00Z'), 'holiday');
    assert.equal(kind('2026-02-23T15:59:00Z'), 'holiday');
    assert.equal(kind('2026-02-23T16:00:00Z'), 'off-peak');
    assert.equal(kind('2026-02-24T01:00:00Z'), 'peak');

    assert.equal(kind('2027-02-05T02:00:00Z'), 'holiday');
    assert.equal(kind('2027-02-13T02:00:00Z'), 'holiday');
    assert.equal(kind('2027-02-14T02:00:00Z'), 'off-peak');
});

test('non-Chinese holidays use the normal weekday rule', () => {
    assert.equal(kind('2026-12-25T02:00:00Z'), 'peak');
});

test('make-up working days that fall on weekends stay off-peak', () => {
    assert.equal(kind('2027-01-31T02:00:00Z'), 'off-peak');
    assert.equal(kind('2027-02-14T02:00:00Z'), 'off-peak');
});

test('finds the next peak and off-peak transitions', () => {
    assert.equal(
        getNextPeakStart(at('2026-12-14T10:00:00Z'))?.toISOString(),
        '2026-12-15T01:00:00.000Z',
    );
    assert.equal(
        getNextOffPeakStart(at('2026-12-14T02:00:00Z'))?.toISOString(),
        '2026-12-14T04:00:00.000Z',
    );
    assert.equal(
        getNextPeakStart(at('2026-02-16T02:00:00Z'))?.toISOString(),
        '2026-02-24T01:00:00.000Z',
    );
});

test('returns upcoming peak segments and windows', () => {
    const segments = getUpcomingPeakSegments(at('2026-12-14T00:30:00Z'), 24);
    assert.deepEqual(
        segments.map((segment) => [segment.startMs, segment.endMs]),
        [
            [Date.parse('2026-12-14T01:00:00Z'), Date.parse('2026-12-14T04:00:00Z')],
            [Date.parse('2026-12-14T06:00:00Z'), Date.parse('2026-12-14T10:00:00Z')],
        ],
    );

    const window = getNextPeakWindow(at('2026-12-14T00:30:00Z'));
    assert.equal(window?.startMs, Date.parse('2026-12-14T01:00:00Z'));
    assert.equal(window?.endMs, Date.parse('2026-12-14T04:00:00Z'));
});

test('builds a local-day timeline containing now', () => {
    const now = new Date(2026, 11, 14, 15, 30, 0);
    const { startMs, endMs } = getLocalDayRange(now);
    assert.equal(new Date(startMs).getHours(), 0);
    assert.equal(new Date(startMs).getMinutes(), 0);
    assert.ok(startMs <= now.getTime() && now.getTime() < endMs);
    assert.equal(new Date(endMs).getHours(), 0);

    const segments = getLocalDayPeakSegments(now);
    for (const segment of segments) {
        assert.ok(segment.startMs >= startMs);
        assert.ok(segment.endMs <= endMs);
        assert.ok(segment.startMs < segment.endMs);
    }
});

test('reports holiday calendar coverage', () => {
    assert.equal(isHolidayDataAvailable(at('2026-12-14T02:00:00Z')), true);
    assert.equal(isHolidayDataAvailable(at('2027-12-14T02:00:00Z')), true);
    assert.equal(isHolidayDataAvailable(at('2028-01-03T02:00:00Z')), false);
});
