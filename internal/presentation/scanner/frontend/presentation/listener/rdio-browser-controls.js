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

// rdio-browser-controls (Lel Edition): the strip under the controls that holds this browser's
// own choices: the volume with its mute button, and the colour theme. It also keeps the tab
// title on the talkgroup that is playing. The choices are kept in this browser's storage.

import { getAppContext } from '../../application/context.js';
import { THEMES, THEME_KEY, VOLUME_KEY, normalizeTheme, normalizeVolume, tabTitle, themeById } from '../../domain/browser-prefs.js';

function readKey(storage, key) {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function writeKey(storage, key, value) {
  try {
    storage.setItem(key, value);
  } catch {
    // a browser that keeps nothing still plays: the choice lasts until the page closes
  }
}

class RdioBrowserControls extends HTMLElement {
  connectedCallback() {
    if (this.dataset.bound) return;
    this.dataset.bound = '1';

    const { store, audio, storage } = getAppContext();

    this.originalTitle = document.title;
    this.storage = storage.local;

    this.innerHTML = `
      <div class="volume">
        <button type="button" class="rdio-button-mini mute" aria-label="Mute">
          <i class="material-icons" aria-hidden="true">volume_up</i>
        </button>
        <input class="level" type="range" min="0" max="100" step="1" aria-label="Volume">
        <output class="percent" aria-hidden="true"></output>
      </div>
      <label class="theme">
        <span>Theme</span>
        <select aria-label="Scanner theme"></select>
      </label>
    `;

    this.mute = this.querySelector('.mute');
    this.icon = this.querySelector('.mute i');
    this.level = this.querySelector('.level');
    this.percent = this.querySelector('.percent');
    this.themeSelect = this.querySelector('select');

    for (const theme of THEMES) {
      const option = document.createElement('option');
      option.value = theme.id;
      option.textContent = theme.label;
      this.themeSelect.append(option);
    }

    this.volume = normalizeVolume(readKey(this.storage, VOLUME_KEY));
    this.lastVolume = this.volume || 100;

    this.applyVolume(audio);
    this.applyTheme(normalizeTheme(readKey(this.storage, THEME_KEY)));

    this.level.addEventListener('input', () => {
      this.volume = normalizeVolume(this.level.value);

      if (this.volume > 0) this.lastVolume = this.volume;

      this.applyVolume(audio);
      writeKey(this.storage, VOLUME_KEY, String(this.volume));
    });

    this.mute.addEventListener('click', () => {
      this.volume = this.volume === 0 ? this.lastVolume || 100 : 0;

      this.applyVolume(audio);
      writeKey(this.storage, VOLUME_KEY, String(this.volume));
    });

    this.themeSelect.addEventListener('change', () => {
      const theme = normalizeTheme(this.themeSelect.value);

      this.applyTheme(theme);
      writeKey(this.storage, THEME_KEY, theme);
    });

    this.unsubscribe = store.subscribe(['call', 'pause'], () => this.renderTitle());
    this.renderTitle();
  }

  disconnectedCallback() {
    this.unsubscribe?.();
    document.title = this.originalTitle;
  }

  applyVolume(audio) {
    audio.setVolume?.(this.volume / 100);

    this.level.value = String(this.volume);
    this.percent.textContent = `${this.volume}%`;
    this.icon.textContent = this.volume === 0 ? 'volume_off' : 'volume_up';
    this.mute.setAttribute('aria-label', this.volume === 0 ? 'Unmute' : 'Mute');
  }

  // The theme paints the display: the colours reach the stylesheet as custom properties on the
  // application element, and the default theme sets none, so the display keeps its own look.
  applyTheme(id) {
    const app = this.closest('rdio-app') ?? document.documentElement ?? this;
    const theme = themeById(id);

    this.themeSelect.value = theme.id;
    app.dataset.theme = theme.id;

    for (const [name, value] of [['--lcd-bg', theme.bg], ['--lcd-ink', theme.ink], ['--lcd-idle', theme.idle]]) {
      if (value) {
        app.style?.setProperty?.(name, value);
      } else {
        app.style?.removeProperty?.(name);
      }
    }
  }

  renderTitle() {
    const { call, pause } = getAppContext().store.getState();

    document.title = tabTitle(call, pause, this.originalTitle);
  }
}

customElements.define('rdio-browser-controls', RdioBrowserControls);
