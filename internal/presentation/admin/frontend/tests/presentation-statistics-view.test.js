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
import {
  axisTicks,
  barsByHourOfDay,
  dayExtremes,
  describeChange,
  heatColor,
  hourLabel,
  talkgroupName,
} from '../../../common/frontend/domain/statistics-view.js';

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
  nowHour: 15,
  todayRow: 4,
  usual: Array.from({ length: 24 }, () => 0.5),
  hourly: [
    { hour: Date.UTC(2026, 11, 10, 13), count: 5 },
    { hour: Date.UTC(2026, 11, 10, 14), count: 7 },
  ],
  busiest: [
    { systemRef: 1, talkgroupRef: 100, systemLabel: 'Marcs', label: 'FD', name: 'Fire Dispatch', count: 9 },
    { systemRef: 1, talkgroupRef: 200, systemLabel: 'Marcs', label: '', name: '', count: 3 },
  ],
  heatDates: ['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-04', '2026-12-05'],
  heatmap: Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => 0)),
  heatTop: Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => [])),
};

test('the change against the period before reads as a percentage, and is blank with nothing to compare', () => {
  assert.equal(describeChange(12, 10), '+20% vs previous');
  assert.equal(describeChange(5, 10), '-50% vs previous');
  assert.equal(describeChange(3, 0), '');
});

test('hours read in either clock', () => {
  assert.equal(hourLabel(15, '24'), '15:00');
  assert.equal(hourLabel(15, '12'), '3 PM');
  assert.equal(hourLabel(0, '12'), '12 AM');
});

test('the heat scale is grey for none and runs pale to dark red', () => {
  assert.match(heatColor(0, 10), /rgba\(128/);
  assert.match(heatColor(1, 1000), /^rgb\(255, 2/);
  assert.equal(heatColor(10, 10), 'rgb(139, 0, 0)');
});

test('the y axis counts in tens', () => {
  assert.deepEqual(axisTicks(30), [0, 10, 20, 30]);
});

test('bars add a range of days up by hour of the day', () => {
  const bars = barsByHourOfDay([
    { hour: new Date(2026, 11, 9, 5).getTime(), count: 2 },
    { hour: new Date(2026, 11, 10, 5).getTime(), count: 3 },
  ]);

  assert.equal(bars[5], 5);
  assert.equal(bars[6], 0);
});

test('the busiest and quietest full days leave today out', () => {
  const heat = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => 0));
  heat[1][11] = 40;
  heat[2][3] = 5;
  heat[4][9] = 999;

  const got = dayExtremes(heat, ANSWER.heatDates, 4);

  assert.equal(got.busiest.total, 40);
  assert.equal(got.busiest.peak, 11);
  assert.equal(got.quietest.total, 0);
});

test('a talkgroup reads as its name, then its label, then its number', () => {
  assert.equal(talkgroupName({ name: 'Fire Dispatch', label: 'FD', talkgroupRef: 1 }), 'Fire Dispatch');
  assert.equal(talkgroupName({ name: '', label: 'FD', talkgroupRef: 1 }), 'FD');
  assert.equal(talkgroupName({ name: '', label: '', talkgroupRef: 200 }), 'TG 200');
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
  el.children[0].connectedCallback?.();

  await new Promise((resolve) => setTimeout(resolve, 0));

  assert.deepEqual(asked[0], ['24h', 0]);

  const total = findAll(el, (node) => node.classList?.contains('rdio-statistics-total'))[0];

  assert.equal(total?.textContent, '12');

  const rows = findAll(el, (node) => node.classList?.contains('name')).map((node) => node.textContent);

  assert.ok(rows.some((row) => row.startsWith('Fire Dispatch')), 'the busiest talkgroup is not named');
  assert.ok(rows.some((row) => row.startsWith('TG 200')), 'a talkgroup with no name does not read as its number');

  const cells = findAll(el, (node) => node.classList?.contains('cell'));

  assert.equal(cells.length, 7 * 24);
});
