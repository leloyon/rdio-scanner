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

// tests for domain/browser-prefs: themes, volume and the tab title
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { THEMES, normalizeTheme, normalizeVolume, tabTitle } from '../domain/browser-prefs.js';

describe('domain/browser-prefs', () => {
  it('knows each theme once, the default first, and gives every other theme its three colours', () => {
    assert.equal(THEMES[0].id, 'default');
    assert.equal(new Set(THEMES.map((theme) => theme.id)).size, THEMES.length);

    for (const theme of THEMES.slice(1)) {
      for (const colour of [theme.bg, theme.ink, theme.idle]) assert.match(colour, /^#[0-9a-f]{6}$/);
    }
  });

  it('falls back to the default theme for one it does not know', () => {
    assert.equal(normalizeTheme('amber'), 'amber');
    assert.equal(normalizeTheme('no-such-theme'), 'default');
    assert.equal(normalizeTheme(null), 'default');
  });

  it('keeps a volume a whole percent from 0 to 100 and sends anything else to full volume', () => {
    assert.equal(normalizeVolume('42'), 42);
    assert.equal(normalizeVolume(0), 0);
    assert.equal(normalizeVolume(150), 100);
    assert.equal(normalizeVolume(-5), 0);
    assert.equal(normalizeVolume('loud'), 100);
    assert.equal(normalizeVolume(null), 100);
    assert.equal(normalizeVolume(''), 100);
  });

  it('titles the tab with the playing talkgroup, and with the page title otherwise', () => {
    const call = { talkgroup: 1514, talkgroupData: { name: 'Dispatch 1', label: 'Ground' } };

    assert.equal(tabTitle(call, false, 'Rdio Scanner'), '[TG 1514 - Dispatch 1] Rdio Scanner');
    assert.equal(tabTitle({ talkgroup: 9, talkgroupData: { label: 'Nine' } }, false, 'Rdio Scanner'), '[TG 9 - Nine] Rdio Scanner');
    assert.equal(tabTitle({ talkgroup: 9 }, false, 'Rdio Scanner'), '[TG 9 - 9] Rdio Scanner');
    assert.equal(tabTitle(call, true, 'Rdio Scanner'), 'Rdio Scanner');
    assert.equal(tabTitle(undefined, false, 'Rdio Scanner'), 'Rdio Scanner');
  });
});
