// SPDX-License-Identifier: GPL-2.0-or-later

import { existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const venvDir = join(root, '.shexli-venv');
const shexliBin = join(venvDir, 'bin', 'shexli');
const venvPython = join(venvDir, 'bin', 'python');

function run(command, args, options = {}) {
    const result = spawnSync(command, args, { cwd: root, ...options });
    if (result.error) {
        console.error(`${command} failed: ${result.error.message}`);
        process.exit(1);
    }
    if (result.status !== 0) {
        process.exit(result.status ?? 1);
    }
    return result;
}

if (!existsSync(shexliBin)) {
    console.log('Setting up isolated shexli environment in .shexli-venv ...');
    run('uv', ['venv', venvDir, '--python', 'python'], { stdio: 'inherit' });
    run(
        'uv',
        [
            'pip',
            'install',
            '--python',
            venvPython,
            // tree-sitter 0.26 currently crashes shexli during parsing.
            'shexli',
            'tree-sitter<0.26',
        ],
        { stdio: 'inherit' },
    );
}

const distDir = join(root, 'dist');
const zipName = readdirSync(distDir).find((name) => name.endsWith('.shell-extension.zip'));
if (!zipName) {
    console.error('No .shell-extension.zip found in dist/. Run mise run pack first.');
    process.exit(1);
}

const result = run(shexliBin, [join(distDir, zipName), '--format', 'json'], {
    stdio: ['ignore', 'pipe', 'inherit'],
    encoding: 'utf8',
});

let report;
try {
    report = JSON.parse(result.stdout);
} catch (error) {
    console.error(`Could not parse shexli JSON output: ${error.message}`);
    process.exit(1);
}

const findings = report.findings ?? [];
const actionable = [];
const knownFalsePositives = [];

for (const finding of findings) {
    // shexli 0.2.1 hardcodes GNOME 50 as the newest plausible release and
    // therefore flags GNOME 51 as an implausible future version.
    const isGnome51FalsePositive =
        finding.rule_id === 'EGO-M-004' &&
        (finding.evidence ?? []).some(
            (evidence) =>
                typeof evidence.snippet === 'string' &&
                evidence.snippet.includes("shell-version=['51']"),
        );

    if (isGnome51FalsePositive) {
        knownFalsePositives.push(finding);
    } else {
        actionable.push(finding);
    }
}

for (const finding of [...actionable, ...knownFalsePositives]) {
    const prefix = actionable.includes(finding) ? '' : 'known false positive · ';
    console.log(`${prefix}[${finding.severity}] ${finding.rule_id}: ${finding.message}`);
    for (const evidence of finding.evidence ?? []) {
        const location = evidence.line ? `${evidence.path}:${evidence.line}` : evidence.path;
        console.log(`  ${location}`);
        if (evidence.snippet) {
            console.log(`  ${evidence.snippet}`);
        }
    }
    if (finding.source_url) {
        console.log(`  ${finding.source_url}`);
    }
}

if (actionable.length > 0) {
    console.error(`shexli found ${actionable.length} issue(s) in ${zipName}.`);
    process.exit(1);
}

const ignored = knownFalsePositives.length
    ? ` (${knownFalsePositives.length} known GNOME 51 false positive ignored)`
    : '';
console.log(`shexli passed: 0 issues in ${zipName}${ignored}.`);
