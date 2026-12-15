// SPDX-License-Identifier: GPL-2.0-or-later

import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';
import Gio from 'gi://Gio';

import { ExtensionPreferences } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import { CliGateway } from './lib/cli-gateway.ts';
import {
    EXTENSION_VERSION,
    PANEL_DETAILS,
    PANEL_METRICS,
    PANEL_POSITIONS,
    TIME_FORMATS,
} from './lib/constants.ts';
import { describeError, toAppError } from './lib/errors.ts';
import { formatPercent, formatPlanPrice } from './lib/format.ts';

const PANEL_METRIC_LABELS = [
    'Monthly used',
    'Monthly remaining',
    '5-hour remaining',
    'Weekly remaining',
    'Least remaining',
];
const PANEL_DETAIL_LABELS = ['None', 'Reset countdown', 'DeepSeek transition'];
const PANEL_POSITION_LABELS = ['Left', 'Center', 'Right'];
const TIME_FORMAT_LABELS = ['24-hour', '12-hour'];

function panelMetricIndex(value: string): number {
    const index = PANEL_METRICS.indexOf(value as (typeof PANEL_METRICS)[number]);
    return index >= 0 ? index : 0;
}

function panelDetailIndex(value: string): number {
    const index = PANEL_DETAILS.indexOf(value as (typeof PANEL_DETAILS)[number]);
    return index >= 0 ? index : 0;
}

function panelPositionIndex(value: string): number {
    const index = PANEL_POSITIONS.indexOf(value as (typeof PANEL_POSITIONS)[number]);
    return index >= 0 ? index : 0;
}

function timeFormatIndex(value: string): number {
    const index = TIME_FORMATS.indexOf(value as (typeof TIME_FORMATS)[number]);
    return index >= 0 ? index : 0;
}

function createSpinRow(
    title: string,
    subtitle: string,
    value: number,
    lower: number,
    upper: number,
    step: number,
    digits: number,
): Adw.SpinRow {
    // Set bounds before the value: the default upper bound is 0, so a value
    // passed in the constructor can be clamped to 0 before upper is applied.
    const adjustment = new Gtk.Adjustment({
        lower,
        upper,
        step_increment: step,
        page_increment: step * 5,
        page_size: 0,
    });
    adjustment.set_value(value);

    const row = new Adw.SpinRow({
        title,
        subtitle,
        adjustment,
        digits,
    });
    row.value = value;
    return row;
}

export default class OpenCodeGoMeterPreferences extends ExtensionPreferences {
    override async fillPreferencesWindow(window: Adw.PreferencesWindow): Promise<void> {
        const settings = this.getSettings();
        const page = new Adw.PreferencesPage({
            title: 'General',
            icon_name: 'preferences-system-symbolic',
        });
        window.add(page);

        this._buildPanelGroup(page, settings);
        this._buildPopupGroup(page, settings);
        this._buildRefreshGroup(page, settings);
        this._buildEstimateGroup(page, settings);
        this._buildSourceGroup(page, settings);
        this._buildAboutGroup(page, window, settings);
    }

    private _buildPanelGroup(page: Adw.PreferencesPage, settings: Gio.Settings): void {
        const group = new Adw.PreferencesGroup({
            title: 'Panel',
            description:
                'Choose where the meter appears and which usage value it shows next to the OpenCode Go label.',
        });
        page.add(group);

        const row = new Adw.ComboRow({
            title: 'Panel metric',
            subtitle: 'The popup always shows all three usage windows.',
        });
        const model = new Gtk.StringList();
        for (const value of PANEL_METRIC_LABELS) {
            model.append(value);
        }
        row.model = model;
        row.selected = panelMetricIndex(settings.get_string('panel-metric'));
        row.connect('notify::selected', () => {
            const value = PANEL_METRICS[row.selected];
            if (value) {
                settings.set_string('panel-metric', value);
            }
        });
        group.add(row);

        const detailRow = new Adw.ComboRow({
            title: 'Secondary detail',
            subtitle: 'A compact countdown or DeepSeek transition after the metric.',
        });
        const detailModel = new Gtk.StringList();
        for (const label of PANEL_DETAIL_LABELS) {
            detailModel.append(label);
        }
        detailRow.model = detailModel;
        detailRow.selected = panelDetailIndex(settings.get_string('panel-detail'));
        detailRow.connect('notify::selected', () => {
            const value = PANEL_DETAILS[detailRow.selected];
            if (value) {
                settings.set_string('panel-detail', value);
            }
        });
        group.add(detailRow);

        const positionRow = new Adw.ComboRow({
            title: 'Panel position',
            subtitle: 'Where the meter sits in the top panel.',
        });
        const positionModel = new Gtk.StringList();
        for (const label of PANEL_POSITION_LABELS) {
            positionModel.append(label);
        }
        positionRow.model = positionModel;
        positionRow.selected = panelPositionIndex(settings.get_string('panel-position'));
        positionRow.connect('notify::selected', () => {
            const value = PANEL_POSITIONS[positionRow.selected];
            if (value) {
                settings.set_string('panel-position', value);
            }
        });
        group.add(positionRow);

        const warningRow = new Adw.SwitchRow({
            title: 'Warning dot',
            subtitle: 'Orange at 75% used, red at 90% or when a window is limited.',
            active: settings.get_boolean('show-warning-dot'),
        });
        warningRow.connect('notify::active', () => {
            settings.set_boolean('show-warning-dot', warningRow.active);
        });
        group.add(warningRow);
    }

