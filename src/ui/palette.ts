// SPDX-License-Identifier: GPL-2.0-or-later

import St from 'gi://St';

import type { StatusLevel } from '../lib/types.ts';
import { colorFromHex, rgba, type Rgba } from './cairo.ts';

const ACCENT_COLORS = {
    blue: '#3584e4',
    teal: '#2190a4',
    green: '#3a944a',
    yellow: '#c88800',
    orange: '#ed5b00',
    red: '#e62d42',
    pink: '#d56199',
    purple: '#9141ac',
    slate: '#6f8396',
} as const;

const ACCENT_BY_ENUM: Record<number, string> = {
    0: ACCENT_COLORS.blue,
    1: ACCENT_COLORS.teal,
    2: ACCENT_COLORS.green,
    3: ACCENT_COLORS.yellow,
    4: ACCENT_COLORS.orange,
    5: ACCENT_COLORS.red,
    6: ACCENT_COLORS.pink,
    7: ACCENT_COLORS.purple,
    8: ACCENT_COLORS.slate,
};

export const TRACK_COLOR = rgba(0.5, 0.5, 0.5, 0.22);
export const TOKEN_INPUT_COLOR = colorFromHex('#3584e4');
export const TOKEN_OUTPUT_COLOR = colorFromHex('#2ec27e');
export const TOKEN_REASONING_COLOR = colorFromHex('#9141ac');
export const WARNING_COLOR = colorFromHex('#e5a50a');
export const CRITICAL_COLOR = colorFromHex('#e01b24');
export const PEAK_COLOR = colorFromHex('#ff7800', 0.55);

export function getAccentColor(): Rgba {
    const accent = St.Settings.get().accent_color;
    return colorFromHex(ACCENT_BY_ENUM[accent] ?? ACCENT_COLORS.blue);
}

export function getStatusColor(level: StatusLevel): Rgba {
    if (level === 'critical' || level === 'limited') {
        return CRITICAL_COLOR;
    }

    if (level === 'warning') {
        return WARNING_COLOR;
    }

    return getAccentColor();
}
