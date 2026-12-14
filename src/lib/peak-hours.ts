// SPDX-License-Identifier: GPL-2.0-or-later

import { PEAK_WINDOWS_UTC } from './constants.ts';
import { HOLIDAY_DATA_FIRST_YEAR, HOLIDAY_DATA_LAST_YEAR, findHoliday } from './holidays.ts';
import type { PeakKind, PeakSegment, PeakState } from './types.ts';

const MINUTE_MS = 60_000;
const DAY_MINUTES = 1440;
const SHANGHAI_OFFSET_MS = 8 * 60 * 60 * 1000;

/**
 * Asia/Shanghai is UTC+8 without daylight saving time. Using the fixed offset
 * keeps holiday checks fast enough to run minute-by-minute for the peak strip.
 */
function getShanghaiDateKey(date: Date): string {
    const local = new Date(date.getTime() + SHANGHAI_OFFSET_MS);
    const year = local.getUTCFullYear();
    const month = String(local.getUTCMonth() + 1).padStart(2, '0');
    const day = String(local.getUTCDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function isHolidayDataAvailableForKey(dateKey: string): boolean {
    const year = Number.parseInt(dateKey.slice(0, 4), 10);
    return year >= HOLIDAY_DATA_FIRST_YEAR && year <= HOLIDAY_DATA_LAST_YEAR;
}

export function isHolidayDataAvailable(date: Date): boolean {
    return isHolidayDataAvailableForKey(getShanghaiDateKey(date));
}

function isWeekendInUtc(date: Date): boolean {
    const day = date.getUTCDay();
    return day === 0 || day === 6;
}

function isInPeakWindow(date: Date): boolean {
    const minutes = date.getUTCHours() * 60 + date.getUTCMinutes();
    for (const [start, end] of PEAK_WINDOWS_UTC) {
        if (minutes >= start && minutes < end) {
            return true;
        }
    }

    return false;
}

export function getPeakState(date: Date): PeakState {
    const dateKey = getShanghaiDateKey(date);
    const holiday = findHoliday(dateKey);
    const holidayDataAvailable = isHolidayDataAvailableForKey(dateKey);

    if (holiday) {
        return { kind: 'holiday', holidayName: holiday.name, holidayDataAvailable };
    }

    const peak = !isWeekendInUtc(date) && isInPeakWindow(date);
    return {
        kind: peak ? 'peak' : 'off-peak',
        holidayName: null,
        holidayDataAvailable,
    };
}

export function isPeakAt(date: Date): boolean {
    return getPeakState(date).kind === 'peak';
}

function nextMinuteMs(milliseconds: number): number {
    return Math.floor(milliseconds / MINUTE_MS) * MINUTE_MS + MINUTE_MS;
}

export function getNextTransition(date: Date, horizonDays = 8): Date | null {
    const initialKind = getPeakState(date).kind;
    const start = nextMinuteMs(date.getTime());
    const end = date.getTime() + horizonDays * DAY_MINUTES * MINUTE_MS;

    for (let instant = start; instant <= end; instant += MINUTE_MS) {
        const candidate = new Date(instant);
        if (getPeakState(candidate).kind !== initialKind) {
            return candidate;
        }
    }

    return null;
}

function findNextKind(
    date: Date,
    predicate: (kind: PeakKind) => boolean,
    horizonDays: number,
): Date | null {
    const start = nextMinuteMs(date.getTime());
    const end = date.getTime() + horizonDays * DAY_MINUTES * MINUTE_MS;

    for (let instant = start; instant <= end; instant += MINUTE_MS) {
        const candidate = new Date(instant);
        if (predicate(getPeakState(candidate).kind)) {
            return candidate;
        }
    }

    return null;
}

export function getNextPeakStart(date: Date, horizonDays = 8): Date | null {
    return findNextKind(date, (kind) => kind === 'peak', horizonDays);
}

export function getNextOffPeakStart(date: Date, horizonDays = 2): Date | null {
    return findNextKind(date, (kind) => kind !== 'peak', horizonDays);
}

export function getNextPeakWindow(date: Date, horizonDays = 8): PeakSegment | null {
    const start = getNextPeakStart(date, horizonDays);
    if (!start) {
        return null;
    }

    const end = getNextOffPeakStart(start, 2);
    return {
        startMs: start.getTime(),
        endMs: end ? end.getTime() : start.getTime() + 4 * 60 * MINUTE_MS,
    };
}

/**
 * Returns the local calendar day containing `date`. The end is the next local
 * midnight, so 23/25-hour DST days are handled by the platform calendar.
 */
export function getLocalDayRange(date: Date): { startMs: number; endMs: number } {
    const start = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
    const end = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1, 0, 0, 0, 0);
    return { startMs: start.getTime(), endMs: end.getTime() };
}

/**
 * Returns peak segments inside an absolute range, sampled at one-minute
 * resolution. Sampling avoids timezone arithmetic and stays correct across
 * DST changes and holidays.
 */
export function getPeakSegmentsInRange(startMs: number, endMs: number): PeakSegment[] {
    const segments: PeakSegment[] = [];
    let segmentStart: number | null = null;

    for (let instant = startMs; instant < endMs; instant += MINUTE_MS) {
        const peak = isPeakAt(new Date(instant));
        if (peak && segmentStart === null) {
            segmentStart = instant;
        } else if (!peak && segmentStart !== null) {
            segments.push({ startMs: segmentStart, endMs: instant });
            segmentStart = null;
        }
    }

    if (segmentStart !== null) {
        segments.push({ startMs: segmentStart, endMs });
    }

    return segments;
}

export function getLocalDayPeakSegments(date: Date): PeakSegment[] {
    const { startMs, endMs } = getLocalDayRange(date);
    return getPeakSegmentsInRange(startMs, endMs);
}

/**
 * Returns peak segments for the next `hours` hours.
 */
export function getUpcomingPeakSegments(date: Date, hours = 24): PeakSegment[] {
    const startMs = Math.floor(date.getTime() / MINUTE_MS) * MINUTE_MS;
    return getPeakSegmentsInRange(startMs, startMs + hours * 60 * MINUTE_MS);
}

export function getHolidayCoverageLabel(): string {
    return `${HOLIDAY_DATA_FIRST_YEAR}–${HOLIDAY_DATA_LAST_YEAR}`;
}
