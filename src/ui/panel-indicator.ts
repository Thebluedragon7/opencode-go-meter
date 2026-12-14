// SPDX-License-Identifier: GPL-2.0-or-later

import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import St from 'gi://St';

import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

import { POPUP_TICK_SECONDS, WINDOW_LABELS } from '../lib/constants.ts';
import { describeError } from '../lib/errors.ts';
import { formatPercent } from '../lib/format.ts';
import { getPanelDetailText, parsePanelDetail, parsePanelMetric } from '../lib/panel-label.ts';
import { getPeakState } from '../lib/peak-hours.ts';
import { deriveUsageStatus, getDashboardUrl, getPanelDisplay } from '../lib/usage-model.ts';
import type { ServiceState } from '../lib/types.ts';
import { PopupContent } from './popup-content.ts';

export interface PanelIndicatorCallbacks {
    onOpen: () => void;
    onClose: () => void;
    onRefresh: () => void;
    onDashboard: (url: string) => void;
    onSettings: () => void;
}

export class PanelIndicator extends PanelMenu.Button {
    static {
        GObject.registerClass(this);
    }

    private readonly _settings: Gio.Settings;
    private readonly _callbacks: PanelIndicatorCallbacks;
    private readonly _panelBox: St.BoxLayout;
    private readonly _dot: St.Widget;
    private readonly _label: St.Label;
    private readonly _detailLabel: St.Label;
    private readonly _content: PopupContent;
    private readonly _refreshItem: PopupMenu.PopupImageMenuItem;
    private readonly _menu: PopupMenu.PopupMenu;
    private _state: Readonly<ServiceState> | null = null;
    private _popupOpen = false;
    private _tickId = 0;
    private _detailTickId = 0;

    constructor(settings: Gio.Settings, callbacks: PanelIndicatorCallbacks) {
        super(0.5, 'OpenCode Go Meter');

        this._settings = settings;
        this._callbacks = callbacks;

        this._panelBox = new St.BoxLayout({
            style_class: 'ogm-panel-box',
            y_align: Clutter.ActorAlign.CENTER,
        });
        const panelLayout = this._panelBox.get_layout_manager() as Clutter.BoxLayout;
        panelLayout.spacing = 5;
        this._dot = new St.Widget({
            style_class: 'ogm-dot ogm-dot-warning',
            y_align: Clutter.ActorAlign.CENTER,
        });
        this._dot.visible = false;
        this._label = new St.Label({
            text: 'Go …',
            style_class: 'ogm-panel-label',
            y_align: Clutter.ActorAlign.CENTER,
        });
        this._detailLabel = new St.Label({
            text: '',
            style_class: 'ogm-panel-detail',
            y_align: Clutter.ActorAlign.CENTER,
        });
        this._detailLabel.visible = false;
        this._panelBox.add_child(this._dot);
        this._panelBox.add_child(this._label);
        this._panelBox.add_child(this._detailLabel);
        this.add_child(this._panelBox);
        this.accessible_name = 'OpenCode Go usage';

        this._menu = this.menu as PopupMenu.PopupMenu;
        this._content = new PopupContent(settings);
        const contentSection = new PopupMenu.PopupMenuSection();
        contentSection.box.add_child(this._content.widget);
        this._menu.addMenuItem(contentSection);
        this._menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

        this._refreshItem = new PopupMenu.PopupImageMenuItem(
            'Refresh now',
            'view-refresh-symbolic',
        );
        this._refreshItem.add_style_class_name('ogm-action');
        this._refreshItem.connect('activate', () => this._callbacks.onRefresh());
        this._menu.addMenuItem(this._refreshItem);

        const dashboardItem = new PopupMenu.PopupImageMenuItem(
            'Open dashboard',
            'web-browser-symbolic',
        );
        dashboardItem.add_style_class_name('ogm-action');
        dashboardItem.connect('activate', () => {
            this._callbacks.onDashboard(getDashboardUrl(this._state?.limits ?? null));
        });
        this._menu.addMenuItem(dashboardItem);

        const settingsItem = new PopupMenu.PopupImageMenuItem('Settings', 'emblem-system-symbolic');
        settingsItem.add_style_class_name('ogm-action');
        settingsItem.connect('activate', () => this._callbacks.onSettings());
        this._menu.addMenuItem(settingsItem);

        this._menu.connect('open-state-changed', (_menu, open) => this._onOpenChanged(open));
        this.connect('destroy', () => {
            this._stopTick();
            this._stopDetailTick();
            this._state = null;
        });
    }

