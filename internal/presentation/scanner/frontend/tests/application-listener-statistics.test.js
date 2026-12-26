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

// tests for the statistics read of application/listener-use-cases: the STS ask and its answer.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createListenerUseCases } from '../application/listener-use-cases.js';
import { createStore } from '../../../common/frontend/application/store.js';

function createFakeSocket() {
    const sent = [];
    const subscribers = new Set();

    return {
        sent,
        send: (command, payload, flag) => sent.push([command, payload, flag]),
        subscribe: (cb) => {
            subscribers.add(cb);
            return () => subscribers.delete(cb);
        },
        inject: (command, payload, flag) => {
            for (const cb of subscribers) cb({ type: 'message', command, payload, flag });
        },
        linked: () => {
            for (const cb of subscribers) cb({ type: 'linked' });
        },
    };
}

function createFakeStorage(initial = {}) {
    const map = new Map(Object.entries(initial));

    return {
        local: {
            getItem: (k) => (map.has(k) ? map.get(k) : null),
            setItem: (k, v) => map.set(k, String(v)),
            removeItem: (k) => map.delete(k),
            clear: () => map.clear(),
        },
        readLivefeedMap: (instanceId) => {
            const raw = map.get(`rdio-scanner-lfm-${instanceId}`);
            return raw ? JSON.parse(raw) : {};
        },
        writeLivefeedMap: (instanceId, encoded) => map.set(`rdio-scanner-lfm-${instanceId}`, JSON.stringify(encoded)),
        get stored() {
            return map;
        },
    };
}

function createFakeAudio() {
    return {
        playCall: () => ({ stop: () => {} }),
        playOscillators: async () => {},
        suspend: () => {},
        resume: () => {},
        download: () => {},
    };
}

function createFakeTimers() {
    const scheduled = [];

    return {
        scheduled,
        setTimeoutImpl: (cb, delay) => {
            const entry = { cb, delay };
            scheduled.push(entry);
            return entry;
        },
        clearTimeoutImpl: (entry) => scheduled.splice(scheduled.indexOf(entry), 1),
        fireAll: () => {
            const pending = [...scheduled];
            scheduled.length = 0;
            pending.forEach((e) => e.cb());
        },
    };
}

function setup() {
    const socket = createFakeSocket();
    const timers = createFakeTimers();

    const useCases = createListenerUseCases({
        socket,
        storage: createFakeStorage(),
        audio: createFakeAudio(),
        store: createStore({}),
        instanceId: 'default',
        ...timers,
    });

    return { useCases, socket, timers };
}

describe('application/listener-use-cases — the statistics read', () => {
    it('asks for the range and system in the browser clock and answers with the server reply', async () => {
        const { useCases, socket } = setup();

        const read = useCases.loadStatistics('7d', 3);

        const [command, payload] = socket.sent.at(-1);

        assert.equal(command, 'STS');
        assert.equal(payload.range, '7d');
        assert.equal(payload.system, 3);
        assert.equal(payload.offset, -new Date().getTimezoneOffset());

        socket.inject('STS', { total: 5, hourly: [] });

        assert.deepEqual(await read, { total: 5, hourly: [] });
    });

    it('rejects when the server says statistics are not on offer', async () => {
        const { useCases, socket } = setup();

        const read = useCases.loadStatistics('24h');

        socket.inject('STS', null);

        await assert.rejects(read, /not available/);
    });

    it('tells an older read it was replaced and gives up on a read that is never answered', async () => {
        const { useCases, timers } = setup();

        const first = useCases.loadStatistics('24h');
        const second = useCases.loadStatistics('7d');

        await assert.rejects(first, /Replaced/);

        timers.fireAll();

        await assert.rejects(second, /did not answer/);
    });
});
