// SPDX-License-Identifier: GPL-2.0-or-later

import type { HolidayRange } from './types.ts';

/**
 * Chinese public holidays that DeepSeek bills as off-peak for the whole day.
 * Dates are inclusive and are interpreted in Asia/Shanghai, not UTC.
 *
 * Sources:
 * - 2026: State Council notice of 2025-11-04
 * - 2027: State Council notice of 2026-11-05
 *
 * Make-up working days fall on weekends and stay off-peak under DeepSeek's
 * Monday-Friday UTC rule.
 */
export const HOLIDAYS: readonly HolidayRange[] = [
    { name: 'New Year', start: '2026-01-01', end: '2026-01-03' },
    { name: 'Spring Festival', start: '2026-02-15', end: '2026-02-23' },
    { name: 'Qingming Festival', start: '2026-04-04', end: '2026-04-06' },
    { name: 'Labour Day', start: '2026-05-01', end: '2026-05-05' },
    { name: 'Dragon Boat Festival', start: '2026-06-19', end: '2026-06-21' },
    { name: 'Mid-Autumn Festival', start: '2026-09-25', end: '2026-09-27' },
    { name: 'National Day', start: '2026-10-01', end: '2026-10-07' },
    { name: 'New Year', start: '2027-01-01', end: '2027-01-03' },
    { name: 'Spring Festival', start: '2027-02-05', end: '2027-02-13' },
    { name: 'Qingming Festival', start: '2027-04-03', end: '2027-04-05' },
    { name: 'Labour Day', start: '2027-05-01', end: '2027-05-05' },
    { name: 'Dragon Boat Festival', start: '2027-06-09', end: '2027-06-09' },
    { name: 'Mid-Autumn Festival', start: '2027-09-15', end: '2027-09-15' },
    { name: 'National Day', start: '2027-10-01', end: '2027-10-07' },
];

export const HOLIDAY_DATA_FIRST_YEAR = 2026;
export const HOLIDAY_DATA_LAST_YEAR = 2027;

export function findHoliday(dateKey: string): HolidayRange | null {
    for (const holiday of HOLIDAYS) {
        if (dateKey >= holiday.start && dateKey <= holiday.end) {
            return holiday;
        }
    }

    return null;
}