    render(state: Readonly<ServiceState>): void {
        this._state = state;
        this._updatePanelText(state);

        if (state.limitsError) {
            this._panelBox.opacity = state.limits ? 175 : 155;
        } else {
            this._panelBox.opacity = 255;
        }

        this._refreshItem.sensitive = !state.isRefreshingLimits;
        this._refreshItem.label.text = state.isRefreshingLimits ? 'Refreshing…' : 'Refresh now';
        this._content.render(state);
    }

    private _updatePanelText(state: Readonly<ServiceState>): void {
        const nowMs = Date.now();
        const metric = parsePanelMetric(this._settings.get_string('panel-metric'));
        const detail = parsePanelDetail(this._settings.get_string('panel-detail'));
        const display = getPanelDisplay(state, metric);
        const detailText = getPanelDetailText(state, metric, detail, nowMs);

        this._label.text = display.text;
        this._detailLabel.text = detailText;
        this._detailLabel.visible = detailText.length > 0;
        this._dot.visible = this._settings.get_boolean('show-warning-dot') && display.dot !== null;
        if (display.dot) {
            this._dot.style_class = `ogm-dot ogm-dot-${display.dot}`;
        }

        this._syncDetailTick(detail);
        this.accessible_name = this._buildAccessibleName(state);
    }

    private _syncDetailTick(detail: string): void {
        if (detail === 'none') {
            this._stopDetailTick();
            return;
        }

        if (this._detailTickId !== 0) {
            return;
        }

        this._detailTickId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 60, () => {
            if (!this._state) {
                this._detailTickId = 0;
                return GLib.SOURCE_REMOVE;
            }

            this._updatePanelText(this._state);
            return GLib.SOURCE_CONTINUE;
        });
    }

    private _stopDetailTick(): void {
        if (this._detailTickId !== 0) {
            GLib.source_remove(this._detailTickId);
            this._detailTickId = 0;
        }
    }

    refreshSettings(): void {
        if (this._state) {
            this.render(this._state);
        }
    }

    private _onOpenChanged(open: boolean): void {
        this._popupOpen = open;
        if (open) {
            this._callbacks.onOpen();
            this._startTick();
            if (this._state) {
                this._content.render(this._state);
            }
        } else {
            this._stopTick();
            this._callbacks.onClose();
        }
    }

    private _startTick(): void {
        if (this._tickId !== 0) {
            return;
        }

        this._tickId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, POPUP_TICK_SECONDS, () => {
            if (!this._popupOpen) {
                this._tickId = 0;
                return GLib.SOURCE_REMOVE;
            }

            if (this._state) {
                this._content.render(this._state);
            }
            return GLib.SOURCE_CONTINUE;
        });
    }

    private _stopTick(): void {
        if (this._tickId !== 0) {
            GLib.source_remove(this._tickId);
            this._tickId = 0;
        }
    }

    private _buildAccessibleName(state: Readonly<ServiceState>): string {
        const peak = getPeakState(new Date());
        const peakText =
            peak.kind === 'peak'
                ? 'DeepSeek peak now.'
                : peak.kind === 'holiday'
                  ? `Chinese holiday ${peak.holidayName ?? ''}, off-peak.`
                  : 'DeepSeek off-peak now.';

        if (!state.limits) {
            const errorText = state.limitsError
                ? describeError(state.limitsError).title
                : 'Loading usage.';
            return `OpenCode Go. ${errorText}. ${peakText}`;
        }

        const snapshot = state.limits;
        const status = deriveUsageStatus(snapshot);
        const parts = [
            'OpenCode Go.',
            `Monthly allowance ${formatPercent(snapshot.monthly.percent)} used, ` +
                `${formatPercent(100 - snapshot.monthly.percent)} left.`,
            `${formatPercent(snapshot.rolling.percent)} of the 5-hour window used.`,
            `${formatPercent(snapshot.weekly.percent)} of the weekly window used.`,
        ];

        if (status.level === 'limited' && status.binding) {
            parts.push(`${WINDOW_LABELS[status.binding]} limit reached.`);
        }

        parts.push(peakText);
        return parts.join(' ');
    }
}
