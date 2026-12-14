// SPDX-License-Identifier: GPL-2.0-or-later

import {
    API_INFO_PATH,
    API_SESSION_STATS_PATH,
    API_USAGE_LIMITS_PATH,
    DEFAULT_OPENCODE_BINARY,
    LIMITS_TIMEOUT_SECONDS,
    STATS_TIMEOUT_SECONDS,
} from './constants.ts';
import { AppError, type StatsRange } from './types.ts';

export interface CliInvocation {
    argv: string[];
    timeoutSeconds: number;
}

export interface CliFailure {
    timedOut: boolean;
    cancelled: boolean;
    exitStatus: number | null;
    signal: number | null;
    stderr: string;
}

export function normalizeBinary(binary: string): string {
    const trimmed = binary.trim();
    return trimmed.length > 0 ? trimmed : DEFAULT_OPENCODE_BINARY;
}

export function buildInfoInvocation(binary: string): CliInvocation {
    return {
        argv: [normalizeBinary(binary), 'api', 'GET', API_INFO_PATH],
        timeoutSeconds: LIMITS_TIMEOUT_SECONDS,
    };
}

export function buildLimitsInvocation(binary: string): CliInvocation {
    return {
        argv: [normalizeBinary(binary), 'api', 'GET', API_USAGE_LIMITS_PATH],
        timeoutSeconds: LIMITS_TIMEOUT_SECONDS,
    };
}

export function buildStatsInvocation(binary: string, range: StatsRange): CliInvocation {
    const fromMs = Math.max(0, Math.floor(range.fromMs));
    const toMs = Math.max(0, Math.floor(range.toMs));
    const timeZone = range.timeZone.trim() || 'UTC';
    const path =
        `${API_SESSION_STATS_PATH}?from=${fromMs}&to=${toMs}` +
        `&timezone=${encodeURIComponent(timeZone)}`;

    return {
        argv: [normalizeBinary(binary), 'api', 'GET', path],
        timeoutSeconds: STATS_TIMEOUT_SECONDS,
    };
}

export function classifyCliFailure(failure: CliFailure): AppError {
    if (failure.timedOut) {
        return new AppError('timeout');
    }

    if (failure.cancelled) {
        return new AppError('cancelled');
    }

    const stderr = failure.stderr;

    if (/subscription required|no opencode go|entitlement/i.test(stderr)) {
        return new AppError('no-plan');
    }

    if (/\b401\b|unauthori[sz]ed|authentication required|auth(?:entication)? error/i.test(stderr)) {
        return new AppError('auth');
    }

    if (/\b404\b|not found|unknown (?:operation|route)|unsupported/i.test(stderr)) {
        return new AppError('unsupported');
    }

    if (
        /could not reach server|econnrefused|unable to connect|connection refused|server is not running/i.test(
            stderr,
        )
    ) {
        return new AppError('offline');
    }

    if (failure.exitStatus === null && failure.signal !== null) {
        return new AppError('cli-failed');
    }

    return new AppError('cli-failed');
}

export function parseCliJson(stdout: string): unknown {
    const trimmed = stdout.trim();
    if (trimmed.length === 0) {
        throw new AppError('protocol');
    }

    try {
        const parsed: unknown = JSON.parse(trimmed);
        if (parsed === null || parsed === undefined) {
            throw new AppError('protocol');
        }

        return parsed;
    } catch (error) {
        if (error instanceof AppError) {
            throw error;
        }

        throw new AppError('protocol');
    }
}
