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

// tests for the Statistics section (Lel Edition): the read it makes and what it draws
import './dom-shim.js';

import assert from 'node:assert/strict';
import test from 'node:test';

import { getAdminContext } from '../application/admin-context.js';
import { describeChange, heatLevel, heatmapMax, talkgroupName } from '../domain/statistics-view.js';

import '../../../common/frontend/presentation/ui/primitives.js';
import '../presentation/admin/rdio-admin-statistics.js';

import { findAll } from './dom-shim.js';

const ANSWER = {
  range: '24h',
  systemRef: 0,
  total: 12,
  previousTotal: 10,
  peakHour: 14,
  peakCount: 7,
  usual: Array.from({ length: 24 }, () => 0.5),
  hourly: [
    { hour: Date.UTC(2026, 11, 10, 13), count: 5 },
    { hour: Date.UTC(2026, 11, 10, 14), count: 7 },
  ],
  busiest: [
    { systemRef: 1, talkgroupRef: 100, label: 'Fire Dispatch', count: 9 },
    { systemRef: 1, talkgroupRef: 200, label: '', count: 3 },
  ],
  heatmap: Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => ({ count: 0, topSystemRef: 0, topTalkgroupRef: 0, topLabel: '', topCount: 0 }))),
};

test('the change against the period before reads as a percentage, and says so when there is nothing to compare', () => {
  assert.equal(describeChange(12, 10), '+20% vs. the period before');
  assert.equal(describeChange(5, 10), '-50% vs. the period before');
  assert.equal(describeChange(10, 10), 'same as before');
  assert.equal(describeChange(3, 0), 'nothing to compare with');
  assert.equal(describeChange(0, 0), '');
});

test('heat levels run from empty to the busiest quarter', () => {
  assert.equal(heatLevel(0, 10), 0);
  assert.equal(heatLevel(1, 10), 1);
  assert.equal(heatLevel(10, 10), 4);
  assert.equal(heatmapMax([[{ count: 2 }, { count: 9 }], [{ count: 4 }]]), 9);
});

test('a talkgroup with no label reads as its number', () => {
  assert.equal(talkgroupName('Fire Dispatch', 100), 'Fire Dispatch');
  assert.equal(talkgroupName('', 200), 'TG 200');
});

test('the section reads the range it opens on and draws the answer', async () => {
  const asked = [];

  const { useCases } = getAdminContext();
  useCases.loadStatistics = async (range, systemRef) => {
    asked.push([range, systemRef]);

    return structuredClone(ANSWER);
  };

  const el = new (customElements.get('rdio-admin-statistics'))();
  el.connectedCallback();

  await new Promise((resolve) => setTimeout(resolve, 0));

  assert.deepEqual(asked[0], ['24h', 0]);

  const total = findAll(el, (node) => node.classList?.contains('rdio-statistics-total'))[0];

  assert.equal(total?.textContent, '12');

  const rows = findAll(el, (node) => node.tag === 'td').map((node) => node.textContent);

  assert.ok(rows.includes('Fire Dispatch'), 'the busiest talkgroup is not named');
  assert.ok(rows.includes('TG 200'), 'a talkgroup with no label does not read as its number');
});
