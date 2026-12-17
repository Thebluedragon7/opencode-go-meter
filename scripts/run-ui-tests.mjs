// SPDX-License-Identifier: GPL-2.0-or-later

import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const builtDir = join(root, 'dist', 'extension');
const testSourceDir = join(root, 'tests', 'ui', 'ogm-ui-test');
const workDir = '/tmp/opencode/ogm-ui-data';
const fakeBinDir = '/tmp/opencode/ogm-ui-bin';
const outputPath = '/tmp/opencode/ogm-ui-result.json';
const screenshotDir = '/tmp/opencode/ogm-ui-shots';
const logPath = '/tmp/opencode/ogm-ui-shell.log';
const mainUuid = 'opencode-go-meter@thebluedragon7.github.io';
const testUuid = 'ogm-ui-test@thebluedragon7.github.io';
const extensionsDir = join(workDir, 'gnome-shell', 'extensions');

assert.ok(existsSync(join(builtDir, 'extension.js')), 'Run pnpm build before the UI test');

rmSync(workDir, { recursive: true, force: true });
rmSync(fakeBinDir, { recursive: true, force: true });
rmSync(outputPath, { force: true });
rmSync(screenshotDir, { recursive: true, force: true });
mkdirSync(extensionsDir, { recursive: true });
mkdirSync(join(workDir, 'config'), { recursive: true });
mkdirSync(fakeBinDir, { recursive: true });
mkdirSync(screenshotDir, { recursive: true });

cpSync(builtDir, join(extensionsDir, mainUuid), { recursive: true });
const schemaCompile = spawnSync(
    'glib-compile-schemas',
    ['--strict', join(extensionsDir, mainUuid, 'schemas')],
    { encoding: 'utf8' },
);
assert.equal(
    schemaCompile.status,
    0,
    schemaCompile.stderr || 'Failed to compile the settings schema for the UI test',
);
cpSync(testSourceDir, join(extensionsDir, testUuid), { recursive: true });
symlinkSync(join(root, 'scripts', 'fake-opencode.mjs'), join(fakeBinDir, 'opencode'));

const shellScript = `
set -u
export XDG_DATA_HOME=${JSON.stringify(workDir)}
export XDG_CONFIG_HOME=${JSON.stringify(join(workDir, 'config'))}
export PATH=${JSON.stringify(fakeBinDir)}:"$PATH"
export OPENCODE_GO_METER_FAKE_STATE=healthy
export OGM_UI_TEST_OUTPUT=${JSON.stringify(outputPath)}
export OGM_UI_SCREENSHOT_DIR=${JSON.stringify(screenshotDir)}
gsettings set org.gnome.shell enabled-extensions ${JSON.stringify(`['${mainUuid}']`)}
gnome-shell --headless --devkit --wayland --no-x11 --virtual-monitor 1280x800 >${JSON.stringify(logPath)} 2>&1 &
pid=$!
cleanup() {
    gnome-extensions disable ${testUuid} >/dev/null 2>&1 || true
    kill "$pid" 2>/dev/null || true
    wait "$pid" 2>/dev/null || true
}
trap cleanup EXIT
for i in $(seq 1 80); do
    grep -q 'GNOME Shell started at' ${JSON.stringify(logPath)} 2>/dev/null && break
    sleep 0.25
done
for i in $(seq 1 80); do
    gnome-extensions info ${mainUuid} 2>/dev/null | grep -q 'State: ACTIVE' && break
    sleep 0.25
done
gnome-extensions enable ${testUuid} >/dev/null 2>&1 || true
for i in $(seq 1 80); do
    [ -s ${JSON.stringify(outputPath)} ] && exit 0
    sleep 0.25
done
exit 1
`;

const result = spawnSync('dbus-run-session', ['--', 'bash', '-c', shellScript], {
    encoding: 'utf8',
    timeout: 35_000,
    // Set the environment before dbus-run-session starts so activated services
    // such as dconf also use the isolated config directory.
    env: {
        ...process.env,
        XDG_DATA_HOME: workDir,
        XDG_CONFIG_HOME: join(workDir, 'config'),
    },
});

if (result.status !== 0 || !existsSync(outputPath)) {
    const log = existsSync(logPath) ? readFileSync(logPath, 'utf8') : '';
    console.error('UI test did not produce a result.');
    console.error(result.stderr || result.error?.message || '');
    console.error(log.split('\n').slice(-60).join('\n'));
    process.exit(1);
}

const payload = JSON.parse(readFileSync(outputPath, 'utf8'));
if (!payload.ok) {
    console.error(payload.error);
    console.error(payload.stack);
    process.exit(1);
}

