// SPDX-License-Identifier: GPL-2.0-or-later

import { readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipSync } from 'fflate';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const sourceDir = join(root, 'dist', 'extension');
const metadata = JSON.parse(readFileSync(join(sourceDir, 'metadata.json'), 'utf8'));
const outputPath = join(root, 'dist', `${metadata.uuid}.shell-extension.zip`);

const entries = {};

function walk(directory) {
    for (const name of readdirSync(directory)) {
        const fullPath = join(directory, name);
        if (statSync(fullPath).isDirectory()) {
            walk(fullPath);
        } else {
            const archivePath = relative(sourceDir, fullPath).split('\\').join('/');
            entries[archivePath] = readFileSync(fullPath);
        }
    }
}

walk(sourceDir);
rmSync(outputPath, { force: true });
writeFileSync(outputPath, Buffer.from(zipSync(entries, { level: 9 })));
console.log(`Packed ${outputPath}`);
