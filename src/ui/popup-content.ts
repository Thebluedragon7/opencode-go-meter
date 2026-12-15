// SPDX-License-Identifier: GPL-2.0-or-later

import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import St from 'gi://St';

import {
    formatAllowanceEstimate,
    formatCachedPercent,
    formatClock,
    formatDuration,
    formatNextTransition,
    formatPercent,
    formatResetRelative,
    formatTokens,
    formatUpdatedRelative,
    truncateText,
} from '../lib/format.ts';
import { describeError } from '../lib/errors.ts';
import {
    getHolidayCoverageLabel,
    getLocalDayPeakSegments,
    getLocalDayRange,
    getNextOffPeakStart,
    getNextPeakWindow,
    getPeakState,
} from '../lib/peak-hours.ts';
import type { PeakState, ServiceState, StatusLevel, UsageWindow } from '../lib/types.ts';
import { MeterBar } from './meter-bar.ts';
import { MeterGauge } from './meter-gauge.ts';
import { PeakStrip } from './peak-strip.ts';

interface WindowRow {
    box: St.BoxLayout;
    percent: St.Label;
    reset: St.Label;
    bar: MeterBar;
}

const MUTED_OPACITY = 168;
const POPUP_WIDTH = 400;

function horizontal(spacing = 0): St.BoxLayout {
    const box = new St.BoxLayout({ orientation: Clutter.Orientation.HORIZONTAL });
    const layout = box.get_layout_manager() as Clutter.BoxLayout;
    layout.spacing = spacing;
    box.x_align = Clutter.ActorAlign.FILL;
    box.y_align = Clutter.ActorAlign.FILL;
    return box;
}

function vertical(spacing = 0): St.BoxLayout {
    const box = new St.BoxLayout({ orientation: Clutter.Orientation.VERTICAL });
    const layout = box.get_layout_manager() as Clutter.BoxLayout;
    layout.spacing = spacing;
    box.x_align = Clutter.ActorAlign.FILL;
    box.y_align = Clutter.ActorAlign.FILL;
    return box;
}

function label(text: string, styleClass: string): St.Label {
    const actor = new St.Label({ text, style_class: styleClass });
    actor.x_align = Clutter.ActorAlign.START;
    return actor;
}

function caption(text = ''): St.Label {
    const actor = label(text, 'ogm-caption');
    actor.opacity = MUTED_OPACITY;
    actor.clutter_text.line_wrap = true;
    return actor;
}

function windowLevel(window: UsageWindow): StatusLevel {
    if (window.limited || window.percent >= 100) {
        return 'limited';
    }

    if (window.percent >= 90) {
        return 'critical';
    }

    if (window.percent >= 75) {
        return 'warning';
    }

    return 'ok';
}

function peakDotClass(peak: PeakState): string {
    if (peak.kind === 'peak') {
        return 'ogm-dot-peak';
    }

    if (peak.kind === 'holiday') {
        return 'ogm-dot-holiday';
    }

    return 'ogm-dot-offpeak';
}

export class PopupContent {
    readonly widget: St.BoxLayout;

    private readonly _settings: Gio.Settings;

    private _headerSubtitle!: St.Label;
    private _chip!: St.BoxLayout;
    private _chipDot!: St.Widget;
    private _chipLabel!: St.Label;

    private _dataBox!: St.BoxLayout;
    private _gauge!: MeterGauge;
    private _heroRemaining!: St.Label;
    private _heroUsed!: St.Label;
    private _heroReset!: St.Label;
    private _heroMoney!: St.Label;
    private _rollingRow!: WindowRow;
    private _weeklyRow!: WindowRow;

    private _emptyBox!: St.BoxLayout;
    private _emptyTitle!: St.Label;
    private _emptyBody!: St.Label;

    private _peakBox!: St.BoxLayout;
    private _peakStatus!: St.Label;
    private _peakCountdown!: St.Label;
    private _peakStrip!: PeakStrip;

