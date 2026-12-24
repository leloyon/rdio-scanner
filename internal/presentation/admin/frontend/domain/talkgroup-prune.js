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

// admin tools, prune talkgroups (Lel Edition): finds the talkgroups that auto-populate
// created and nobody ever named, so they can be removed in one step. Recordings are never
// touched: only the talkgroup rows go.
//
//   unnamed  label is still the talkgroup's number, and the name is empty or the number too
//   phantom  unnamed, and the number is outside the usual 100..65535 range (a decode error)

export const PRUNE_MODES = [
  { id: 'phantom', label: 'Phantom talkgroups (unnamed, number below 100 or above 65535)' },
  { id: 'unnamed', label: 'Every unnamed talkgroup (label is only its number)' },
];

export function isUnnamed(talkgroup) {
  const id = String(talkgroup.talkgroupRef);

  return String(talkgroup.label ?? '') === id && (!talkgroup.name || talkgroup.name === id);
}

export function isPhantom(talkgroup) {
  return isUnnamed(talkgroup) && (talkgroup.talkgroupRef < 100 || talkgroup.talkgroupRef > 65535);
}

// planPrune returns what a prune would remove: one entry per system that has matches, with
// the talkgroups it keeps and the ones it drops. An unknown mode removes nothing.
export function planPrune(systems, mode) {
  const match = mode === 'phantom' ? isPhantom : mode === 'unnamed' ? isUnnamed : () => false;

  const plan = [];

  for (const system of systems ?? []) {
    const removed = [];
    const kept = [];

    for (const talkgroup of system.talkgroups ?? []) {
      (match(talkgroup) ? removed : kept).push(talkgroup);
    }

    if (removed.length > 0) plan.push({ systemId: system.id, systemLabel: system.label, kept, removed });
  }

  return plan;
}

export function plannedCount(plan) {
  return plan.reduce((total, entry) => total + entry.removed.length, 0);
}
