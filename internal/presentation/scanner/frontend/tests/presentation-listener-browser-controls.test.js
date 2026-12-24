/*
 * *****************************************************************************
 * Copyright (C) 2019-2026 Chrystian Huot <chrystian.huot@saubeo.solutions>
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <http://www.gnu.org/licenses/>
 * ****************************************************************************
 */

// the browser controls: the volume reaches the audio engine and is kept, the mute button
// restores the last volume, the theme is kept and applied, and the tab title follows the call.

import './dom-shim.js';

import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';

import { getAppContext } from '../application/context.js';

import '../presentation/listener/rdio-browser-controls.js';

let el;
let volumes;
let realSetVolume;

beforeEach(() => {
  const { audio, storage } = getAppContext();

  storage.local.removeItem?.('rdio-scanner-volume');
  storage.local.removeItem?.('rdio-scanner-theme');

  volumes = [];
  realSetVolume = audio.setVolume;
  audio.setVolume = (value) => volumes.push(value);

  document.title = 'Rdio Scanner';

  el = document.createElement('rdio-browser-controls');
  el.connectedCallback();
});

afterEach(() => {
  el.disconnectedCallback();
  getAppContext().audio.setVolume = realSetVolume;
});

describe('rdio-browser-controls', () => {
  it('starts at full volume and hands that to the audio engine', () => {
    assert.deepEqual(volumes, [1]);
    assert.equal(el.querySelector('.level').value, '100');
  });

  it('moves the volume with the slider and keeps it', () => {
    const level = el.querySelector('.level');

    level.value = '35';
    level.dispatchEvent(new Event('input'));

    assert.equal(volumes.at(-1), 0.35);
    assert.equal(getAppContext().storage.local.getItem('rdio-scanner-volume'), '35');
  });

  it('mutes, then brings back the volume it had', () => {
    const level = el.querySelector('.level');

    level.value = '60';
    level.dispatchEvent(new Event('input'));

    el.querySelector('.mute').click();
    assert.equal(volumes.at(-1), 0);
    assert.equal(el.querySelector('.mute').getAttribute('aria-label'), 'Unmute');

    el.querySelector('.mute').click();
    assert.equal(volumes.at(-1), 0.6);
    assert.equal(el.querySelector('.mute').getAttribute('aria-label'), 'Mute');
  });

  it('keeps the chosen theme and falls back to the default for an unknown one', () => {
    const select = el.querySelector('select');

    select.value = 'amber';
    select.dispatchEvent(new Event('change'));

    assert.equal(getAppContext().storage.local.getItem('rdio-scanner-theme'), 'amber');

    select.value = 'nonsense';
    select.dispatchEvent(new Event('change'));

    assert.equal(getAppContext().storage.local.getItem('rdio-scanner-theme'), 'default');
  });

  it('titles the tab with the playing talkgroup and restores the title when the call ends', () => {
    const { store } = getAppContext();

    store.setState({ call: { talkgroup: 1514, talkgroupData: { name: 'Dispatch 1' } }, pause: false });
    assert.equal(document.title, '[TG 1514 - Dispatch 1] Rdio Scanner');

    store.setState({ call: undefined });
    assert.equal(document.title, 'Rdio Scanner');
  });
});
