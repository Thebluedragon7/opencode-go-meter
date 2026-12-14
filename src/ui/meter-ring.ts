// SPDX-License-Identifier: GPL-2.0-or-later

import GObject from 'gi://GObject';
import St from 'gi://St';

import { clampPercent } from '../lib/format.ts';
import type { StatusLevel } from '../lib/types.ts';
import type { CairoContext } from './cairo.ts';
import { TRACK_COLOR, getStatusColor } from './palette.ts';

const RING_WIDTH = 7;

export class MeterRing extends St.DrawingArea {
    static {
        GObject.registerClass(this);
    }

    private _percent = 0;
    private _level: StatusLevel = 'ok';

    constructor() {
        super({ style_class: 'ogm-ring' });
        this.connect('repaint', () => this._draw());
    }

    setValue(percent: number, level: StatusLevel): void {
        this._percent = clampPercent(percent);
        this._level = level;
        this.queue_repaint();
    }

    private _draw(): void {
        const [width, height] = this.get_surface_size();
        if (width <= RING_WIDTH * 2 || height <= RING_WIDTH * 2) {
            return;
        }

        const context = this.get_context() as unknown as CairoContext;
        const centerX = width / 2;
        const centerY = height / 2;
        const radius = Math.min(width, height) / 2 - RING_WIDTH / 2 - 1;
        const start = -Math.PI / 2;

        this._strokeArc(context, centerX, centerY, radius, 0, Math.PI * 2, TRACK_COLOR);

        const progress = this._percent / 100;
        if (progress > 0) {
            const color = getStatusColor(this._level);
            this._strokeArc(
                context,
                centerX,
                centerY,
                radius,
                start,
                start + Math.PI * 2 * progress,
                color,
            );
        }

        context.$dispose();
    }

    private _strokeArc(
        context: CairoContext,
        centerX: number,
        centerY: number,
        radius: number,
        startAngle: number,
        endAngle: number,
        color: { red: number; green: number; blue: number; alpha: number },
    ): void {
        context.setLineWidth(RING_WIDTH);
        context.setLineCap(1);
        context.setSourceRGBA(color.red, color.green, color.blue, color.alpha);
        context.arc(centerX, centerY, radius, startAngle, endAngle);
        context.stroke();
    }
}
