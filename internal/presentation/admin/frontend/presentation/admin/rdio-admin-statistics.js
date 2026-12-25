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

// rdio-admin-statistics (Lel Edition): how busy the server has been. One read per choice of range
// and system; the answer is drawn as tiles, an hourly chart coloured by how busy each hour was, the
// ten busiest talkgroups, and a map of the last seven days by hour in which a cell can be picked to
// list that hour's busiest talkgroups. It reads only, and it keeps nothing in the store.

import { getAdminContext } from '../../application/admin-context.js';
import {
  HOURS,
  STATISTICS_RANGES,
  WEEKDAYS,
  axisHour,
  axisHourShort,
  axisTicks,
  barsByHourOfDay,
  chartMax,
  dayExtremes,
  describeChange,
  heatColor,
  heatmapMax,
  hourLabel,
  showsUsual,
  systemChoices,
  talkgroupName,
} from '../../domain/statistics-view.js';
import { escapeHtml } from '../../../../common/frontend/presentation/ui/primitives.js';

const FORMAT_KEY = 'rdio-scanner-stats-time-format';

const percentOf = (value, whole) => (100 * value) / whole;

function storedFormat() {
  try {
    return localStorage.getItem(FORMAT_KEY) === '12' ? '12' : '24';
  } catch {
    return '24';
  }
}

class RdioAdminStatistics extends HTMLElement {
  connectedCallback() {
    if (this.dataset.bound) return;
    this.dataset.bound = '1';

    this.range = '24h';
    this.systemRef = 0;
    this.format = storedFormat();
    this.token = 0;
    this.answer = null;
    this.selected = null;

    const ranges = STATISTICS_RANGES.map(({ id, label }) => `<option value="${id}">${escapeHtml(label)}</option>`).join('');
    const systems = systemChoices(getAdminContext().store.getState().config)
      .map(({ systemRef, label }) => `<option value="${systemRef}">${escapeHtml(label)}</option>`)
      .join('');

    this.innerHTML = `
      <div class="rdio-admin-card statistics">
        <div class="rdio-statistics-filters">
          <label>Time range<select class="rdio-statistics-range">${ranges}</select></label>
          <label>System<select class="rdio-statistics-system"><option value="0">All systems</option>${systems}</select></label>
          <label>Time format<select class="rdio-statistics-format"><option value="24">24-hour</option><option value="12">12-hour (AM/PM)</option></select></label>
          <button type="button" class="rdio-button-mini rdio-statistics-refresh">Read again</button>
          <span class="rdio-statistics-note">Times in your browser's time.</span>
        </div>
        <p class="rdio-statistics-read" role="status"></p>
        <div class="rdio-statistics-body"></div>
      </div>
    `;

    this.body = this.querySelector('.rdio-statistics-body');
    this.readLine = this.querySelector('.rdio-statistics-read');

    const range = this.querySelector('.rdio-statistics-range');
    const system = this.querySelector('.rdio-statistics-system');
    const format = this.querySelector('.rdio-statistics-format');

    range.value = this.range;
    format.value = this.format;

    range.addEventListener('change', () => {
      this.range = range.value;
      this.read();
    });

    system.addEventListener('change', () => {
      this.systemRef = Number(system.value) || 0;
      this.read();
    });

    format.addEventListener('change', () => {
      this.format = format.value === '12' ? '12' : '24';

      try {
        localStorage.setItem(FORMAT_KEY, this.format);
      } catch {
        // the choice is only not remembered
      }

      if (this.answer) this.draw();
    });

    this.querySelector('.rdio-statistics-refresh').addEventListener('click', () => this.read());

    this.body.addEventListener('click', (event) => {
      const target = event.target;
      const cell = target?.closest?.('.cell');

      if (cell) {
        this.selected = { row: Number(cell.dataset.row), hour: Number(cell.dataset.hour) };
        this.draw();
      } else if (target?.closest?.('.rdio-statistics-reset')) {
        this.selected = null;
        this.draw();
      }
    });

    this.read();
  }

  async read() {
    const token = ++this.token;

    this.readLine.textContent = 'Reading…';

    try {
      const answer = await getAdminContext().useCases.loadStatistics(this.range, this.systemRef);

      // a newer choice has already asked: this answer is out of date
      if (token !== this.token) return;

      this.readLine.textContent = '';
      this.answer = answer;
      this.selected = null;

      this.draw();
    } catch {
      if (token !== this.token) return;

      this.readLine.textContent = 'The server could not answer the statistics read.';
    }
  }

