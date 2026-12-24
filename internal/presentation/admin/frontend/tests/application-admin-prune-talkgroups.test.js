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

// the prune tool removes the unnamed talkgroups through the per-system talkgroups request, and
// stops before sending anything when a system's talkgroups hold unsaved edits.

import test from 'node:test';
import assert from 'node:assert/strict';

import { createAdminUseCases } from '../application/admin-use-cases.js';
import { createStore } from '../../../common/frontend/application/store.js';

function storedConfig() {
  return {
    groups: [],
    tags: [],
    systems: [
      {
        id: 1,
        label: 'Metro',
        order: 1,
        sites: [],
        talkgroups: [
          { id: 10, label: 'Ground', talkgroupRef: 1514, name: 'Dispatch' },
          { id: 11, label: '9', talkgroupRef: 9, name: '' },
          { id: 12, label: '2000', talkgroupRef: 2000, name: '' },
        ],
        units: [],
      },
      { id: 2, label: 'Harbour', order: 2, sites: [], talkgroups: [{ id: 13, label: '1', talkgroupRef: 1, name: '1' }], units: [] },
    ],
  };
}

function setup({ reject = false } = {}) {
  const calls = [];

  const api = {
    calls,
    async getConfig() {
      return { config: structuredClone(storedConfig()), docker: false, passwordNeedChange: false };
    },
    async getAlerts() {
      return {};
    },
    async saveSubSection(systemId, level, value) {
      calls.push([systemId, level, structuredClone(value)]);

      if (reject) throw new Error('rejected');

      return structuredClone(value);
    },
  };

  const store = createStore({
    auth: { authenticated: true, docker: false, passwordNeedChange: false },
    config: null,
    todos: [],
    alerts: {},
  });

  const useCases = createAdminUseCases({
    api,
    storage: { getAdminToken: () => 'jwt-1', setAdminToken() {}, clearAdminToken() {} },
    createSocket: () => ({ subscribe() {}, connect() {}, close() {} }),
    store,
  });

  return { api, useCases, store };
}

test('the preview names what a prune would remove and sends nothing', async () => {
  const { api, useCases } = setup();

  await useCases.loadConfig();

  const plan = useCases.previewPrune('phantom');

  assert.deepEqual(plan.map((entry) => [entry.systemId, entry.removed.map((t) => t.id)]), [[1, [11]], [2, [13]]]);
  assert.deepEqual(api.calls, []);
});

test('the prune saves only the systems that lose talkgroups, each with what it keeps', async () => {
  const { api, useCases } = setup();

  await useCases.loadConfig();

  const result = await useCases.pruneTalkgroups('phantom');

  assert.equal(result.applied, true);
  assert.equal(result.removed, 2);
  assert.deepEqual(api.calls.map((call) => [call[0], call[1], call[2].map((t) => t.id)]), [
    [1, 'talkgroups', [10, 12]],
    [2, 'talkgroups', []],
  ]);
});

test('a rejected save stops the prune and says which system it stopped at', async () => {
  const { useCases } = setup({ reject: true });

  await useCases.loadConfig();

  assert.deepEqual(await useCases.pruneTalkgroups('unnamed'), { applied: false, stage: 'Metro', removed: 0 });
});

test('a prune with nothing to remove sends nothing', async () => {
  const { api, useCases } = setup();

  await useCases.loadConfig();

  const result = await useCases.pruneTalkgroups('nothing');

  assert.equal(result.applied, true);
  assert.equal(result.removed, 0);
  assert.deepEqual(api.calls, []);
});
