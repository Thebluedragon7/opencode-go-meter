// SPDX-License-Identifier: GPL-2.0-or-later

import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import St from 'gi://St';

import { clampPercent } from '../lib/format.ts';
import type { StatusLevel } from '../lib/types.ts';
import type { CairoContext } from './cairo.ts';
import { fillRoundedRect, rgba } from './cairo.ts';
import { TRACK_COLOR, getStatusColor } from './palette.ts';

const GAUGE_HEIGHT = 12;
const TRACK_HEIGHT = 9;
const TRACK_OFFSET = 1.5;
const THRESHOLDS = [75, 90] as const;
const NOTCH_COLOR = rgba(0.5, 0.5, 0.5, 0.9);

export class MeterGauge extends St.DrawingArea {
    static {
        GObject.registerClass(this);
    }

    private _percent = 0;
    private _level: StatusLevel = 'ok';

    constructor() {
        super({ style_class: 'ogm-gauge', x_expand: true });
        this.set_height(GAUGE_HEIGHT);
        this.set_x_expand(true);
        this.x_align = Clutter.ActorAlign.FILL;
        this.connect('repaint', () => this._draw());
    }

    setValue(percent: number, level: StatusLevel): void {
        this._percent = clampPercent(percent);
        this._level = level;
        this.queue_repaint();
    }

    private _draw(): void {
        const [width, height] = this.get_surface_size();
        if (width <= 0 || height <= 0) {
            return;
        }

        const context = this.get_context() as unknown as CairoContext;
        const trackY = TRACK_OFFSET;
        const radius = TRACK_HEIGHT / 2;

        fillRoundedRect(context, 0, trackY, width, TRACK_HEIGHT, radius, TRACK_COLOR);

        if (this._percent > 0) {
            const fillWidth = Math.max(TRACK_HEIGHT, (width * this._percent) / 100);
            fillRoundedRect(
                context,
                0,
                trackY,
                Math.min(width, fillWidth),
                TRACK_HEIGHT,
                radius,
                getStatusColor(this._level),
            );
        }

        for (const threshold of THRESHOLDS) {
            const x = Math.max(0, Math.min(width - 1, (width * threshold) / 100 - 0.5));
            fillRoundedRect(context, x, 0, 1, height, 0, NOTCH_COLOR);
        }

        context.$dispose();
    }
}