    private _tokensBox!: St.BoxLayout;
    private _inputValue!: St.Label;
    private _outputValue!: St.Label;
    private _reasoningValue!: St.Label;
    private _tokensFoot!: St.Label;

    private _statusLabel!: St.Label;

    constructor(settings: Gio.Settings) {
        this._settings = settings;
        this.widget = vertical(24);
        this.widget.style_class = 'ogm-popup';
        this.widget.set_width(POPUP_WIDTH);

        this._buildHeader();
        this._buildData();
        this._buildEmpty();
        this._buildPeak();
        this._buildTokens();

        this._statusLabel = caption();
        this._statusLabel.style_class = 'ogm-status';
        this._statusLabel.x_expand = true;
        this.widget.add_child(this._statusLabel);
    }

    render(state: Readonly<ServiceState>, nowMs = Date.now()): void {
        const now = new Date(nowMs);
        const showPeak = this._settings.get_boolean('show-peak');
        const showTokens = this._settings.get_boolean('show-tokens');
        const showEstimate = this._settings.get_boolean('show-estimate');
        const hasLimits = state.limits !== null;

        if (state.limits) {
            this._headerSubtitle.text = truncateText(
                state.limits.workspace.name || 'Connected',
                32,
            );
        } else if (state.limitsError) {
            this._headerSubtitle.text = 'Not connected';
        } else {
            this._headerSubtitle.text = 'Connecting…';
        }

        this._dataBox.visible = hasLimits;
        this._emptyBox.visible = !hasLimits;
        this._peakBox.visible = showPeak;
        this._chip.visible = showPeak;

        if (showPeak) {
            this._renderPeak(now, nowMs);
        }

        if (state.limits) {
            this._renderLimits(state, nowMs, showEstimate);
        } else {
            this._renderEmpty(state);
            this._statusLabel.text = '';
            this._statusLabel.visible = false;
        }

        const tokensVisible = hasLimits && showTokens;
        this._tokensBox.visible = tokensVisible;
        if (tokensVisible) {
            this._renderTokens(state);
        }
    }

    private _buildHeader(): void {
        const header = horizontal(14);
        header.x_expand = true;
        const titleBox = vertical(2);
        titleBox.x_expand = true;

        const title = label('OpenCode Go', 'ogm-header-title');
        this._headerSubtitle = caption();
        this._headerSubtitle.style_class = 'ogm-header-subtitle';
        titleBox.add_child(title);
        titleBox.add_child(this._headerSubtitle);

        this._chip = horizontal(0);
        this._chip.style_class = 'ogm-chip';
        this._chip.y_align = Clutter.ActorAlign.CENTER;
        this._chipDot = new St.Widget({ style_class: 'ogm-chip-dot ogm-dot-offpeak' });
        this._chipDot.y_align = Clutter.ActorAlign.CENTER;
        this._chipLabel = label('Off-peak', 'ogm-chip-label');
        this._chipLabel.y_align = Clutter.ActorAlign.CENTER;
        this._chip.add_child(this._chipDot);
        this._chip.add_child(this._chipLabel);

        header.add_child(titleBox);
        header.add_child(this._chip);
        this.widget.add_child(header);
    }

