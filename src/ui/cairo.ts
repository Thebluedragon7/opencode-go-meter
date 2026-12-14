// SPDX-License-Identifier: GPL-2.0-or-later

export interface CairoContext {
    save(): void;
    restore(): void;
    setLineWidth(width: number): void;
    setLineCap(lineCap: number): void;
    setSourceRGBA(red: number, green: number, blue: number, alpha: number): void;
    arc(x: number, y: number, radius: number, angle1: number, angle2: number): void;
    moveTo(x: number, y: number): void;
    lineTo(x: number, y: number): void;
    closePath(): void;
    stroke(): void;
    fill(): void;
    clip(): void;
    rectangle(x: number, y: number, width: number, height: number): void;
    $dispose(): void;
}

export interface Rgba {
    red: number;
    green: number;
    blue: number;
    alpha: number;
}

export const LINE_CAP_ROUND = 1;

export function rgba(red: number, green: number, blue: number, alpha = 1): Rgba {
    return { red, green, blue, alpha };
}

export function colorFromHex(hex: string, alpha = 1): Rgba {
    const normalized = hex.replace('#', '');
    const value = Number.parseInt(normalized, 16);
    return rgba(
        ((value >> 16) & 0xff) / 255,
        ((value >> 8) & 0xff) / 255,
        (value & 0xff) / 255,
        alpha,
    );
}

export function withAlpha(color: Rgba, alpha: number): Rgba {
    return rgba(color.red, color.green, color.blue, alpha);
}

export function roundedRect(
    context: CairoContext,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
): void {
    const safeWidth = Math.max(0, width);
    const safeHeight = Math.max(0, height);
    const safeRadius = Math.max(0, Math.min(radius, safeWidth / 2, safeHeight / 2));

    context.moveTo(x + safeRadius, y);
    context.lineTo(x + safeWidth - safeRadius, y);
    context.arc(x + safeWidth - safeRadius, y + safeRadius, safeRadius, -Math.PI / 2, 0);
    context.lineTo(x + safeWidth, y + safeHeight - safeRadius);
    context.arc(
        x + safeWidth - safeRadius,
        y + safeHeight - safeRadius,
        safeRadius,
        0,
        Math.PI / 2,
    );
    context.lineTo(x + safeRadius, y + safeHeight);
    context.arc(x + safeRadius, y + safeHeight - safeRadius, safeRadius, Math.PI / 2, Math.PI);
    context.lineTo(x, y + safeRadius);
    context.arc(x + safeRadius, y + safeRadius, safeRadius, Math.PI, (3 * Math.PI) / 2);
    context.closePath();
}

export function fillRoundedRect(
    context: CairoContext,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
    color: Rgba,
): void {
    if (width <= 0 || height <= 0) {
        return;
    }

    context.setSourceRGBA(color.red, color.green, color.blue, color.alpha);
    if (radius <= 0) {
        context.rectangle(x, y, width, height);
    } else {
        roundedRect(context, x, y, width, height, radius);
    }
    context.fill();
}

export function strokeArc(
    context: CairoContext,
    centerX: number,
    centerY: number,
    radius: number,
    lineWidth: number,
    startAngle: number,
    endAngle: number,
    color: Rgba,
): void {
    context.setLineWidth(lineWidth);
    context.setLineCap(LINE_CAP_ROUND);
    context.setSourceRGBA(color.red, color.green, color.blue, color.alpha);
    context.arc(centerX, centerY, radius, startAngle, endAngle);
    context.stroke();
}
