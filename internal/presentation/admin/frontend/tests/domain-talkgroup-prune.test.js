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

// tests for domain/talkgroup-prune: which talkgroups the prune tool offers to remove
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { isPhantom, isUnnamed, planPrune, plannedCount } from '../domain/talkgroup-prune.js';

const systems = [
  {
    id: 1,
    label: 'Metro',
    talkgroups: [
      { id: 1, talkgroupRef: 1514000, label: 'Ground', name: 'Dispatch 1' },
      { id: 2, talkgroupRef: 2000, label: '2000', name: '' },
      { id: 3, talkgroupRef: 2001, label: '2001', name: '2001' },
      { id: 4, talkgroupRef: 7, label: '7', name: '' },
      { id: 5, talkgroupRef: 70000, label: '70000', name: '70000' },
      { id: 6, talkgroupRef: 2002, label: '2002', name: 'Named but not labelled' },
    ],
  },
  { id: 2, label: 'Harbour', talkgroups: [{ id: 9, talkgroupRef: 5, label: 'Marine', name: '' }] },
];

describe('domain/talkgroup-prune', () => {
  it('calls a talkgroup unnamed only when its label is its number and its name is empty or the number', () => {
    assert.equal(isUnnamed(systems[0].talkgroups[0]), false);
    assert.equal(isUnnamed(systems[0].talkgroups[1]), true);
    assert.equal(isUnnamed(systems[0].talkgroups[2]), true);
    assert.equal(isUnnamed(systems[0].talkgroups[5]), false);
  });

  it('calls a talkgroup a phantom when it is unnamed and outside 100..65535', () => {
    assert.equal(isPhantom(systems[0].talkgroups[1]), false);
    assert.equal(isPhantom(systems[0].talkgroups[3]), true);
    assert.equal(isPhantom(systems[0].talkgroups[4]), true);
    assert.equal(isPhantom(systems[1].talkgroups[0]), false);
  });

  it('plans the removal per system and keeps everything else in order', () => {
    const plan = planPrune(systems, 'phantom');

    assert.equal(plan.length, 1);
    assert.equal(plan[0].systemId, 1);
    assert.deepEqual(plan[0].removed.map((t) => t.id), [4, 5]);
    assert.deepEqual(plan[0].kept.map((t) => t.id), [1, 2, 3, 6]);
    assert.equal(plannedCount(plan), 2);

    assert.equal(plannedCount(planPrune(systems, 'unnamed')), 4);
  });

  it('removes nothing for a mode it does not know, and never mutates its input', () => {
    const before = JSON.stringify(systems);

    assert.deepEqual(planPrune(systems, 'everything'), []);
    planPrune(systems, 'unnamed');

    assert.equal(JSON.stringify(systems), before);
  });
});
