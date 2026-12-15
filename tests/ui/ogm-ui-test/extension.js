// SPDX-License-Identifier: GPL-2.0-or-later

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Shell from 'gi://Shell';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';

const MAIN_UUID = 'opencode-go-meter@thebluedragon7.github.io';

function withLimits(percent, limited) {
    const now = Date.now();
    return {
        fetchedAt: now,
        workspace: {
            id: 'wrk_demo',
            name: 'Demo Workspace',
            usageUrl: 'https://opencode.ai/console/wrk_demo/activity/overview',
        },
        rolling: {
            key: 'rolling',
            percent,
            limited,
            resetsAt: new Date(now + 4 * 60 * 60 * 1000),
        },
        weekly: {
            key: 'weekly',
            percent: 4,
            limited: false,
            resetsAt: new Date(now + 6 * 24 * 60 * 60 * 1000),
        },
        monthly: {
            key: 'monthly',
            percent: limited ? 100 : 73,
            limited,
            resetsAt: new Date(now + 2 * 24 * 60 * 60 * 1000),
        },
    };
}

function limitedState(indicator) {
    const current = indicator._state;
    return {
        ...current,
        limits: withLimits(100, true),
        limitsError: null,
        lastLimitsAt: Date.now(),
    };
}

function offlineState() {
    return {
        limits: null,
        limitsError: { code: 'offline', message: 'offline' },
        lastLimitsAt: null,
        isRefreshingLimits: false,
        stats: null,
        statsWindow: null,
        statsError: null,
        statsLoading: false,
        lastStatsAt: null,
    };
}

export default class OpenCodeGoMeterUiTest extends Extension {
    enable() {
        this._results = {};
        Main.messageTray.bannerBlocked = true;
        Main.messageTray._hideNotification(false);
        Main.overview.hide();
        this._indicator = this._findIndicator();

        if (!this._indicator) {
            this._fail(new Error('OpenCode Go Meter indicator was not found in the panel'));
            return;
        }

        this._waitForLimits(0);
    }

    disable() {
        if (this._collectId) {
            GLib.source_remove(this._collectId);
            this._collectId = 0;
        }
    }

    _findIndicator() {
        const byUuid = Main.panel.statusArea[MAIN_UUID];
        if (byUuid) {
            return byUuid;
        }

        return (
            Object.values(Main.panel.statusArea).find(
                (actor) =>
                    typeof actor?.accessible_name === 'string' &&
                    actor.accessible_name.startsWith('OpenCode Go'),
            ) ?? null
        );
    }

    _waitForLimits(attempt) {
        if (this._indicator._state?.limits || attempt >= 30) {
            this._indicator.menu.open();
            this._schedule(2200, () => this._stepHealthy());
            return;
        }

        this._schedule(200, () => this._waitForLimits(attempt + 1));
    }

