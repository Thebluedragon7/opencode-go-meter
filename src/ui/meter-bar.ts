// SPDX-License-Identifier: GPL-2.0-or-later

import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import St from 'gi://St';

import { clampPercent } from '../lib/format.ts';
import type { StatusLevel } from '../lib/types.ts';
import type { CairoContext } from './cairo.ts';
import { fillRoundedRect } from './cairo.ts';
import { TRACK_COLOR, getStatusColor } from './palette.ts';

const BAR_HEIGHT = 6;

export class MeterBar extends St.DrawingArea {
    static {
        GObject.registerClass(this);
    }

    private _percent = 0;
    private _level: StatusLevel = 'ok';

    constructor() {
        super({ style_class: 'ogm-bar', x_expand: true });
        this.set_height(BAR_HEIGHT);
        this.set_x_expand(true);
        this.x_align = Clutter.ActorAlign.FILL;
        this.y_align = Clutter.ActorAlign.CENTER;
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
        const radius = height / 2;

        fillRoundedRect(context, 0, 0, width, height, radius, TRACK_COLOR);

        if (this._percent > 0) {
            const fillWidth = Math.max(height, (width * this._percent) / 100);
            fillRoundedRect(
                context,
                0,
                0,
                Math.min(width, fillWidth),
                height,
                radius,
                getStatusColor(this._level),
            );
        }

        context.$dispose();
    }
}
