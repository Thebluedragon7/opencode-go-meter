// SPDX-License-Identifier: GPL-2.0-or-later

const USD = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
});

const USD_WHOLE = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
});

const COMPACT = new Intl.NumberFormat('en-US', {
    notation: 'compact',
    maximumFractionDigits: 2,
});

const CLOCK_FORMATTERS = new Map<string, Intl.DateTimeFormat>();

export function clampPercent(value: number): number {
    if (!Number.isFinite(value)) {
        return 0;
    }

    return Math.min(100, Math.max(0, value));
}

export function roundPercent(value: number): number {
    return Math.round(clampPercent(value));
}

export function formatPercent(value: number): string {
    return `${roundPercent(value)}%`;
}

export function formatUsdCents(cents: number, trimZeroCents = false): string {
    const safeCents = Number.isFinite(cents) ? Math.round(cents) : 0;
    if (trimZeroCents && safeCents % 100 === 0) {
        return USD_WHOLE.format(safeCents / 100);
    }

    return USD.format(safeCents / 100);
}

export function formatPlanPrice(cents: number): string {
    if (!Number.isFinite(cents) || cents <= 0) {
        return '';
    }

    return `${formatUsdCents(cents, true)}/mo`;
}

export function estimateUsedCents(percent: number, allowanceCents: number): number {
    const safeAllowance = Number.isFinite(allowanceCents) ? Math.max(0, allowanceCents) : 0;
    return Math.round((clampPercent(percent) / 100) * safeAllowance);
}

export function formatAllowanceEstimate(percent: number, allowanceCents: number): string {
    if (!Number.isFinite(allowanceCents) || allowanceCents <= 0) {
        return '';
    }

    const usedCents = estimateUsedCents(percent, allowanceCents);
    return `≈ ${formatUsdCents(usedCents, true)} of ${formatUsdCents(allowanceCents, true)}`;
}

export function formatTokens(value: number): string {
    if (!Number.isFinite(value) || value <= 0) {
        return '0';
    }

    if (value < 1000) {
        return String(Math.round(value));
    }

    return COMPACT.format(value);
}

export function formatDuration(milliseconds: number): string {
    if (!Number.isFinite(milliseconds) || milliseconds <= 0) {
        return '0m';
    }

    const totalMinutes = Math.floor(milliseconds / 60_000);
    const days = Math.floor(totalMinutes / 1440);
    const hours = Math.floor((totalMinutes % 1440) / 60);
    const minutes = totalMinutes % 60;

    if (days > 0) {
        return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
    }

    if (hours > 0) {
        return minutes > 0 ? `${hours}h ${String(minutes).padStart(2, '0')}m` : `${hours}h`;
    }

    if (totalMinutes > 0) {
        return `${totalMinutes}m`;
    }

    return '<1m';
}

export function formatCompactDuration(milliseconds: number): string {
    if (!Number.isFinite(milliseconds) || milliseconds <= 0) {
        return '0m';
    }

    const totalMinutes = Math.floor(milliseconds / 60_000);
    const days = Math.floor(totalMinutes / 1440);
    const hours = Math.floor((totalMinutes % 1440) / 60);

    if (days > 0) {
        return `${days}d`;
    }

    if (hours > 0) {
        return `${hours}h`;
    }

    if (totalMinutes > 0) {
        return `${totalMinutes}m`;
    }

    return '<1m';
}

export function formatResetRelative(resetsAtMs: number, nowMs: number): string {
    const remaining = resetsAtMs - nowMs;
    if (remaining <= 0) {
        return 'Resets shortly';
    }

    return `Resets in ${formatDuration(remaining)}`;
}

export function formatUpdatedRelative(atMs: number | null, nowMs: number): string {
    if (atMs === null) {
        return 'Not updated yet';
    }

    const elapsed = Math.max(0, nowMs - atMs);
    if (elapsed < 10_000) {
        return 'Updated just now';
    }

    return `Updated ${formatDuration(elapsed)} ago`;
}

export function formatNextTransition(targetMs: number, nowMs: number): string {
    if (targetMs <= nowMs) {
        return 'now';
    }

    return `in ${formatDuration(targetMs - nowMs)}`;
}

export function formatClock(milliseconds: number, timeZone?: string, hour12 = false): string {
    const key = `${timeZone ?? 'local'}:${hour12 ? '12' : '24'}`;
    let formatter = CLOCK_FORMATTERS.get(key);
    if (!formatter) {
        formatter = hour12
            ? new Intl.DateTimeFormat('en-US', {
                  hour: 'numeric',
                  minute: '2-digit',
                  hour12: true,
                  ...(timeZone ? { timeZone } : {}),
              })
            : new Intl.DateTimeFormat('en-GB', {
                  hour: '2-digit',
                  minute: '2-digit',
                  hour12: false,
                  hourCycle: 'h23',
                  ...(timeZone ? { timeZone } : {}),
              });
        CLOCK_FORMATTERS.set(key, formatter);
    }

    return formatter.format(new Date(milliseconds));
}

export function formatCachedPercent(percent: number): string {
    if (!Number.isFinite(percent) || percent <= 0) {
        return '0% cached';
    }

    if (percent < 1) {
        return '<1% cached';
    }

    return `${Math.round(percent)}% cached`;
}

export function truncateText(text: string, maxLength: number): string {
    const characters = Array.from(text);
    if (characters.length <= maxLength) {
        return text;
    }

    return `${characters.slice(0, Math.max(1, maxLength - 1)).join('')}…`;
}