    _schedule(delayMs, callback) {
        if (this._collectId) {
            GLib.source_remove(this._collectId);
        }

        this._collectId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, delayMs, () => {
            this._collectId = 0;
            try {
                callback();
            } catch (error) {
                this._fail(error);
            }
            return GLib.SOURCE_REMOVE;
        });
    }

    _stepHealthy() {
        this._results.healthy = this._snapshot();
        this._withCapture('healthy', () => {
            this._captureDetail('reset', 'panel-detail-reset', () => {
                this._captureDetail('deepseek', 'panel-detail-deepseek', () => {
                    this._indicator.render(limitedState(this._indicator));
                    this._schedule(700, () => this._stepLimited());
                });
            });
        });
    }

    _captureDetail(detail, name, next) {
        const settings = this._indicator._settings;
        settings.set_string('panel-detail', detail);
        this._schedule(300, () => {
            this._withCapture(name, () => {
                settings.set_string('panel-detail', 'none');
                this._schedule(250, next);
            });
        });
    }

    _stepLimited() {
        this._results.limited = this._snapshot();
        this._withCapture('limited', () => {
            this._indicator.render(offlineState());
            this._schedule(700, () => this._stepOffline());
        });
    }

    _stepOffline() {
        this._results.offline = this._snapshot();
        this._withCapture('offline', () => {
            this._setPositionAndSnapshot('right', 'positionRight', () => {
                this._setPositionAndSnapshot('center', 'positionCenter', () => {
                    this._setPositionAndSnapshot('left', 'positionLeft', () => {
                        this._setDetailAndSnapshot('reset', 'detailReset', () => {
                            this._setDetailAndSnapshot('deepseek', 'detailDeepseek', () => {
                                this._setDetailAndSnapshot('none', 'detailNone', () => {
                                    this._setTimeFormatAndSnapshot(() => {
                                        this._write({ ok: true, ...this._results });
                                    });
                                });
                            });
                        });
                    });
                });
            });
        });
    }

    _setPositionAndSnapshot(position, resultKey, next) {
        this._indicator._settings.set_string('panel-position', position);
        this._schedule(400, () => {
            const indicator = this._findIndicator();
            if (!indicator) {
                throw new Error(`Indicator was not re-added for panel position ${position}`);
            }
            this._indicator = indicator;
            this._results[resultKey] = {
                panelBox: this._panelBoxFor(indicator),
                panelLabel: indicator._label.text,
            };
            next();
        });
    }

    _setDetailAndSnapshot(detail, resultKey, next) {
        this._indicator._settings.set_string('panel-detail', detail);
        this._schedule(250, () => {
            const indicator = this._findIndicator();
            if (!indicator) {
                throw new Error(`Indicator was not found for panel detail ${detail}`);
            }
            this._indicator = indicator;
            this._results[resultKey] = {
                panelLabel: indicator._label.text,
                detail: indicator._detailLabel.text,
                detailVisible: indicator._detailLabel.visible,
            };
            next();
        });
    }

    _setTimeFormatAndSnapshot(next) {
        const settings = this._indicator._settings;
        settings.set_string('time-format', '12h');
        this._schedule(300, () => {
            this._results.time12h = this._indicator._content._peakStatus.text;
            settings.set_string('time-format', '24h');
            next();
        });
    }

    _panelBoxFor(indicator) {
        const container = indicator.container;
        if (Main.panel._leftBox.contains(container)) {
            return 'left';
        }
        if (Main.panel._centerBox.contains(container)) {
            return 'center';
        }
        if (Main.panel._rightBox.contains(container)) {
            return 'right';
        }
        return 'missing';
    }

    _withCapture(name, next) {
        this._capture(name).then(next, (error) => {
            print(`Screenshot failed: ${error.message}`);
            next();
        });
    }

    _capture(name) {
        const directory = GLib.getenv('OGM_UI_SCREENSHOT_DIR') ?? '/tmp/opencode/ogm-ui-shots';
        GLib.mkdir_with_parents(directory, 0o755);
        const path = `${directory}/${name}.png`;
        const file = Gio.File.new_for_path(path);
        const stream = file.replace(null, false, Gio.FileCreateFlags.REPLACE_DESTINATION, null);
        const screenshot = new Shell.Screenshot();

        return new Promise((resolve, reject) => {
            screenshot.screenshot(false, stream, (source, result) => {
                try {
                    source.screenshot_finish(result);
                    stream.close(null);
                    resolve(path);
                } catch (error) {
                    reject(error);
                }
            });
        });
    }

    _snapshot() {
        const indicator = this._indicator;
        const content = indicator._content;
        return {
            panelLabel: indicator._label.text,
            panelBox: this._panelBoxFor(indicator),
            menuOpen: indicator.menu.isOpen,
            menuWidth: indicator.menu.actor.get_width(),
            menuHeight: indicator.menu.actor.get_height(),
            contentWidth: content.widget.get_width(),
            contentHeight: content.widget.get_height(),
            gaugeSize: [content._gauge.get_width(), content._gauge.get_height()],
            gaugeAccessible: content._gauge.accessible_name,
            stripSize: [content._peakStrip.get_width(), content._peakStrip.get_height()],
            dataVisible: content._dataBox.visible,
            tokensVisible: content._tokensBox.visible,
            emptyVisible: content._emptyBox.visible,
            emptyTitle: content._emptyTitle.text,
            emptyBody: content._emptyBody.text,
            heroRemaining: content._heroRemaining.text,
            heroReset: content._heroReset.text,
            detail: indicator._detailLabel.text,
            detailVisible: indicator._detailLabel.visible,
            chip: content._chipLabel.text,
            chipPadding: content._chipLabel.get_theme_node().get_padding(St.Side.LEFT),
            peakStatus: content._peakStatus.text,
            tokenBarSize: [content._tokenBar.get_width(), content._tokenBar.get_height()],
            tokenBarVisible: content._tokenBar.visible,
            tokenTotal: content._tokensTotal.text,
            tokenTotalVisible: content._tokensTotal.visible,
            tokenLegend: [
                content._tokenInput.text,
                content._tokenOutput.text,
                content._tokenReasoning.text,
            ],
            tokenAccessible: content._tokenBar.accessible_name,
            tokenFoot: content._tokensFoot.text,
            status: content._statusLabel.text,
            accessibleName: indicator.accessible_name,
        };
    }

    _fail(error) {
        this._write({
            ok: false,
            error: error.message,
            stack: error.stack,
        });
    }

    _write(payload) {
        const outputPath = GLib.getenv('OGM_UI_TEST_OUTPUT') ?? '/tmp/opencode/ogm-ui-test.json';
        GLib.file_set_contents(outputPath, JSON.stringify(payload, null, 2));
        print(`OGM UI TEST ${JSON.stringify(payload)}`);
    }
}
