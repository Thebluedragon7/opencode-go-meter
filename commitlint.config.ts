// SPDX-License-Identifier: GPL-2.0-or-later

import type { UserConfig } from '@commitlint/types';

const config: UserConfig = {
    extends: ['@commitlint/config-conventional'],
    rules: {
        'header-max-length': [2, 'always', 100],
    },
};

export default config;
