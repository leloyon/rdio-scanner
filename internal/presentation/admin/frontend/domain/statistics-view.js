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

// statistics view (Lel Edition): the words and shades the Statistics section draws from the
// server's answer. Nothing here reads the page or the network.

export const STATISTICS_RANGES = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: '24h', label: 'Last 24 hours' },
  { id: '7d', label: 'Last 7 days' },
  { id: '30d', label: 'Last 30 days' },
];

export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// how this range compares with the stretch of the same length right before it
export function describeChange(total, previous) {
  if (!previous) return total ? 'nothing to compare with' : '';

  const percent = Math.round(((total - previous) / previous) * 100);

  if (percent === 0) return 'same as before';

  return `${percent > 0 ? '+' : ''}${percent}% vs. the period before`;
}

export function hourName(hour) {
  return `${String(hour).padStart(2, '0')}:00`;
}

// heat level 0..4 for a cell: empty is its own level, the rest are quarters of the busiest cell
export function heatLevel(count, max) {
  if (!count || !max) return 0;

  return Math.min(4, 1 + Math.floor((count / max) * 4 - 1e-9));
}

export function heatmapMax(heatmap) {
  let max = 0;

  for (const day of heatmap ?? []) for (const cell of day ?? []) max = Math.max(max, cell?.count ?? 0);

  return max;
}

// the talkgroup's name the server sent, else its number: a row never reads blank
export function talkgroupName(label, talkgroupRef) {
  return label || `TG ${talkgroupRef}`;
}

export function systemChoices(config) {
  return (config?.systems ?? [])
    .filter((system) => system?.systemRef !== null && system?.systemRef !== undefined)
    .map((system) => ({ systemRef: system.systemRef, label: system.label || `System ${system.systemRef}` }));
}
