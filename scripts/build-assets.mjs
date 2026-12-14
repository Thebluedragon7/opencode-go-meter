// SPDX-License-Identifier: GPL-2.0-or-later

import { copyFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const staticDir = join(root, 'static');
const schemaDir = join(root, 'schemas');
const outDir = join(root, 'dist', 'extension');

rmSync(outDir, { recursive: true, force: true });
mkdirSync(join(outDir, 'schemas'), { recursive: true });

for (const file of ['metadata.json', 'stylesheet.css']) {
    copyFileSync(join(staticDir, file), join(outDir, file));
}

copyFileSync(join(root, 'LICENSE'), join(outDir, 'LICENSE'));

for (const file of readdirSync(schemaDir)) {
    if (file.endsWith('.gschema.xml')) {
        copyFileSync(join(schemaDir, file), join(outDir, 'schemas', file));
    }
}

// Validate schema XML at build time. GNOME Shell 45+ compiles schemas from
// source on install, so the compiled cache must not be shipped in the package.
const compile = spawnSync('glib-compile-schemas', ['--strict', '--dry-run', schemaDir], {
    encoding: 'utf8',
});
if (compile.error) {
    console.error(`glib-compile-schemas failed: ${compile.error.message}`);
    process.exit(1);
}
if (compile.status !== 0) {
    console.error(compile.stderr || 'glib-compile-schemas failed');
    process.exit(compile.status ?? 1);
}

console.log(`Staged runtime assets in ${outDir}`);