    private _buildData(): void {
        this._dataBox = vertical(28);
        this._dataBox.x_expand = true;

        const hero = vertical(12);
        hero.x_expand = true;

        const heroTop = horizontal(8);
        heroTop.x_expand = true;
        const heroCaption = caption('This month');
        heroCaption.x_expand = true;
        this._heroReset = caption();
        this._heroReset.x_align = Clutter.ActorAlign.END;
        heroTop.add_child(heroCaption);
        heroTop.add_child(this._heroReset);

        const heroMain = horizontal(8);
        heroMain.x_expand = true;
        this._heroRemaining = label('—', 'ogm-hero-remaining');
        this._heroRemaining.x_expand = true;
        this._heroUsed = label('—', 'ogm-hero-used');
        this._heroUsed.x_align = Clutter.ActorAlign.END;
        this._heroUsed.opacity = MUTED_OPACITY;
        heroMain.add_child(this._heroRemaining);
        heroMain.add_child(this._heroUsed);

        this._gauge = new MeterGauge();
        this._heroMoney = label('', 'ogm-hero-estimate');
        this._heroMoney.clutter_text.line_wrap = true;
        this._heroMoney.x_expand = true;
        this._heroMoney.opacity = MUTED_OPACITY;

        hero.add_child(heroTop);
        hero.add_child(heroMain);
        hero.add_child(this._gauge);
        hero.add_child(this._heroMoney);
        this._dataBox.add_child(hero);

        const windows = vertical(18);
        windows.x_expand = true;
        this._rollingRow = this._createWindowRow('5-hour');
        this._weeklyRow = this._createWindowRow('Week');
        windows.add_child(this._rollingRow.box);
        windows.add_child(this._weeklyRow.box);
        this._dataBox.add_child(windows);

        this.widget.add_child(this._dataBox);
    }

    private _createWindowRow(name: string): WindowRow {
        const box = vertical(6);
        box.x_expand = true;
        const top = horizontal(8);
        top.x_expand = true;
        const nameLabel = label(name, 'ogm-body');
        nameLabel.x_expand = true;
        const percent = label('—', 'ogm-window-percent');
        percent.x_align = Clutter.ActorAlign.END;
        top.add_child(nameLabel);
        top.add_child(percent);

        const bar = new MeterBar();

        const reset = caption();
        reset.x_align = Clutter.ActorAlign.END;

        box.add_child(top);
        box.add_child(bar);
        box.add_child(reset);
        return { box, percent, reset, bar };
    }

    private _buildEmpty(): void {
        this._emptyBox = vertical(4);
        this._emptyBox.x_expand = true;
        this._emptyTitle = label('Connecting to OpenCode…', 'ogm-empty-title');
        this._emptyTitle.x_expand = true;
        this._emptyBody = caption('Reading usage through the local CLI.');
        this._emptyBody.x_expand = true;
        this._emptyBox.add_child(this._emptyTitle);
        this._emptyBox.add_child(this._emptyBody);
        this._emptyBox.visible = false;
        this.widget.add_child(this._emptyBox);
    }

    private _buildPeak(): void {
        this._peakBox = vertical(16);
        this._peakBox.x_expand = true;
        const titleRow = horizontal(8);
        titleRow.x_expand = true;
        const title = label('DeepSeek pricing', 'ogm-section-title');
        title.x_expand = true;
        titleRow.add_child(title);

        this._peakStatus = label('—', 'ogm-body');
        this._peakStatus.clutter_text.line_wrap = true;
        this._peakStatus.x_expand = true;
        this._peakCountdown = caption();
        this._peakCountdown.x_expand = true;
        this._peakStrip = new PeakStrip();

        const ticks = horizontal(0);
        ticks.x_expand = true;
        const tickLabels = ['00', '06', '12', '18', '24'];
        for (let index = 0; index < tickLabels.length; index++) {
            const tick = label(tickLabels[index] ?? '', 'ogm-timeline-tick');
            tick.x_expand = true;
            tick.opacity = 190;
            if (index === 0) {
                tick.x_align = Clutter.ActorAlign.START;
            } else if (index === tickLabels.length - 1) {
                tick.x_align = Clutter.ActorAlign.END;
            } else {
                tick.x_align = Clutter.ActorAlign.CENTER;
            }
            ticks.add_child(tick);
        }

        this._peakBox.add_child(titleRow);
        this._peakBox.add_child(this._peakStatus);
        this._peakBox.add_child(this._peakCountdown);
        this._peakBox.add_child(this._peakStrip);
        this._peakBox.add_child(ticks);
        this.widget.add_child(this._peakBox);
    }