    private _buildRefreshGroup(page: Adw.PreferencesPage, settings: Gio.Settings): void {
        const group = new Adw.PreferencesGroup({
            title: 'Refresh',
            description: 'The popup refreshes on open and keeps the last reading while offline.',
        });
        page.add(group);

        const row = createSpinRow(
            'Poll interval',
            'Seconds between local OpenCode CLI reads.',
            settings.get_int('refresh-interval'),
            60,
            600,
            30,
            0,
        );
        row.connect('notify::value', () => {
            settings.set_int('refresh-interval', Math.round(row.value));
        });
        group.add(row);
    }

    private _buildEstimateGroup(page: Adw.PreferencesPage, settings: Gio.Settings): void {
        const group = new Adw.PreferencesGroup({
            title: 'Estimates',
            description:
                'Optional dollar context. The percentage is authoritative; dollars are calculated locally from that percentage.',
        });
        page.add(group);

        let syncEstimateRows = (): void => {};

        const estimateRow = new Adw.SwitchRow({
            title: 'Show dollar estimates',
            subtitle: 'Adds an estimated allowance line to the popup.',
            active: settings.get_boolean('show-estimate'),
        });
        estimateRow.connect('notify::active', () => {
            settings.set_boolean('show-estimate', estimateRow.active);
            syncEstimateRows();
        });
        group.add(estimateRow);

        const allowanceRow = createSpinRow(
            'Monthly allowance',
            'Included usage value in USD. Go defaults to $60 for DeepSeek Flash.',
            settings.get_int('monthly-allowance-cents') / 100,
            0,
            100000,
            1,
            2,
        );
        allowanceRow.connect('notify::value', () => {
            settings.set_int(
                'monthly-allowance-cents',
                Math.max(0, Math.round(allowanceRow.value * 100)),
            );
        });
        group.add(allowanceRow);

        const priceRow = createSpinRow(
            'Plan price',
            'Subscription price shown in About. Set to 0 to hide it.',
            settings.get_int('plan-price-cents') / 100,
            0,
            100000,
            1,
            2,
        );
        priceRow.connect('notify::value', () => {
            settings.set_int('plan-price-cents', Math.max(0, Math.round(priceRow.value * 100)));
        });
        group.add(priceRow);

        syncEstimateRows = (): void => {
            allowanceRow.visible = settings.get_boolean('show-estimate');
        };
        syncEstimateRows();
    }

    private _buildPopupGroup(page: Adw.PreferencesPage, settings: Gio.Settings): void {
        const group = new Adw.PreferencesGroup({
            title: 'Popup content',
            description: 'Choose which supporting sections appear below the usage summary.',
        });
        page.add(group);

        const peakRow = new Adw.SwitchRow({
            title: 'Show DeepSeek timeline',
            subtitle: 'Adds the pricing timeline and next transition to the popup.',
            active: settings.get_boolean('show-peak'),
        });
        peakRow.connect('notify::active', () => {
            settings.set_boolean('show-peak', peakRow.active);
        });
        group.add(peakRow);

        const tokensRow = new Adw.SwitchRow({
            title: 'Show local tokens',
            subtitle: 'Token counts come from this device’s OpenCode history.',
            active: settings.get_boolean('show-tokens'),
        });
        tokensRow.connect('notify::active', () => {
            settings.set_boolean('show-tokens', tokensRow.active);
        });
        group.add(tokensRow);

        const timeFormatRow = new Adw.ComboRow({
            title: 'Clock format',
            subtitle: '12-hour or 24-hour time for DeepSeek transitions.',
        });
        const timeFormatModel = new Gtk.StringList();
        for (const label of TIME_FORMAT_LABELS) {
            timeFormatModel.append(label);
        }
        timeFormatRow.model = timeFormatModel;
        timeFormatRow.selected = timeFormatIndex(settings.get_string('time-format'));
        timeFormatRow.connect('notify::selected', () => {
            const value = TIME_FORMATS[timeFormatRow.selected];
            if (value) {
                settings.set_string('time-format', value);
            }
        });
        group.add(timeFormatRow);
    }

