// SPDX-License-Identifier: GPL-2.0-or-later

import GLib from 'gi://GLib';

import { POPUP_STALE_MS, STATS_CACHE_MS } from './constants.ts';
import { toAppError } from './errors.ts';
import { buildStatsRange, computeBackoffSeconds } from './usage-model.ts';
import type { ServiceState, UsageGateway, UsageSnapshot } from './types.ts';

export interface UsageServiceOptions {
    gateway: UsageGateway;
    getRefreshIntervalSeconds(): number;
    onChange(state: Readonly<ServiceState>): void;
}

const EMPTY_STATE: ServiceState = {
    limits: null,
    limitsError: null,
    lastLimitsAt: null,
    isRefreshingLimits: false,
    stats: null,
    statsWindow: null,
    statsError: null,
    statsLoading: false,
    lastStatsAt: null,
};

export class UsageService {
    private _gateway: UsageGateway;
    private readonly _getRefreshIntervalSeconds: () => number;
    private readonly _onChange: (state: Readonly<ServiceState>) => void;
    private _state: ServiceState = { ...EMPTY_STATE };
    private _stopped = true;
    private _limitsInFlight = false;
    private _statsInFlight = false;
    private _limitsRequestId = 0;
    private _statsRequestId = 0;
    private _failures = 0;
    private _pollTimeoutId = 0;
    private _resetTimeoutId = 0;
    private _statsActive = false;
    private _statsPeriodResetMs: number | null = null;

    constructor(options: UsageServiceOptions) {
        this._gateway = options.gateway;
        this._getRefreshIntervalSeconds = options.getRefreshIntervalSeconds;
        this._onChange = options.onChange;
    }

    getState(): Readonly<ServiceState> {
        return this._state;
    }

    start(): void {
        if (!this._stopped) {
            return;
        }

        this._stopped = false;
        void this.refresh();
    }

    stop(): void {
        if (this._stopped) {
            return;
        }

        this._stopped = true;
        this._clearPollTimeout();
        this._clearResetTimeout();
        this._limitsRequestId++;
        this._statsRequestId++;
        this._gateway.cancelAll();
        this._limitsInFlight = false;
        this._statsInFlight = false;
        this._state.isRefreshingLimits = false;
        this._state.statsLoading = false;
    }

    setGateway(gateway: UsageGateway): void {
        this._gateway.cancelAll();
        this._gateway = gateway;
        this._limitsRequestId++;
        this._statsRequestId++;
        this._limitsInFlight = false;
        this._statsInFlight = false;
        this._failures = 0;
        this._statsPeriodResetMs = null;
        this._state = { ...EMPTY_STATE };

        if (!this._stopped) {
            this._emit();
            void this.refresh();
        }
    }

    reschedulePolling(): void {
        if (this._stopped || this._limitsInFlight) {
            return;
        }

        this._schedulePoll(this._getRefreshIntervalSeconds());
    }

    onPopupOpened(): void {
        this._statsActive = true;
        this.refreshIfStale();
        void this.refreshStats();
    }

    onPopupClosed(): void {
        this._statsActive = false;
    }

    refreshIfStale(maxAgeMs = POPUP_STALE_MS): void {
        if (this._limitsInFlight) {
            return;
        }

        const now = Date.now();
        if (this._state.lastLimitsAt === null || now - this._state.lastLimitsAt > maxAgeMs) {
            void this.refresh();
        }
    }

    async refresh(): Promise<void> {
        if (this._stopped || this._limitsInFlight) {
            return;
        }

        this._clearPollTimeout();
        this._limitsInFlight = true;
        const requestId = ++this._limitsRequestId;
        this._state.isRefreshingLimits = true;
        this._emit();

        let succeeded = false;
        let nextDelay = this._getRefreshIntervalSeconds();

        try {
            const snapshot = await this._gateway.fetchLimits();
            if (!this._isLimitsCurrent(requestId)) {
                return;
            }

            this._applyLimits(snapshot);
            this._failures = 0;
            succeeded = true;
        } catch (error) {
            if (!this._isLimitsCurrent(requestId)) {
                return;
            }

            const appError = toAppError(error);
            if (appError.code !== 'cancelled') {
                this._state.limitsError = appError;
                this._failures++;
                nextDelay = computeBackoffSeconds(
                    this._failures,
                    this._getRefreshIntervalSeconds(),
                );
            }
        }

        if (!this._isLimitsCurrent(requestId)) {
            return;
        }

        this._limitsInFlight = false;
        this._state.isRefreshingLimits = false;
        this._emit();
        this._schedulePoll(nextDelay);
        this._scheduleResetRefresh();

        if (succeeded) {
            this._maybeFetchStats();
        }
    }