    private _buildTokens(): void {
        this._tokensBox = vertical(16);
        this._tokensBox.x_expand = true;
        const titleRow = horizontal(8);
        titleRow.x_expand = true;
        const title = label('Local tokens', 'ogm-section-title');
        title.x_expand = true;
        const scope = caption('this device');
        scope.x_align = Clutter.ActorAlign.END;
        titleRow.add_child(title);
        titleRow.add_child(scope);

        const values = horizontal(12);
        values.x_expand = true;
        const input = this._createTokenColumn('Input');
        const output = this._createTokenColumn('Output');
        const reasoning = this._createTokenColumn('Reasoning');
        this._inputValue = input.value;
        this._outputValue = output.value;
        this._reasoningValue = reasoning.value;
        values.add_child(input.box);
        values.add_child(output.box);
        values.add_child(reasoning.box);

        this._tokensFoot = caption();
        this._tokensBox.add_child(titleRow);
        this._tokensBox.add_child(values);
        this._tokensBox.add_child(this._tokensFoot);
        this.widget.add_child(this._tokensBox);
    }

    private _createTokenColumn(name: string): { box: St.BoxLayout; value: St.Label } {
        const box = vertical(1);
        box.x_expand = true;
        const value = label('—', 'ogm-token-value');
        const nameLabel = label(name, 'ogm-token-label');
        nameLabel.opacity = MUTED_OPACITY;
        box.add_child(value);
        box.add_child(nameLabel);
        return { box, value };
    }

    private _renderPeak(now: Date, nowMs: number): void {
        const peak = getPeakState(now);
        this._chipLabel.text =
            peak.kind === 'peak' ? 'Peak' : peak.kind === 'holiday' ? 'Holiday' : 'Off-peak';
        this._chipDot.style_class = `ogm-chip-dot ${peakDotClass(peak)}`;

        const day = getLocalDayRange(now);
        const segments = getLocalDayPeakSegments(now);
        const hour12 = this._settings.get_string('time-format') === '12h';
        const clock = (milliseconds: number): string =>
            formatClock(milliseconds, undefined, hour12);
        this._peakStrip.setTimeline(day.startMs, day.endMs, segments, nowMs);

        if (peak.kind === 'peak') {
            const next = getNextOffPeakStart(now);
            this._peakStatus.text = next ? `Peak until ${clock(next.getTime())}` : 'Peak now';
            this._peakCountdown.text = next ? `${formatDuration(next.getTime() - nowMs)} left` : '';
            this._peakCountdown.visible = next !== null;
        } else if (peak.kind === 'holiday') {
            this._peakStatus.text = `${peak.holidayName ?? 'Chinese holiday'} · off-peak all day`;
            this._peakCountdown.text = '';
            this._peakCountdown.visible = false;
        } else {
            const next = getNextPeakWindow(now);
            this._peakStatus.text = next
                ? `Next peak ${clock(next.startMs)}–${clock(next.endMs)}`
                : 'No peak in the next 8 days';
            this._peakCountdown.text = next ? formatNextTransition(next.startMs, nowMs) : '';
            this._peakCountdown.visible = next !== null;
        }

        const ranges = segments.map(
            (segment) => `${clock(segment.startMs)}–${clock(segment.endMs)}`,
        );
        const schedule = ranges.length > 0 ? `Peak today: ${ranges.join(', ')}` : 'No peak today';
        const coverage = peak.holidayDataAvailable
            ? ''
            : ` · holiday data through ${getHolidayCoverageLabel()}`;
        const discount = peak.kind === 'holiday' ? '' : ' Off-peak is 50% cheaper.';
        this._peakStrip.accessible_name =
            peak.kind === 'peak'
                ? `Peak now. ${schedule}${coverage}`
                : `${peak.kind === 'holiday' ? 'Chinese holiday. ' : 'Off-peak now. '}${schedule}${coverage}${discount}`;
    }