  draw() {
    const answer = this.answer;
    const format = this.format;

    const bars = barsByHourOfDay(answer.hourly);
    const withUsual = showsUsual(answer.range);
    const max = chartMax(bars, answer.usual, withUsual);
    const barTop = Math.max(1, ...bars);
    const dividerAt = answer.range === '24h' && answer.nowHour < 23 ? percentOf(answer.nowHour + 1, 24) : null;

    const ticks = axisTicks(max)
      .map((tick) => `<span style="bottom:${percentOf(tick, max)}%">${tick}</span>`)
      .join('');

    const grid = axisTicks(max)
      .map((tick) => `<div class="grid" style="bottom:${percentOf(tick, max)}%"></div>`)
      .join('');

    const columns = HOURS.map((hour) => {
      const count = bars[hour];
      const usual = withUsual ? (answer.usual?.[hour] ?? 0) : 0;
      const title = `${hourLabel(hour, format)}: ${count} calls${withUsual ? ` (usual ${usual.toFixed(1)})` : ''}`;
      const now = answer.range !== 'yesterday' && answer.range !== '7d' && answer.range !== '30d' && hour === answer.nowHour;
      const suffix = format === '12' ? `<small>${hour < 12 ? 'am' : 'pm'}</small>` : '';

      return `<div class="bar" title="${escapeHtml(title)}">` +
        `<div class="fill" style="height:${percentOf(count, max)}%;background-color:${heatColor(count, barTop)}"></div>` +
        (usual > 0 ? `<div class="usual" style="bottom:${percentOf(usual, max)}%"></div>` : '') +
        `<span class="x${now ? ' now' : ''}">${axisHour(hour, format)}${suffix}</span></div>`;
    }).join('');

    const divider = dividerAt === null ? '' :
      `<div class="divider" style="left:${dividerAt}%"></div>` +
      `<div class="daylabels"><div class="t" style="width:${dividerAt}%">today</div><div class="y">yesterday</div></div>`;

    const shares = this.selected ? (answer.heatTop?.[this.selected.row]?.[this.selected.hour] ?? []) : (answer.busiest ?? []);
    const shareTop = Math.max(1, shares[0]?.count ?? 1);

    const selection = this.selected
      ? `<div class="selection">${escapeHtml(answer.heatDates?.[this.selected.row] ?? '')} · ${hourLabel(this.selected.hour, format)}–${hourLabel(this.selected.hour + 1, format)} ` +
        '<button type="button" class="rdio-button-mini rdio-statistics-reset">Reset</button></div>'
      : '';

    const top = shares.length
      ? shares
          .map(
            (share, index) =>
              `<div class="top"><span class="rank">${index + 1}</span>` +
              `<span class="name">${escapeHtml(talkgroupName(share))} <small>${escapeHtml(share.systemLabel ?? '')} · TG ${share.talkgroupRef}</small></span>` +
              `<span class="meter"><span style="width:${percentOf(share.count, shareTop)}%;background-color:${heatColor(share.count, shareTop)}"></span></span>` +
              `<span class="count">${share.count.toLocaleString()}</span></div>`,
          )
          .join('')
      : '<div>No calls in this period.</div>';

    const heat = answer.heatmap ?? [];
    const heatTop = heatmapMax(heat);

    const heatHead = `<div class="hrow head"><span></span>${HOURS.map((hour) => `<span>${hour % 3 === 0 ? axisHourShort(hour, format) : ''}</span>`).join('')}</div>`;

    const heatRows = heat
      .map((day, row) => {
        const today = row === answer.todayRow;
        const date = answer.heatDates?.[row] ?? '';

        const cells = day
          .map((count, hour) => {
            const text = `${date} ${hourLabel(hour, format)}: ${count} calls`;
            const picked = this.selected?.row === row && this.selected?.hour === hour;

            return `<button type="button" class="cell${picked ? ' selected' : ''}" data-row="${row}" data-hour="${hour}" aria-pressed="${picked}" ` +
              `aria-label="${escapeHtml(text)}" title="${escapeHtml(text)}" style="background-color:${heatColor(count, heatTop)}"></button>`;
          })
          .join('');

        return `<div class="hrow${today ? ' today' : ''}"><span class="day${today ? ' today' : ''}" title="${today ? 'Today' : escapeHtml(date)}">${WEEKDAYS[row]}</span>${cells}</div>`;
      })
      .join('');

    const extremes = dayExtremes(heat, answer.heatDates, answer.todayRow);

    const extremesLine = extremes
      ? `<div class="extremes"><span>Busiest day: <b>${escapeHtml(extremes.busiest.label)}</b> · ${extremes.busiest.total.toLocaleString()} calls (peak ${hourLabel(extremes.busiest.peak, format)})</span>` +
        `<span>Quietest day: <b>${escapeHtml(extremes.quietest.label)}</b> · ${extremes.quietest.total.toLocaleString()} calls</span></div>`
      : '';

    const change = describeChange(answer.total, answer.previousTotal);
    const busiest = answer.busiest?.[0];
    const note = [answer.range === '24h' ? 'last 24 hours' : '', withUsual ? 'line = usual for that hour (average of the previous 7 days)' : '']
      .filter(Boolean)
      .join(' · ');

    this.body.innerHTML = `
      <div class="cards">
        <div class="card"><div class="k">Total calls</div><div class="v rdio-statistics-total">${answer.total.toLocaleString()}</div></div>
        <div class="card"><div class="k">Previous period</div><div class="v">${answer.previousTotal.toLocaleString()}</div>${change ? `<div class="d">${escapeHtml(change)}</div>` : ''}</div>
        <div class="card"><div class="k">Busiest talkgroup</div><div class="v small">${busiest ? escapeHtml(talkgroupName(busiest)) : '—'}</div></div>
        <div class="card"><div class="k">Peak hour</div><div class="v">${answer.peakHour >= 0 ? hourLabel(answer.peakHour, format) : '—'}</div></div>
      </div>
      <h3>Calls per hour${note ? ` <span class="sub">· ${escapeHtml(note)}</span>` : ''}</h3>
      <div class="chart">
        <div class="yaxis">${ticks}</div>
        <div class="plot">${grid}${divider}${columns}</div>
      </div>
      <h3>Top 10 talkgroups</h3>
      ${selection}
      ${top}
      <h3>Busiest days &amp; hours (last 7 days)</h3>
      ${extremesLine}
      <div class="heat">${heatHead}${heatRows}</div>
      <p class="note">Ranked by number of calls. Pick a square to list that hour's busiest talkgroups.</p>
    `;
  }
}

customElements.define('rdio-admin-statistics', RdioAdminStatistics);
