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

// rdio-admin-statistics (Lel Edition): how busy the server has been. One read per choice of
// range and system; the answer is drawn as tiles, an hourly bar chart, the busiest talkgroups
// and a weekday-by-hour heat map. It reads only, and it keeps nothing in the store.

import { getAdminContext } from '../../application/admin-context.js';
import {
  STATISTICS_RANGES,
  WEEKDAYS,
  describeChange,
  heatLevel,
  heatmapMax,
  hourName,
  systemChoices,
  talkgroupName,
} from '../../domain/statistics-view.js';
import { escapeHtml } from '../../../../common/frontend/presentation/ui/primitives.js';

const percentOf = (value, whole) => Math.round(100 * (value / whole));

class RdioAdminStatistics extends HTMLElement {
  connectedCallback() {
    if (this.dataset.bound) return;
    this.dataset.bound = '1';

    this.range = '24h';
    this.systemRef = 0;
    this.token = 0;

    this.innerHTML = `
      <div class="rdio-admin-card statistics">
        <div class="row top">
          <p>How busy this server has been, from the calls it recorded.</p>
          <div class="actions">
            <label class="rdio-statistics-system-label">System
              <select class="rdio-statistics-system"></select>
            </label>
            <button type="button" class="rdio-button-mini rdio-statistics-refresh">Read again</button>
          </div>
        </div>
        <div class="rdio-statistics-ranges" role="group" aria-label="Range"></div>
        <p class="rdio-statistics-read" role="status"></p>
        <div class="rdio-statistics-body"></div>
      </div>
    `;

    this.body = this.querySelector('.rdio-statistics-body');
    this.readLine = this.querySelector('.rdio-statistics-read');

    const ranges = this.querySelector('.rdio-statistics-ranges');

    for (const { id, label } of STATISTICS_RANGES) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'rdio-button-mini rdio-statistics-range';
      button.dataset.range = id;
      button.textContent = label;
      button.addEventListener('click', () => {
        this.range = id;
        this.showRange();
        this.read();
      });

      ranges.append(button);
    }

    const select = this.querySelector('.rdio-statistics-system');

    const all = document.createElement('option');
    all.value = '0';
    all.textContent = 'All systems';
    select.append(all);

    for (const { systemRef, label } of systemChoices(getAdminContext().store.getState().config)) {
      const option = document.createElement('option');
      option.value = String(systemRef);
      option.textContent = label;
      select.append(option);
    }

    select.addEventListener('change', () => {
      this.systemRef = Number(select.value) || 0;
      this.read();
    });

    this.querySelector('.rdio-statistics-refresh').addEventListener('click', () => this.read());

    this.showRange();
    this.read();
  }

  showRange() {
    for (const button of this.querySelectorAll('.rdio-statistics-range')) {
      button.setAttribute('aria-pressed', String(button.dataset.range === this.range));
    }
  }

  async read() {
    const token = ++this.token;

    this.readLine.textContent = 'Reading…';

    try {
      const answer = await getAdminContext().useCases.loadStatistics(this.range, this.systemRef);

      // a newer choice has already asked: this answer is out of date
      if (token !== this.token) return;

      this.readLine.textContent = '';

      this.draw(answer);
    } catch {
      if (token !== this.token) return;

      this.readLine.textContent = 'The server could not answer the statistics read.';
    }
  }

  draw(answer) {
    const change = describeChange(answer.total, answer.previousTotal);

    const peak = answer.peakHour >= 0 ? `${hourName(answer.peakHour)} (${answer.peakCount} calls)` : 'none';

    const hourly = answer.hourly ?? [];
    const top = Math.max(1, ...hourly.map((hour) => hour.count), ...(answer.usual ?? []).map((value) => Math.ceil(value)));

    const showUsual = answer.range !== '7d' && answer.range !== '30d';

    const bars = hourly
      .map((hour) => {
        const local = new Date(hour.hour);
        const usual = showUsual ? (answer.usual?.[local.getHours()] ?? 0) : 0;
        const barHeight = percentOf(hour.count, top);
        const tick = percentOf(usual, top);
        const title = `${local.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}: ${hour.count} calls` +
          (showUsual ? `, usually ${usual.toFixed(1)}` : '');

        return `<li class="rdio-statistics-bar" title="${escapeHtml(title)}">` +
          `<span class="fill" style="height:${barHeight}%"></span>` +
          (showUsual ? `<span class="usual" style="bottom:${tick}%"></span>` : '') +
          `<span class="label">${local.getHours()}</span></li>`;
      })
      .join('');

    const busiest = (answer.busiest ?? [])
      .map(
        (row) =>
          `<tr><td>${escapeHtml(talkgroupName(row.label, row.talkgroupRef))}</td><td>${row.talkgroupRef}</td><td>${row.count}</td></tr>`,
      )
      .join('');

    const max = heatmapMax(answer.heatmap);

    const heat = (answer.heatmap ?? [])
      .map((day, weekday) => {
        const cells = day
          .map((cell, hour) => {
            const title = `${WEEKDAYS[weekday]} ${hourName(hour)}: ${cell.count} calls` +
              (cell.topCount ? `, mostly ${talkgroupName(cell.topLabel, cell.topTalkgroupRef)}` : '');

            return `<td class="level-${heatLevel(cell.count, max)}" title="${escapeHtml(title)}"><span class="rdio-visually-hidden">${cell.count}</span></td>`;
          })
          .join('');

        return `<tr><th scope="row">${WEEKDAYS[weekday]}</th>${cells}</tr>`;
      })
      .join('');

    this.body.innerHTML = `
      <div class="rdio-statistics-tiles">
        <div class="tile"><span class="figure rdio-statistics-total">${answer.total}</span><span>calls</span><small>${escapeHtml(change)}</small></div>
        <div class="tile"><span class="figure">${escapeHtml(peak)}</span><span>busiest hour of the day</span></div>
      </div>
      <h3>Calls per hour${showUsual ? ' <small>(the tick is the usual for that hour)</small>' : ''}</h3>
      <ol class="rdio-statistics-chart">${bars}</ol>
      <h3>Busiest talkgroups</h3>
      <table class="rdio-statistics-busiest"><thead><tr><th>Talkgroup</th><th>ID</th><th>Calls</th></tr></thead><tbody>${busiest || '<tr><td colspan="3">No calls in this range.</td></tr>'}</tbody></table>
      <h3>When the traffic is <small>(last 7 days, by weekday and hour)</small></h3>
      <table class="rdio-statistics-heatmap"><tbody>${heat}</tbody></table>
    `;
  }
}

customElements.define('rdio-admin-statistics', RdioAdminStatistics);
