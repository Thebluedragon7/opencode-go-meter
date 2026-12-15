// SPDX-License-Identifier: GPL-2.0-or-later

import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import St from 'gi://St';

import {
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
import type { PeakState, ServiceState, UsageWindow } from '../lib/types.ts';
import { MeterGauge } from './meter-gauge.ts';
import { PeakStrip } from './peak-strip.ts';
import { TokenBar } from './token-bar.ts';

interface WindowRow {
    box: St.BoxLayout;
    meta: St.Label;
}

const MUTED_OPACITY = 168;
const POPUP_WIDTH = 400;

function applySpacing(box: St.BoxLayout, spacing: number): void {
    const layout = box.get_layout_manager() as Clutter.BoxLayout;
    const apply = (): void => {
        layout.spacing = spacing;
    };

    apply();
    // St resets layout spacing from the theme node when the style changes.
    // Run after the built-in theme handler so its reset does not win.
    box.connect_after('style-changed', apply);
    box.connect('notify::mapped', apply);
}

function horizontal(spacing = 0): St.BoxLayout {
    const box = new St.BoxLayout({ orientation: Clutter.Orientation.HORIZONTAL });
    applySpacing(box, spacing);
    box.x_align = Clutter.ActorAlign.FILL;
    box.y_align = Clutter.ActorAlign.FILL;
    return box;
}

function vertical(spacing = 0): St.BoxLayout {
    const box = new St.BoxLayout({ orientation: Clutter.Orientation.VERTICAL });
    applySpacing(box, spacing);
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
    private _heroReset!: St.Label;
    private _rollingRow!: WindowRow;
    private _weeklyRow!: WindowRow;

    private _emptyBox!: St.BoxLayout;
    private _emptyTitle!: St.Label;
    private _emptyBody!: St.Label;

    private _peakBox!: St.BoxLayout;
    private _peakStatus!: St.Label;
    private _peakStrip!: PeakStrip;

    private _tokensBox!: St.BoxLayout;
    private _tokensTotal!: St.Label;
    private _tokensFigure!: St.BoxLayout;
    private _tokenBar!: TokenBar;
    private _tokensLegend!: St.BoxLayout;
    private _tokenInput!: St.Label;
    private _tokenOutput!: St.Label;
    private _tokenReasoning!: St.Label;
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
            this._renderLimits(state, nowMs);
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
        this._dataBox = vertical(24);
        this._dataBox.x_expand = true;

        const hero = vertical(8);
        hero.x_expand = true;

        const heroTop = horizontal(8);
        heroTop.x_expand = true;
        const heroCaption = label('Monthly allowance', 'ogm-body');
        heroCaption.x_expand = true;
        this._heroRemaining = label('—', 'ogm-hero-remaining');
        this._heroRemaining.x_align = Clutter.ActorAlign.END;
        heroTop.add_child(heroCaption);
        heroTop.add_child(this._heroRemaining);

        this._heroReset = caption();
        this._gauge = new MeterGauge();

        hero.add_child(heroTop);
        hero.add_child(this._heroReset);
        hero.add_child(this._gauge);
        this._dataBox.add_child(hero);

        const windows = vertical(12);
        windows.x_expand = true;
        this._rollingRow = this._createWindowRow('5-hour');
        this._weeklyRow = this._createWindowRow('Week');
        windows.add_child(this._rollingRow.box);
        windows.add_child(this._weeklyRow.box);
        this._dataBox.add_child(windows);

        this.widget.add_child(this._dataBox);
    }

    private _createWindowRow(name: string): WindowRow {
        const box = horizontal(8);
        box.x_expand = true;
        const nameLabel = label(name, 'ogm-body');
        nameLabel.x_expand = true;
        const meta = label('—', 'ogm-window-meta');
        meta.x_align = Clutter.ActorAlign.END;
        box.add_child(nameLabel);
        box.add_child(meta);
        return { box, meta };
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
        this._peakStrip = new PeakStrip();

        this._peakBox.add_child(titleRow);
        this._peakBox.add_child(this._peakStatus);
        this._peakBox.add_child(this._peakStrip);
        this.widget.add_child(this._peakBox);
    }

    private _buildTokens(): void {
        this._tokensBox = vertical(10);
        this._tokensBox.x_expand = true;
        const titleRow = horizontal(8);
        titleRow.x_expand = true;
        const title = label('Local tokens', 'ogm-section-title');
        title.x_expand = true;
        this._tokensTotal = label('', 'ogm-tokens-total');
        this._tokensTotal.x_align = Clutter.ActorAlign.END;
        titleRow.add_child(title);
        titleRow.add_child(this._tokensTotal);

        this._tokensFigure = vertical(8);
        this._tokensFigure.x_expand = true;
        this._tokenBar = new TokenBar();

        this._tokensLegend = horizontal(12);
        this._tokensLegend.x_expand = true;
        const inputItem = this._createTokenLegendItem('ogm-token-dot-input');
        this._tokenInput = inputItem.label;
        const outputItem = this._createTokenLegendItem('ogm-token-dot-output');
        this._tokenOutput = outputItem.label;
        const reasoningItem = this._createTokenLegendItem('ogm-token-dot-reasoning');
        this._tokenReasoning = reasoningItem.label;
        this._tokensLegend.add_child(inputItem.box);
        this._tokensLegend.add_child(outputItem.box);
        this._tokensLegend.add_child(reasoningItem.box);

        this._tokensFigure.add_child(this._tokenBar);
        this._tokensFigure.add_child(this._tokensLegend);

        this._tokensFoot = caption();

        this._tokensBox.add_child(titleRow);
        this._tokensBox.add_child(this._tokensFigure);
        this._tokensBox.add_child(this._tokensFoot);
        this.widget.add_child(this._tokensBox);
    }

    private _createTokenLegendItem(dotClass: string): { box: St.BoxLayout; label: St.Label } {
        const box = horizontal(5);
        const dot = new St.Widget({ style_class: `ogm-token-dot ${dotClass}` });
        dot.y_align = Clutter.ActorAlign.CENTER;
        const text = label('—', 'ogm-token-legend');
        text.y_align = Clutter.ActorAlign.CENTER;
        box.add_child(dot);
        box.add_child(text);
        return { box, label: text };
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
            this._peakStatus.text = next
                ? `Peak until ${clock(next.getTime())} · ${formatDuration(next.getTime() - nowMs)} left`
                : 'Peak now';
        } else if (peak.kind === 'holiday') {
            this._peakStatus.text = `${peak.holidayName ?? 'Chinese holiday'} · off-peak all day`;
        } else {
            const next = getNextPeakWindow(now);
            this._peakStatus.text = next
                ? `Next peak ${clock(next.startMs)}–${clock(next.endMs)} · ${formatNextTransition(next.startMs, nowMs)}`
                : 'No peak in the next 8 days';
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

    private _renderLimits(state: Readonly<ServiceState>, nowMs: number): void {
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
        this._heroReset.text =
            `${formatPercent(monthly.percent)} used · ` +
            formatResetRelative(monthly.resetsAt.getTime(), nowMs).replace(/^Resets/, 'resets');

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
        row.meta.text =
            `${formatPercent(window.percent)} used · ` +
            formatResetRelative(window.resetsAt.getTime(), nowMs).replace(/^Resets/, 'resets');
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

    private _setTokenLegend(input: string, output: string, reasoning: string): void {
        this._tokenInput.text = `${input} input`;
        this._tokenOutput.text = `${output} output`;
        this._tokenReasoning.text = `${reasoning} reasoning`;
    }

    private _renderTokens(state: Readonly<ServiceState>): void {
        if (state.stats) {
            const { input, output, reasoning, cacheRead, cachedPercent } = state.stats;
            const total = input + output + reasoning;
            const empty = total + cacheRead === 0;
            if (empty) {
                this._tokensFigure.visible = false;
                this._tokensTotal.visible = false;
                this._tokensFoot.text = 'No local Go usage in this period';
                return;
            }

            this._tokensFigure.visible = true;
            this._tokenBar.visible = true;
            this._tokensTotal.visible = true;
            this._tokensTotal.text = `${formatTokens(total)} total`;
            this._setTokenLegend(
                formatTokens(input),
                formatTokens(output),
                formatTokens(reasoning),
            );
            this._tokenBar.setValues(input, output, reasoning);
            this._tokenBar.accessible_name =
                `Token breakdown: ${formatTokens(input)} input, ` +
                `${formatTokens(output)} output, ${formatTokens(reasoning)} reasoning. ` +
                `${formatCachedPercent(cachedPercent)} input.`;
            this._tokensFoot.text =
                `${formatCachedPercent(cachedPercent)} input` +
                (state.statsLoading ? ' · updating…' : '');
            return;
        }

        this._tokensFigure.visible = true;
        this._tokenBar.visible = false;
        this._tokensTotal.visible = false;
        this._setTokenLegend('—', '—', '—');
        if (state.statsLoading) {
            this._tokensFoot.text = 'Loading tokens…';
        } else if (state.statsError) {
            this._tokensFoot.text = 'Token stats unavailable';
        } else {
            this._tokensFoot.text = 'No token data yet';
        }
    }
}
