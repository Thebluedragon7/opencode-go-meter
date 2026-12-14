// SPDX-License-Identifier: GPL-2.0-or-later

export default {
    extends: ['@commitlint/config-conventional'],
    rules: {
        'header-max-length': [2, 'always', 100],
    },
};
