// SPDX-License-Identifier: GPL-2.0-or-later

// @girs/gnome-shell 51.0.1 declares this module with the legacy capitalised
// path. GNOME 51 loads prefs.js from the lowercase resource path.
declare module 'resource:///org/gnome/shell/extensions/prefs.js' {
    export * from '@girs/gnome-shell/extensions/prefs';
}