    private _renderLimits(
        state: Readonly<ServiceState>,
        nowMs: number,
        showEstimate: boolean,
    ): void {
        const snapshot = state.limits;
        if (!snapshot) {
            return;
        }

        const monthly = snapshot.monthly;
        const monthlyLevel =
            monthly.limited || monthly.percent >= 100
                ? 'limited'
                : monthly.percent >= 90
                  ? 'critical'
                  : monthly.percent >= 75
                    ? 'warning'
                    : 'ok';

        this._gauge.setValue(monthly.percent, monthlyLevel);
        this._gauge.accessible_name =
            `Monthly allowance: ${formatPercent(monthly.percent)} used, ` +
            `${formatPercent(100 - monthly.percent)} left. Warning threshold 75%, critical 90%.`;

        const remaining = Math.max(0, 100 - monthly.percent);
        this._heroRemaining.text = `${formatPercent(remaining)} left`;
        this._heroUsed.text = `${formatPercent(monthly.percent)} used`;
        this._heroReset.text = formatResetRelative(monthly.resetsAt.getTime(), nowMs).replace(
            /^Resets/,
            'resets',
        );

        const allowance = this._settings.get_int('monthly-allowance-cents');
        const money = formatAllowanceEstimate(monthly.percent, allowance);
        this._heroMoney.text = money;
        this._heroMoney.visible = showEstimate && money.length > 0;

        this._renderWindow(this._rollingRow, snapshot.rolling, nowMs);
        this._renderWindow(this._weeklyRow, snapshot.weekly, nowMs);

        if (state.limitsError) {
            this._statusLabel.text =
                `${describeError(state.limitsError).title} · ` +
                formatUpdatedRelative(state.lastLimitsAt, nowMs);
            this._statusLabel.visible = true;
        } else {
            this._statusLabel.text = '';
            this._statusLabel.visible = false;
        }
    }

    private _renderWindow(row: WindowRow, window: UsageWindow, nowMs: number): void {
        row.percent.text = `${formatPercent(window.percent)} used`;
        row.reset.text = formatResetRelative(window.resetsAt.getTime(), nowMs);
        row.bar.setValue(window.percent, windowLevel(window));
    }

    private _renderEmpty(state: Readonly<ServiceState>): void {
        if (state.limitsError) {
            const copy = describeError(state.limitsError);
            this._emptyTitle.text = copy.title;
            this._emptyBody.text = copy.body;
            return;
        }

        if (state.isRefreshingLimits) {
            this._emptyTitle.text = 'Connecting to OpenCode…';
            this._emptyBody.text = 'Reading usage through the local CLI.';
            return;
        }

        this._emptyTitle.text = 'Waiting for OpenCode';
        this._emptyBody.text = 'Press Refresh now to try again.';
    }

    private _renderTokens(state: Readonly<ServiceState>): void {
        if (state.stats) {
            this._inputValue.text = formatTokens(state.stats.input);
            this._outputValue.text = formatTokens(state.stats.output);
            this._reasoningValue.text = formatTokens(state.stats.reasoning);

            const empty =
                state.stats.input +
                    state.stats.output +
                    state.stats.reasoning +
                    state.stats.cacheRead ===
                0;
            if (empty) {
                this._tokensFoot.text = 'No local Go usage in this period';
            } else {
                this._tokensFoot.text =
                    `${formatCachedPercent(state.stats.cachedPercent)} input` +
                    (state.statsLoading ? ' · updating…' : '');
            }
            return;
        }

        this._inputValue.text = '—';
        this._outputValue.text = '—';
        this._reasoningValue.text = '—';
        if (state.statsLoading) {
            this._tokensFoot.text = 'Loading tokens…';
        } else if (state.statsError) {
            this._tokensFoot.text = 'Token stats unavailable';
        } else {
            this._tokensFoot.text = 'No token data yet';
        }
    }
}
