// SPDX-License-Identifier: GPL-2.0-or-later

import { AppError, type AppErrorCode } from './types.ts';

export interface ErrorCopy {
    title: string;
    body: string;
}

const ERROR_COPY: Record<AppErrorCode, ErrorCopy> = {
    offline: {
        title: 'OpenCode is not running',
        body: 'Start OpenCode to see live usage. The panel keeps the last reading while it waits.',
    },
    timeout: {
        title: 'OpenCode did not respond',
        body: 'The local CLI took too long. Try Refresh now.',
    },
    cancelled: {
        title: 'Update cancelled',
        body: 'The request was cancelled.',
    },
    auth: {
        title: 'OpenCode authentication failed',
        body: 'Run opencode in a terminal to check your sign-in, then refresh.',
    },
    'no-plan': {
        title: 'No OpenCode Go plan',
        body: 'This workspace does not have an active OpenCode Go subscription.',
    },
    unsupported: {
        title: 'Unsupported OpenCode API',
        body: 'Update OpenCode to 2.5 or newer so the usage endpoint is available.',
    },
    protocol: {
        title: 'Unexpected response',
        body: 'OpenCode returned data this version cannot read. Update the extension or OpenCode.',
    },
    'cli-missing': {
        title: 'OpenCode CLI not found',
        body: 'Set the OpenCode binary path in Settings, or install OpenCode so it is on PATH.',
    },
    'cli-failed': {
        title: 'OpenCode CLI failed',
        body: 'Check that OpenCode works in a terminal, then try Refresh now.',
    },
    unknown: {
        title: 'Cannot read usage',
        body: 'Try Refresh now. If this persists, check that OpenCode is working in a terminal.',
    },
};

export function isAppError(error: unknown): error is AppError {
    return error instanceof AppError;
}

export function toAppError(error: unknown): AppError {
    if (isAppError(error)) {
        return error;
    }

    if (error instanceof Error && /cancel/i.test(error.message)) {
        return new AppError('cancelled');
    }

    return new AppError('unknown');
}

export function describeError(error: AppError | null): ErrorCopy {
    if (!error) {
        return { title: '', body: '' };
    }

    return ERROR_COPY[error.code] ?? ERROR_COPY.unknown;
}
