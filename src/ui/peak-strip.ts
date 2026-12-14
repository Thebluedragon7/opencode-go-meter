// SPDX-License-Identifier: GPL-2.0-or-later

import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import St from 'gi://St';

import type { PeakSegment } from '../lib/types.ts';
import type { CairoContext } from './cairo.ts';
import { fillRoundedRect, roundedRect, withAlpha } from './cairo.ts';
import { OFFPEAK_COLOR, getAccentColor, PEAK_COLOR } from './palette.ts';

const STRIP_HEIGHT = 12;

export class PeakStrip extends St.DrawingArea {
    static {
        GObject.registerClass(this);
    }

    private _segments: PeakSegment[] = [];
    private _startMs = 0;
    private _endMs = 0;
    private _nowMs = 0;

    constructor() {
        super({ style_class: 'ogm-strip', x_expand: true });
        this.set_height(STRIP_HEIGHT);
        this.set_x_expand(true);
        this.x_align = Clutter.ActorAlign.FILL;
        this.connect('repaint', () => this._draw());
    }

    setTimeline(startMs: number, endMs: number, segments: PeakSegment[], nowMs: number): void {
        this._startMs = startMs;
        this._endMs = endMs;
        this._segments = segments;
        this._nowMs = nowMs;
        this.queue_repaint();
    }

    private _draw(): void {
        const [width, height] = this.get_surface_size();
        if (width <= 0 || height <= 0 || this._endMs <= this._startMs) {
            return;
        }

        const context = this.get_context() as unknown as CairoContext;
        const radius = height / 2;
        const duration = this._endMs - this._startMs;

        fillRoundedRect(context, 0, 0, width, height, radius, OFFPEAK_COLOR);

        context.save();
        roundedRect(context, 0, 0, width, height, radius);
        context.clip();

        for (const segment of this._segments) {
            const start = Math.max(this._startMs, segment.startMs);
            const end = Math.min(this._endMs, segment.endMs);
            if (end <= start) {
                continue;
            }

            const x = ((start - this._startMs) / duration) * width;
            const segmentWidth = ((end - start) / duration) * width;
            fillRoundedRect(context, x, 0, segmentWidth, height, 0, PEAK_COLOR);
        }

        context.restore();

        if (this._nowMs >= this._startMs && this._nowMs <= this._endMs) {
            const nowX = ((this._nowMs - this._startMs) / duration) * width;
            const nowColor = getAccentColor();
            fillRoundedRect(
                context,
                Math.max(0, Math.min(width - 3, nowX - 1.5)),
                0,
                3,
                height,
                1.5,
                withAlpha(nowColor, 0.95),
            );
        }

        context.$dispose();
    }
}
