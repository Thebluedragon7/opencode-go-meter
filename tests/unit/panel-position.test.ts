// SPDX-License-Identifier: GPL-2.0-or-later

import assert from 'node:assert/strict';
import test from 'node:test';

import { getPanelPlacement, parsePanelPosition } from '../../src/lib/panel-position.ts';

const panel = {
    left: ['activities'],
    center: ['dateMenu'],
    right: ['screenRecording', 'screenSharing', 'dwellClick', 'a11y', 'keyboard', 'quickSettings'],
};

test('parses panel positions and defaults unknown values to left', () => {
    assert.equal(parsePanelPosition('left'), 'left');
    assert.equal(parsePanelPosition('center'), 'center');
    assert.equal(parsePanelPosition('right'), 'right');
    assert.equal(parsePanelPosition('top-right'), 'left');
    assert.equal(parsePanelPosition(''), 'left');
});

test('places the meter in the chosen top panel box', () => {
    assert.deepEqual(getPanelPlacement('left', panel), { box: 'left', position: 1 });
    assert.deepEqual(getPanelPlacement('center', panel), { box: 'center', position: 1 });
    assert.deepEqual(getPanelPlacement('right', panel), { box: 'right', position: 0 });
    assert.deepEqual(getPanelPlacement('unknown', panel), { box: 'left', position: 1 });
});
