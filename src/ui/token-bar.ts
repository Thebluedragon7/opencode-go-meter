// SPDX-License-Identifier: GPL-2.0-or-later

import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import St from 'gi://St';

import type { CairoContext } from './cairo.ts';
import { fillRoundedRect, roundedRect } from './cairo.ts';
import {
    TOKEN_INPUT_COLOR,
    TOKEN_OUTPUT_COLOR,
    TOKEN_REASONING_COLOR,
    TRACK_COLOR,
} from './palette.ts';

const BAR_HEIGHT = 8;

function safeTokenCount(value: number): number {
    if (!Number.isFinite(value) || value <= 0) {
        return 0;
    }

    return value;
}

export class TokenBar extends St.DrawingArea {
    static {
        GObject.registerClass(this);
    }

    private _input = 0;
    private _output = 0;
    private _reasoning = 0;

    constructor() {
        super({ style_class: 'ogm-token-bar', x_expand: true });
        this.set_height(BAR_HEIGHT);
        this.set_x_expand(true);
        this.x_align = Clutter.ActorAlign.FILL;
        this.connect('repaint', () => this._draw());
    }

    setValues(input: number, output: number, reasoning: number): void {
        this._input = safeTokenCount(input);
        this._output = safeTokenCount(output);
        this._reasoning = safeTokenCount(reasoning);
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

        const total = this._input + this._output + this._reasoning;
        if (total > 0) {
            const parts = [
                { value: this._input, color: TOKEN_INPUT_COLOR },
                { value: this._output, color: TOKEN_OUTPUT_COLOR },
                { value: this._reasoning, color: TOKEN_REASONING_COLOR },
            ].filter((part) => part.value > 0);

            context.save();
            roundedRect(context, 0, 0, width, height, radius);
            context.clip();

            let x = 0;
            for (const [index, part] of parts.entries()) {
                const nextX = index === parts.length - 1 ? width : x + (width * part.value) / total;
                fillRoundedRect(context, x, 0, nextX - x, height, 0, part.color);
                x = nextX;
            }

            context.restore();
        }

        context.$dispose();
    }
}