    private _buildSourceGroup(page: Adw.PreferencesPage, settings: Gio.Settings): void {
        const group = new Adw.PreferencesGroup({
            title: 'OpenCode',
            description:
                'The extension delegates authentication to the local OpenCode CLI. It never reads or stores server credentials.',
        });
        page.add(group);

        const binaryRow = new Adw.EntryRow({
            title: 'OpenCode binary',
            text: settings.get_string('opencode-binary'),
        });
        binaryRow.connect('notify::text', () => {
            const text = binaryRow.text.trim();
            if (text.length > 0) {
                settings.set_string('opencode-binary', text);
            }
        });
        group.add(binaryRow);

        const statusRow = new Adw.ActionRow({
            title: 'Connection',
            subtitle: 'Not tested',
        });
        const testButton = new Gtk.Button({ label: 'Test' });
        testButton.set_valign(Gtk.Align.CENTER);
        statusRow.add_suffix(testButton);
        testButton.connect('clicked', () => {
            void this._testConnection(statusRow, testButton, settings);
        });
        group.add(statusRow);
    }

    private async _testConnection(
        row: Adw.ActionRow,
        button: Gtk.Button,
        settings: Gio.Settings,
    ): Promise<void> {
        const gateway = new CliGateway(settings.get_string('opencode-binary'));
        button.sensitive = false;
        row.subtitle = 'Testing…';

        try {
            const info = await gateway.fetchInfo();
            const limits = await gateway.fetchLimits();
            row.subtitle = `Connected · OpenCode ${info.version} · monthly ${formatPercent(
                limits.monthly.percent,
            )} used`;
        } catch (error) {
            row.subtitle = describeError(toAppError(error)).title;
        } finally {
            gateway.cancelAll();
            button.sensitive = true;
        }
    }

    private _buildAboutGroup(
        page: Adw.PreferencesPage,
        window: Adw.PreferencesWindow,
        settings: Gio.Settings,
    ): void {
        const group = new Adw.PreferencesGroup({ title: 'About' });
        page.add(group);

        const planPrice = formatPlanPrice(settings.get_int('plan-price-cents'));
        const row = new Adw.ActionRow({
            title: 'OpenCode Go Meter',
            subtitle: `Version ${EXTENSION_VERSION}${planPrice ? ` · ${planPrice}` : ''} · local-only, no telemetry`,
        });
        const button = new Gtk.Button({ label: 'Credits' });
        button.set_valign(Gtk.Align.CENTER);
        row.add_suffix(button);
        button.connect('clicked', () => {
            const about = new Adw.AboutWindow({
                transient_for: window,
                modal: true,
                application_name: 'OpenCode Go Meter',
                version: EXTENSION_VERSION,
                developer_name: 'Milan Gurung (thebluedragon7)',
                developers: ['Milan Gurung (thebluedragon7) https://github.com/Thebluedragon7'],
                designers: ['Milan Gurung (thebluedragon7)'],
                comments:
                    'A calm panel meter for OpenCode Go usage, estimated allowance value, local token counts and DeepSeek peak hours.',
                website: 'https://github.com/Thebluedragon7/opencode-go-meter',
                issue_url: 'https://github.com/Thebluedragon7/opencode-go-meter/issues',
                license_type: Gtk.License.GPL_2_0,
                copyright: '© 2026 Milan Gurung',
            });
            about.add_credit_section('Built with', [
                'OpenCode https://opencode.ai',
                'DeepSeek https://www.deepseek.com',
                'GNOME https://www.gnome.org',
            ]);
            about.present();
        });
        group.add(row);
    }
}
