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

// statistics view (Lel Edition): the words, numbers and colours the Statistics section draws from
// the server's answer. Nothing here reads the page or the network.

export const STATISTICS_RANGES = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: '24h', label: 'Last 24 hours' },
  { id: '7d', label: 'Last 7 days' },
  { id: '30d', label: 'Last 30 days' },
];

export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

// only these ranges are a single day of hours, so only they have a usual hour to compare with
export function showsUsual(range) {
  return ['today', 'yesterday', '24h'].includes(range);
}

// how this range compares with the stretch of the same length right before it
export function describeChange(total, previous) {
  if (!previous) return '';

  const percent = Math.round(((total - previous) / previous) * 100);

  return `${percent >= 0 ? '+' : ''}${percent}% vs previous`;
}

function twelveHour(hour) {
  const clock = ((hour % 24) + 24) % 24;

  return { number: clock % 12 || 12, suffix: clock < 12 ? 'AM' : 'PM' };
}

// "15:00" or "3 PM"
export function hourLabel(hour, format = '24') {
  if (format === '12') {
    const { number, suffix } = twelveHour(hour);

    return `${number} ${suffix}`;
  }

  return `${String(hour).padStart(2, '0')}:00`;
}

// the hour number under a bar
export function axisHour(hour, format = '24') {
  return String(format === '12' ? twelveHour(hour).number : hour);
}

// the heatmap's column headings: "15" or "3pm"
export function axisHourShort(hour, format = '24') {
  if (format === '12') {
    const { number, suffix } = twelveHour(hour);

    return `${number}${suffix.toLowerCase()}`;
  }

  return String(hour);
}

// the server sends one entry per whole hour of the range; the chart has one bar per hour of the day,
// so a range of several days adds each hour of the day up
export function barsByHourOfDay(hourly) {
  const bars = Array.from({ length: 24 }, () => 0);

  for (const { hour, count } of hourly ?? []) bars[new Date(hour).getHours()] += count;

  return bars;
}

export function chartMax(bars, usual, withUsual) {
  const top = Math.max(0, ...bars, ...(withUsual ? (usual ?? []) : []));

  return Math.max(10, Math.ceil(top / 10) * 10);
}

// y axis counts in tens; on a very busy system the labels thin out
export function axisTicks(max) {
  const step = 10 * Math.max(1, Math.ceil(max / 100));
  const ticks = [];

  for (let value = 0; value <= max; value += step) ticks.push(value);

  return ticks;
}

// pale yellow for few calls, through orange and red, to dark red for the most; none is grey
export function heatColor(count, max) {
  if (!count) return 'rgba(128, 128, 128, 0.18)';

  const stops = [[255, 236, 139], [255, 167, 38], [229, 57, 53], [139, 0, 0]];
  const position = Math.min(1, Math.max(0, count / Math.max(1, max))) * (stops.length - 1);
  const index = Math.min(stops.length - 2, Math.floor(position));
  const fraction = position - index;
  const rgb = stops[index].map((value, part) => Math.round(value + (stops[index + 1][part] - value) * fraction));

  return `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
}

export function heatmapMax(heatmap) {
  let max = 1;

  for (const day of heatmap ?? []) for (const count of day ?? []) max = Math.max(max, count ?? 0);

  return max;
}

// the talkgroup's name, else its label, else its number: a row never reads blank
export function talkgroupName(share) {
  return share?.name || share?.label || `TG ${share?.talkgroupRef}`;
}

// busiest and quietest of the full days in the map (today is still going)
export function dayExtremes(heatmap, heatDates, todayRow) {
  const days = (heatmap ?? [])
    .map((day, row) => ({ row, total: day.reduce((sum, count) => sum + count, 0) }))
    .filter((day) => day.row !== todayRow);

  if (days.length < 2) return null;

  const busiest = days.reduce((best, day) => (day.total > best.total ? day : best));
  const quietest = days.reduce((best, day) => (day.total < best.total ? day : best));

  if (!busiest.total || busiest.row === quietest.row) return null;

  const peak = heatmap[busiest.row].indexOf(Math.max(...heatmap[busiest.row]));
  const label = (row) => `${WEEKDAYS[row]} ${heatDates?.[row] ?? ''}`.trim();

  return {
    busiest: { label: label(busiest.row), total: busiest.total, peak },
    quietest: { label: label(quietest.row), total: quietest.total },
  };
}

export function systemChoices(config) {
  return (config?.systems ?? [])
    .filter((system) => system?.systemRef !== null && system?.systemRef !== undefined)
    .map((system) => ({ systemRef: system.systemRef, label: system.label || `System ${system.systemRef}` }));
}
