// SPDX-License-Identifier: GPL-2.0-or-later

export type WindowKey = 'rolling' | 'weekly' | 'monthly';
export type PanelMetric =
    'monthly-used' | 'monthly-left' | 'rolling-left' | 'weekly-left' | 'least-left';
export type PanelDetail = 'none' | 'reset' | 'deepseek';
export type TimeFormat = '24h' | '12h';
export type PanelPosition = 'left' | 'center' | 'right';
export type PeakKind = 'peak' | 'off-peak' | 'holiday';
export type StatusLevel = 'ok' | 'warning' | 'critical' | 'limited' | 'unknown';

export type AppErrorCode =
    | 'offline'
    | 'timeout'
    | 'cancelled'
    | 'auth'
    | 'no-plan'
    | 'unsupported'
    | 'protocol'
    | 'cli-missing'
    | 'cli-failed'
    | 'unknown';

export class AppError extends Error {
    readonly code: AppErrorCode;

    constructor(code: AppErrorCode, message?: string) {
        super(message ?? code);
        this.name = 'AppError';
        this.code = code;
    }
}

export interface UsageWindow {
    key: WindowKey;
    percent: number;
    limited: boolean;
    resetsAt: Date;
}

export interface UsageWorkspace {
    id: string | null;
    name: string;
    usageUrl: string | null;
}

export interface UsageSnapshot {
    fetchedAt: number;
    workspace: UsageWorkspace;
    rolling: UsageWindow;
    weekly: UsageWindow;
    monthly: UsageWindow;
}

export interface ServerInfo {
    version: string;
    pid: number | null;
}

export interface TokenSummary {
    input: number;
    output: number;
    reasoning: number;
    cacheRead: number;
    cacheWrite: number;
    cachedPercent: number;
}

export interface StatsRange {
    fromMs: number;
    toMs: number;
    timeZone: string;
}

export interface ServiceState {
    limits: UsageSnapshot | null;
    limitsError: AppError | null;
    lastLimitsAt: number | null;
    isRefreshingLimits: boolean;
    stats: TokenSummary | null;
    statsWindow: StatsRange | null;
    statsError: AppError | null;
    statsLoading: boolean;
    lastStatsAt: number | null;
}

export interface UsageStatus {
    level: StatusLevel;
    binding: WindowKey | null;
}

export interface PanelDisplay {
    text: string;
    level: StatusLevel;
    dot: 'warning' | 'critical' | null;
}

export interface PeakState {
    kind: PeakKind;
    holidayName: string | null;
    holidayDataAvailable: boolean;
}

export interface PeakSegment {
    startMs: number;
    endMs: number;
}

export interface HolidayRange {
    name: string;
    start: string;
    end: string;
}

export interface UsageGateway {
    fetchInfo(): Promise<ServerInfo>;
    fetchLimits(): Promise<UsageSnapshot>;
    fetchStats(range: StatsRange): Promise<TokenSummary>;
    cancelAll(): void;
}
