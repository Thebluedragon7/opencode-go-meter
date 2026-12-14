// SPDX-License-Identifier: GPL-2.0-or-later

import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import St from 'gi://St';

import {
    formatAllowanceEstimate,
    formatCachedPercent,
    formatClock,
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
    getNextPeakStart,
    getPeakState,
} from '../lib/peak-hours.ts';
import type { PeakState, ServiceState, StatusLevel, UsageWindow } from '../lib/types.ts';
import { MeterBar } from './meter-bar.ts';
import { MeterRing } from './meter-ring.ts';
import { PeakStrip } from './peak-strip.ts';

interface WindowRow {
    box: St.BoxLayout;
    percent: St.Label;
    reset: St.Label;
    bar: MeterBar;
}

const MUTED_OPACITY = 168;
const POPUP_WIDTH = 360;
const POPUP_PADDING = 16;
const CONTENT_WIDTH = POPUP_WIDTH - POPUP_PADDING * 2;
const WINDOW_BAR_WIDTH = 228;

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

function divider(): St.Widget {
    const actor = new St.Widget({ style_class: 'ogm-divider', x_expand: true });
    actor.set_height(1);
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
    private _ring!: MeterRing;
    private _ringPercent!: St.Label;
    private _heroRemaining!: St.Label;
    private _heroReset!: St.Label;
    private _heroMoney!: St.Label;
    private _rollingRow!: WindowRow;
    private _weeklyRow!: WindowRow;

    private _emptyBox!: St.BoxLayout;
    private _emptyTitle!: St.Label;
    private _emptyBody!: St.Label;

    private _dividerBeforePeak!: St.Widget;
    private _peakBox!: St.BoxLayout;
    private _peakStatus!: St.Label;
    private _peakStrip!: PeakStrip;

    private _dividerBeforeTokens!: St.Widget;
    private _tokensBox!: St.BoxLayout;
    private _inputValue!: St.Label;
    private _outputValue!: St.Label;
    private _reasoningValue!: St.Label;
    private _tokensFoot!: St.Label;

    private _statusLabel!: St.Label;

    constructor(settings: Gio.Settings) {
        this._settings = settings;
        this.widget = vertical(12);
        this.widget.style_class = 'ogm-popup';
        this.widget.set_width(POPUP_WIDTH);

        this._buildHeader();
        this._buildData();
        this._buildEmpty();

        this._dividerBeforePeak = divider();
        this._dividerBeforePeak.set_width(CONTENT_WIDTH);
        this.widget.add_child(this._dividerBeforePeak);
        this._buildPeak();

        this._dividerBeforeTokens = divider();
        this._dividerBeforeTokens.set_width(CONTENT_WIDTH);
        this.widget.add_child(this._dividerBeforeTokens);
        this._buildTokens();

        this._statusLabel = caption();
        this._statusLabel.style_class = 'ogm-status';
        this._statusLabel.set_width(CONTENT_WIDTH);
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
        this._dividerBeforePeak.visible = showPeak;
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
        this._dividerBeforeTokens.visible = tokensVisible;
        this._tokensBox.visible = tokensVisible;
        if (tokensVisible) {
            this._renderTokens(state);
        }
    }

    private _buildHeader(): void {
        const header = horizontal(12);
        header.set_width(CONTENT_WIDTH);
        header.x_expand = true;
        const titleBox = vertical(1);
        titleBox.x_expand = true;

        const title = label('OpenCode Go', 'ogm-header-title');
        this._headerSubtitle = caption();
        this._headerSubtitle.style_class = 'ogm-header-subtitle';
        titleBox.add_child(title);
        titleBox.add_child(this._headerSubtitle);

        this._chip = horizontal(6);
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
        this._dataBox = vertical(12);
        this._dataBox.set_width(CONTENT_WIDTH);
        this._dataBox.x_expand = true;

        const hero = horizontal(14);
        hero.set_width(CONTENT_WIDTH);
        hero.x_expand = true;
        const ringOverlay = new St.Widget({ layout_manager: new Clutter.BinLayout() });
        ringOverlay.set_size(92, 92);
        this._ring = new MeterRing();
        this._ring.set_size(92, 92);
        ringOverlay.add_child(this._ring);

        const ringCenter = vertical(0);
        ringCenter.x_align = Clutter.ActorAlign.CENTER;
        ringCenter.y_align = Clutter.ActorAlign.CENTER;
        this._ringPercent = label('—', 'ogm-ring-number');
        this._ringPercent.x_align = Clutter.ActorAlign.CENTER;
        const ringUnit = label('used', 'ogm-ring-unit');
        ringUnit.x_align = Clutter.ActorAlign.CENTER;
        ringUnit.opacity = MUTED_OPACITY;
        ringCenter.add_child(this._ringPercent);
        ringCenter.add_child(ringUnit);
        ringOverlay.add_child(ringCenter);

        const heroText = vertical(4);
        heroText.x_expand = true;
        const captionText = caption('Monthly allowance');
        this._heroRemaining = label('—', 'ogm-hero-remaining');
        this._heroReset = caption();
        this._heroMoney = label('', 'ogm-hero-estimate');
        this._heroMoney.clutter_text.line_wrap = true;
        this._heroMoney.opacity = MUTED_OPACITY;
        heroText.add_child(captionText);
        heroText.add_child(this._heroRemaining);
        heroText.add_child(this._heroReset);
        heroText.add_child(this._heroMoney);

        hero.add_child(ringOverlay);
        hero.add_child(heroText);
        this._dataBox.add_child(hero);

        const windows = vertical(8);
        windows.set_width(CONTENT_WIDTH);
        windows.x_expand = true;
        this._rollingRow = this._createWindowRow('5-hour');
        this._weeklyRow = this._createWindowRow('Week');
        windows.add_child(this._rollingRow.box);
        windows.add_child(this._weeklyRow.box);
        this._dataBox.add_child(windows);

        this.widget.add_child(this._dataBox);
    }

    private _createWindowRow(name: string): WindowRow {
        const box = vertical(3);
        box.set_width(CONTENT_WIDTH);
        box.x_expand = true;
        const top = horizontal(8);
        top.set_width(CONTENT_WIDTH);
        top.x_expand = true;
        const nameLabel = label(name, 'ogm-body');
        nameLabel.x_expand = true;
        const percent = label('—', 'ogm-window-percent');
        top.add_child(nameLabel);
        top.add_child(percent);

        const bar = new MeterBar();
        bar.set_width(WINDOW_BAR_WIDTH);
        const reset = caption();
        reset.x_align = Clutter.ActorAlign.END;
        const barLine = horizontal(8);
        barLine.set_width(CONTENT_WIDTH);
        barLine.x_expand = true;
        barLine.add_child(bar);
        barLine.add_child(reset);

        box.add_child(top);
        box.add_child(barLine);
        return { box, percent, reset, bar };
    }

    private _buildEmpty(): void {
        this._emptyBox = vertical(4);
        this._emptyBox.set_width(CONTENT_WIDTH);
        this._emptyBox.x_expand = true;
        this._emptyTitle = label('Connecting to OpenCode…', 'ogm-empty-title');
        this._emptyTitle.set_width(CONTENT_WIDTH);
        this._emptyBody = caption('Reading usage through the local CLI.');
        this._emptyBody.set_width(CONTENT_WIDTH);
        this._emptyBox.add_child(this._emptyTitle);
        this._emptyBox.add_child(this._emptyBody);
        this._emptyBox.visible = false;
        this.widget.add_child(this._emptyBox);
    }

    private _buildPeak(): void {
        this._peakBox = vertical(8);
        this._peakBox.set_width(CONTENT_WIDTH);
        this._peakBox.x_expand = true;
        const titleRow = horizontal(8);
        titleRow.set_width(CONTENT_WIDTH);
        titleRow.x_expand = true;
        const title = label('DeepSeek hours', 'ogm-section-title');
        title.x_expand = true;
        const cheaper = caption('off-peak 50% cheaper');
        cheaper.x_align = Clutter.ActorAlign.END;
        titleRow.add_child(title);
        titleRow.add_child(cheaper);

        this._peakStatus = label('—', 'ogm-body');
        this._peakStatus.clutter_text.line_wrap = true;
        this._peakStrip = new PeakStrip();
        this._peakStrip.set_width(CONTENT_WIDTH);

        const ticks = horizontal(0);
        ticks.set_width(CONTENT_WIDTH);
        ticks.x_expand = true;
        const tickLabels = ['00', '06', '12', '18', '24'];
        for (let index = 0; index < tickLabels.length; index++) {
            const tick = label(tickLabels[index] ?? '', 'ogm-timeline-tick');
            tick.x_expand = true;
            tick.opacity = MUTED_OPACITY;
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
        this._peakBox.add_child(this._peakStrip);
        this._peakBox.add_child(ticks);
        this.widget.add_child(this._peakBox);
    }

    private _buildTokens(): void {
        this._tokensBox = vertical(8);
        this._tokensBox.set_width(CONTENT_WIDTH);
        this._tokensBox.x_expand = true;
        const titleRow = horizontal(8);
        titleRow.set_width(CONTENT_WIDTH);
        titleRow.x_expand = true;
        const title = label('Local tokens', 'ogm-section-title');
        title.x_expand = true;
        const scope = caption('this device');
        scope.x_align = Clutter.ActorAlign.END;
        titleRow.add_child(title);
        titleRow.add_child(scope);

        const values = horizontal(12);
        values.set_width(CONTENT_WIDTH);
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
        this._peakStrip.setTimeline(day.startMs, day.endMs, segments, nowMs);

        if (peak.kind === 'peak') {
            const next = getNextOffPeakStart(now);
            this._peakStatus.text = next
                ? `Peak · off-peak ${formatNextTransition(next.getTime(), nowMs)} (${formatClock(next.getTime())})`
                : 'Peak now';
        } else if (peak.kind === 'holiday') {
            this._peakStatus.text = `${peak.holidayName ?? 'Chinese holiday'} · off-peak all day`;
        } else {
            const next = getNextPeakStart(now);
            this._peakStatus.text = next
                ? `Next peak ${formatNextTransition(next.getTime(), nowMs)} (${formatClock(next.getTime())})`
                : 'No peak in the next 8 days';
        }

        const ranges = segments.map(
            (segment) => `${formatClock(segment.startMs)}–${formatClock(segment.endMs)}`,
        );
        const schedule = ranges.length > 0 ? `Peak today: ${ranges.join(', ')}` : 'No peak today';
        const coverage = peak.holidayDataAvailable
            ? ''
            : ` · holiday data through ${getHolidayCoverageLabel()}`;
        this._peakStrip.accessible_name =
            peak.kind === 'peak'
                ? `Peak now. ${schedule}${coverage}`
                : `${peak.kind === 'holiday' ? 'Chinese holiday. ' : 'Off-peak now. '}${schedule}${coverage}`;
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

        this._ring.setValue(monthly.percent, monthlyLevel);
        this._ring.accessible_name = `Monthly allowance: ${formatPercent(monthly.percent)} used`;
        this._ringPercent.text = formatPercent(monthly.percent);

        const remaining = Math.max(0, 100 - monthly.percent);
        this._heroRemaining.text = `${formatPercent(remaining)} left`;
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