    async refreshStats(options: { force?: boolean } = {}): Promise<void> {
        if (this._stopped || this._statsInFlight || !this._state.limits) {
            return;
        }

        const now = Date.now();
        if (
            !options.force &&
            this._state.lastStatsAt !== null &&
            now - this._state.lastStatsAt < STATS_CACHE_MS &&
            this._state.stats !== null
        ) {
            return;
        }

        const range = buildStatsRange(this._state.limits, now);
        this._statsInFlight = true;
        const requestId = ++this._statsRequestId;
        this._state.statsLoading = true;
        this._state.statsError = null;
        this._emit();

        try {
            const stats = await this._gateway.fetchStats(range);
            if (!this._isStatsCurrent(requestId)) {
                return;
            }

            this._state.stats = stats;
            this._state.statsWindow = range;
            this._state.lastStatsAt = Date.now();
            this._state.statsError = null;
            if (this._state.limits) {
                this._statsPeriodResetMs = this._state.limits.monthly.resetsAt.getTime();
            }
        } catch (error) {
            if (!this._isStatsCurrent(requestId)) {
                return;
            }

            const appError = toAppError(error);
            if (appError.code !== 'cancelled') {
                this._state.statsError = appError;
            }
        }

        if (!this._isStatsCurrent(requestId)) {
            return;
        }

        this._statsInFlight = false;
        this._state.statsLoading = false;
        this._emit();
    }

    private _applyLimits(snapshot: UsageSnapshot): void {
        const newReset = snapshot.monthly.resetsAt.getTime();
        const previousReset = this._state.limits?.monthly.resetsAt.getTime() ?? null;
        const periodChanged =
            previousReset !== null && previousReset !== newReset
                ? true
                : this._statsPeriodResetMs !== null && this._statsPeriodResetMs !== newReset;

        this._state.limits = snapshot;
        this._state.lastLimitsAt = Date.now();
        this._state.limitsError = null;

        if (periodChanged) {
            this._invalidateStats();
        }

        this._statsPeriodResetMs = newReset;
    }

    private _invalidateStats(): void {
        this._statsRequestId++;
        this._statsInFlight = false;
        this._state.stats = null;
        this._state.statsWindow = null;
        this._state.statsError = null;
        this._state.statsLoading = false;
        this._state.lastStatsAt = null;
    }

    private _maybeFetchStats(): void {
        if (this._statsActive && this._state.limits) {
            void this.refreshStats();
        }
    }

    private _isLimitsCurrent(requestId: number): boolean {
        return !this._stopped && requestId === this._limitsRequestId;
    }

    private _isStatsCurrent(requestId: number): boolean {
        return !this._stopped && requestId === this._statsRequestId;
    }

    private _emit(): void {
        if (!this._stopped) {
            this._onChange(this.getState());
        }
    }

    private _schedulePoll(delaySeconds: number): void {
        this._clearPollTimeout();
        if (this._stopped) {
            return;
        }

        const seconds = Math.max(1, Math.ceil(delaySeconds));
        this._pollTimeoutId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, seconds, () => {
            this._pollTimeoutId = 0;
            void this.refresh();
            return GLib.SOURCE_REMOVE;
        });
    }

    private _clearPollTimeout(): void {
        if (this._pollTimeoutId !== 0) {
            GLib.source_remove(this._pollTimeoutId);
            this._pollTimeoutId = 0;
        }
    }

    private _scheduleResetRefresh(): void {
        this._clearResetTimeout();
        if (this._stopped || !this._state.limits) {
            return;
        }

        const now = Date.now();
        const resets = [
            this._state.limits.rolling,
            this._state.limits.weekly,
            this._state.limits.monthly,
        ]
            .filter((window) => window.limited || window.percent >= 100)
            .map((window) => window.resetsAt.getTime())
            .filter((resetMs) => resetMs > now);

        if (resets.length === 0) {
            return;
        }

        const earliest = Math.min(...resets);
        if (earliest - now > 24 * 60 * 60 * 1000) {
            return;
        }

        const seconds = Math.max(2, Math.ceil((earliest - now) / 1000) + 2);
        this._resetTimeoutId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, seconds, () => {
            this._resetTimeoutId = 0;
            void this.refresh();
            return GLib.SOURCE_REMOVE;
        });
    }

    private _clearResetTimeout(): void {
        if (this._resetTimeoutId !== 0) {
            GLib.source_remove(this._resetTimeoutId);
            this._resetTimeoutId = 0;
        }
    }
}