const healthy = payload.healthy;
assert.equal(healthy.panelLabel, 'Go 73%');
assert.equal(healthy.panelBox, 'left');
assert.equal(healthy.menuOpen, true);
assert.ok(healthy.contentWidth >= 350, `content width ${healthy.contentWidth}`);
assert.ok(healthy.contentHeight > 300, `content height ${healthy.contentHeight}`);
assert.ok(healthy.menuWidth >= 350, `menu width ${healthy.menuWidth}`);
assert.ok(
    healthy.menuHeight > 300 && healthy.menuHeight < 740,
    `menu height ${healthy.menuHeight}`,
);
assert.deepEqual(healthy.gaugeSize, [356, 8]);
assert.match(healthy.gaugeAccessible, /Warning threshold 75%, critical 90%/);
assert.ok(healthy.stripSize[0] > 200 && healthy.stripSize[1] > 0, `strip ${healthy.stripSize}`);
assert.equal(healthy.heroRemaining, '27% left');
assert.match(healthy.heroReset, /^73% used · resets in /);
assert.equal(healthy.detailVisible, false);
assert.deepEqual(healthy.tokenBarSize, [356, 8]);
assert.equal(healthy.tokenBarVisible, true);
assert.equal(healthy.tokenTotalVisible, true);
assert.equal(healthy.tokenTotal, '89.38M total');
assert.deepEqual(healthy.tokenLegend, ['73.44M input', '6.45M output', '9.49M reasoning']);
assert.equal(
    healthy.tokenAccessible,
    'Token breakdown: 73.44M input, 6.45M output, 9.49M reasoning. 99% cached input.',
);
assert.equal(healthy.tokenFoot, '99% cached input');
assert.ok(healthy.chipPadding >= 6, `chip padding ${healthy.chipPadding}`);
assert.ok(['Peak', 'Off-peak', 'Holiday'].includes(healthy.chip));
assert.ok(healthy.peakStatus.length > 0);
assert.ok(healthy.accessibleName.includes('Monthly allowance'));

const limited = payload.limited;
assert.equal(limited.panelLabel, 'Go limit');
assert.equal(limited.heroRemaining, '0% left');
assert.match(limited.heroReset, /^100% used · resets in /);
assert.ok(limited.menuHeight < 740, `limited menu height ${limited.menuHeight}`);
assert.deepEqual(limited.gaugeSize, [356, 8]);

const offline = payload.offline;
assert.equal(offline.panelLabel, 'Go —');
assert.equal(offline.dataVisible, false);
assert.equal(offline.tokensVisible, false);
assert.equal(offline.emptyVisible, true);
assert.equal(offline.emptyTitle, 'OpenCode is not running');
assert.ok(offline.emptyBody.length > 0);
assert.ok(offline.peakStatus.length > 0);
assert.ok(offline.menuHeight < 620, `offline menu height ${offline.menuHeight}`);

const positionCases = [
    ['positionRight', 'right'],
    ['positionCenter', 'center'],
    ['positionLeft', 'left'],
];
for (const [key, expectedBox] of positionCases) {
    const snapshot = payload[key];
    assert.ok(snapshot, `Missing ${key} snapshot`);
    assert.equal(snapshot.panelBox, expectedBox);
    assert.equal(snapshot.panelLabel, 'Go 73%');
}

assert.equal(payload.detailReset.detailVisible, true);
assert.match(payload.detailReset.detail, /^· (?:\d+d(?: \d+h)?|\d+h(?: \d+m)?|\d+m)$/);
assert.equal(payload.detailReset.panelLabel, 'Go 73%');
assert.equal(payload.detailDeepseek.detailVisible, true);
assert.match(payload.detailDeepseek.detail, /^· (peak|off-peak|holiday)/);
assert.equal(payload.detailNone.detailVisible, false);

assert.ok(typeof payload.time12h === 'string' && payload.time12h.length > 0);
if (/\d{1,2}:\d{2}/.test(payload.time12h)) {
    assert.match(payload.time12h, /(AM|PM)/);
}

console.log('UI test passed:');
for (const [scenario, data] of Object.entries({ healthy, limited, offline })) {
    const shot = join(screenshotDir, `${scenario}.png`);
    const shotInfo = existsSync(shot) ? ` shot=${shot}` : '';
    console.log(
        `  ${scenario}: panel=${JSON.stringify(data.panelLabel)} box=${data.panelBox} ` +
            `menu=${data.menuWidth}x${data.menuHeight} gauge=${JSON.stringify(data.gaugeSize)}` +
            shotInfo,
    );
}
console.log(
    `  panel positions: default=${healthy.panelBox} right=${payload.positionRight.panelBox} ` +
        `center=${payload.positionCenter.panelBox} left=${payload.positionLeft.panelBox}`,
);
console.log(
    `  tokens: ${healthy.tokenTotal} · ${healthy.tokenLegend.join(' · ')} · ${healthy.tokenFoot}`,
);
console.log(
    `  panel detail: reset=${JSON.stringify(payload.detailReset.detail)} ` +
        `deepseek=${JSON.stringify(payload.detailDeepseek.detail)}`,
);
