// SPDX-License-Identifier: GPL-2.0-or-later

import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const fakeBinary = join(root, 'scripts', 'fake-opencode.mjs');
const testFile = join(root, 'tests', 'gjs', 'gateway-smoke.js');

const result = spawnSync('gjs', ['-m', testFile], {
    cwd: root,
    env: {
        ...process.env,
        OPENCODE_GO_METER_FAKE_BINARY: fakeBinary,
        OPENCODE_GO_METER_FAKE_STATE: 'healthy',
    },
    stdio: 'inherit',
});

if (result.error) {
    console.error(result.error.message);
    process.exit(1);
}

process.exit(result.status ?? 1);
