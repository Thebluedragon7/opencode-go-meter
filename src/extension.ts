// SPDX-License-Identifier: GPL-2.0-or-later

import Gio from 'gi://Gio';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';

import { OPENCODE_CONSOLE_PREFIX, OPENCODE_CONSOLE_URL } from './lib/constants.ts';
import { CliGateway } from './lib/cli-gateway.ts';
import { getPanelPlacement } from './lib/panel-position.ts';
import { UsageService } from './lib/usage-service.ts';
import { PanelIndicator } from './ui/panel-indicator.ts';

const RENDER_SETTINGS_KEYS = [
    'panel-metric',
    'panel-detail',
    'show-warning-dot',
    'show-estimate',
    'monthly-allowance-cents',
    'plan-price-cents',
    'show-peak',
    'show-tokens',
    'time-format',
];

export default class OpenCodeGoMeterExtension extends Extension {
    private _settings: Gio.Settings | null = null;
    private _service: UsageService | null = null;
    private _indicator: PanelIndicator | null = null;
    private _settingsSignals: number[] = [];

    override enable(): void {
        const settings = this.getSettings();
        const gateway = new CliGateway(settings.get_string('opencode-binary'));
        const service = new UsageService({
            gateway,
            getRefreshIntervalSeconds: () => settings.get_int('refresh-interval'),
            onChange: (state) => this._indicator?.render(state),
        });

        this._settings = settings;
        this._service = service;
        this._createIndicator(settings, service);
        this._connectSettings(settings);
        service.start();
    }

    override disable(): void {
        for (const signalId of this._settingsSignals) {
            this._settings?.disconnect(signalId);
        }
        this._settingsSignals = [];

        this._service?.stop();
        this._service = null;

        this._indicator?.destroy();
        this._indicator = null;

        this._settings = null;
    }

    private _createIndicator(settings: Gio.Settings, service: UsageService): void {
        const previous = this._indicator;
        this._indicator = null;
        previous?.destroy();

        const indicator = new PanelIndicator(settings, {
            onOpen: () => service.onPopupOpened(),
            onClose: () => service.onPopupClosed(),
            onRefresh: () => {
                void service.refresh();
                void service.refreshStats({ force: true });
            },
            onDashboard: (url) => this._openUrl(url),
            onSettings: () => this.openPreferences(),
        });

        this._indicator = indicator;
        const placement = getPanelPlacement(
            settings.get_string('panel-position'),
            Main.sessionMode.panel,
        );
        Main.panel.addToStatusArea(this.uuid, indicator, placement.position, placement.box);
        indicator.render(service.getState());
    }

    private _connectSettings(settings: Gio.Settings): void {
        for (const key of RENDER_SETTINGS_KEYS) {
            this._settingsSignals.push(
                settings.connect(`changed::${key}`, () => this._indicator?.refreshSettings()),
            );
        }

        this._settingsSignals.push(
            settings.connect('changed::panel-position', () => {
                if (this._settings && this._service) {
                    this._createIndicator(this._settings, this._service);
                }
            }),
        );

        this._settingsSignals.push(
            settings.connect('changed::refresh-interval', () => {
                this._service?.reschedulePolling();
                this._indicator?.refreshSettings();
            }),
        );

        this._settingsSignals.push(
            settings.connect('changed::opencode-binary', () => {
                const gateway = new CliGateway(settings.get_string('opencode-binary'));
                this._service?.setGateway(gateway);
                this._indicator?.refreshSettings();
            }),
        );
    }

    private _openUrl(url: string): void {
        const target = url.startsWith(OPENCODE_CONSOLE_PREFIX) ? url : OPENCODE_CONSOLE_URL;
        try {
            Gio.AppInfo.launch_default_for_uri(target, null);
        } catch {
            // The desktop may have no handler; leave the browser to the user.
        }
    }
}
