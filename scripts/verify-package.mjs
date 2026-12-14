// SPDX-License-Identifier: GPL-2.0-or-later

import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const distDir = join(root, 'dist');
const zipName = readdirSync(distDir).find((name) => name.endsWith('.shell-extension.zip'));
assert.ok(zipName, 'No .shell-extension.zip found in dist/');

const zipPath = join(distDir, zipName);
const list = spawnSync('unzip', ['-Z1', zipPath], { encoding: 'utf8' });
assert.equal(list.status, 0, list.stderr || 'unzip failed to list the package');
const entries = list.stdout
    .split('\n')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);

const required = [
    'metadata.json',
    'extension.js',
    'prefs.js',
    'stylesheet.css',
    'LICENSE',
    'lib/cli-gateway.js',
    'lib/usage-model.js',
    'ui/panel-indicator.js',
    'schemas/org.gnome.shell.extensions.opencode-go-meter.gschema.xml',
];

for (const entry of required) {
    assert.ok(entries.includes(entry), `Missing required package entry: ${entry}`);
}

const forbiddenPrefixes = [
    'node_modules/',
    'tests/',
    'scripts/',
    'src/',
    'schemas/org.gnome.shell.extensions.opencode-go-meter.gschema.xml.orig',
];
const forbiddenNames = new Set([
    'package.json',
    'pnpm-lock.yaml',
    'tsconfig.json',
    'tsconfig.runtime.json',
    'tsconfig.test.json',
    'tsconfig.build.json',
    'schemas/gschemas.compiled',
]);

for (const entry of entries) {
    assert.ok(
        !forbiddenPrefixes.some((prefix) => entry.startsWith(prefix)),
        `Forbidden package entry: ${entry}`,
    );
    assert.ok(!forbiddenNames.has(entry), `Forbidden package entry: ${entry}`);
    assert.ok(
        !entry.endsWith('.ts') && !entry.endsWith('.map'),
        `Source or map in package: ${entry}`,
    );
}

const metadata = JSON.parse(readFileSync(join(root, 'dist', 'extension', 'metadata.json'), 'utf8'));
assert.equal(metadata.uuid, 'opencode-go-meter@thebluedragon7.github.io');
assert.deepEqual(metadata['shell-version'], ['51']);
assert.equal(metadata['settings-schema'], 'org.gnome.shell.extensions.opencode-go-meter');
assert.equal(metadata.version, undefined, 'metadata.json must not use the deprecated version key');

const packageJson = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const constants = readFileSync(join(root, 'dist', 'extension', 'lib', 'constants.js'), 'utf8');
assert.match(constants, new RegExp(`EXTENSION_VERSION = '${packageJson.version}'`));
assert.equal(metadata['version-name'], packageJson.version);

const runtimeJs = entries.filter((entry) => entry.endsWith('.js') && entry !== 'prefs.js');
for (const entry of runtimeJs) {
    const text = readFileSync(join(root, 'dist', 'extension', entry), 'utf8');
    assert.ok(!/gi:\/\/(?:Gtk|Gdk|Adw)/.test(text), `GTK import in runtime file ${entry}`);
    assert.ok(!/from 'node:/.test(text), `Node import in runtime file ${entry}`);
    assert.ok(!/console\.log/.test(text), `console.log in runtime file ${entry}`);
    assert.ok(!/\beval\s*\(/.test(text), `eval in runtime file ${entry}`);
}

const prefs = readFileSync(join(root, 'dist', 'extension', 'prefs.js'), 'utf8');
assert.ok(!/gi:\/\/(?:St|Clutter|Shell|Meta)/.test(prefs), 'Shell-only import in prefs.js');
assert.ok(!/from 'node:/.test(prefs), 'Node import in prefs.js');
assert.ok(!/console\.log/.test(prefs), 'console.log in prefs.js');
assert.ok(
    prefs.includes(
        "import { ExtensionPreferences } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';",
    ),
    'prefs.js must import ExtensionPreferences from resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js',
);
assert.ok(
    !prefs.includes('resource:///org/gnome/shell/extensions/prefs.js'),
    'prefs.js uses the legacy lowercase prefs resource path that does not exist in GNOME 45+',
);

console.log(`Verified ${zipName}: ${entries.length} entries, runtime and package checks passed.`);
