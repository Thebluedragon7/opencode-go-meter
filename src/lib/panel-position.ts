// SPDX-License-Identifier: GPL-2.0-or-later

import type { PanelPosition } from './types.ts';

export interface PanelZoneSizes {
    left: readonly string[];
    center: readonly string[];
    right: readonly string[];
}

export interface PanelPlacement {
    box: PanelPosition;
    position: number;
}

export function parsePanelPosition(value: string): PanelPosition {
    if (value === 'center' || value === 'right') {
        return value;
    }

    return 'left';
}

export function getPanelPlacement(value: string, panel: PanelZoneSizes): PanelPlacement {
    const box = parsePanelPosition(value);

    if (box === 'left') {
        return { box, position: panel.left.length };
    }

    if (box === 'center') {
        return { box, position: panel.center.length };
    }

    return { box, position: 0 };
}
