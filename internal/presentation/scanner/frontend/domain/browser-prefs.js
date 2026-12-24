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

// Listener page preferences of the Lel Edition: the volume, the colour theme, and the tab title.
// Kept per browser, under the keys the 6.6.3 Lel Edition used, so a listener keeps their choice.

export const THEME_KEY = 'rdio-scanner-theme';
export const VOLUME_KEY = 'rdio-scanner-volume';

// The display's colours per theme: its background, its ink, and its background when idle.
export const THEMES = [
  { id: 'default', label: 'Default' },
  { id: 'amber', label: 'Vintage Amber LCD', bg: '#211b09', ink: '#ffd365', idle: '#191508' },
  { id: 'green', label: 'Night Ops Green', bg: '#101d13', ink: '#a3f2a0', idle: '#0b160d' },
  { id: 'red', label: 'Tactical Night Red', bg: '#251014', ink: '#ff9c9f', idle: '#1b0b0e' },
  { id: 'blue', label: 'Cruiser Blue', bg: '#101d29', ink: '#a5dfff', idle: '#0b141d' },
  { id: 'white', label: 'CRT Phosphor White', bg: '#171b1a', ink: '#e6f5ec', idle: '#101312' },
  { id: 'oled', label: 'Midnight OLED', bg: '#000000', ink: '#e0e3e5', idle: '#000000' },
  { id: 'neon', label: 'Cyberpunk Neon', bg: '#0b0720', ink: '#00f5e4', idle: '#07041a' },
  { id: 'synth', label: 'Synthwave Sunset', bg: '#1f1035', ink: '#ff7edb', idle: '#170b29' },
  { id: 'solar', label: 'Solarized Dusk', bg: '#002b36', ink: '#a6b8b8', idle: '#00212b' },
  { id: 'dracula', label: 'Royal Purple', bg: '#282a36', ink: '#bd93f9', idle: '#1e2029' },
  { id: 'matrix', label: 'Matrix Terminal', bg: '#000a00', ink: '#00ff41', idle: '#000600' },
  { id: 'ocean', label: 'Deep Ocean', bg: '#04202e', ink: '#7fe7d6', idle: '#031820' },
  { id: 'forest', label: 'Forest Ranger', bg: '#1a2314', ink: '#d6e8a8', idle: '#131a0f' },
  { id: 'hotrod', label: 'Hot Rod Orange', bg: '#26120a', ink: '#ff9f5a', idle: '#1c0d07' },
  { id: 'sakura', label: 'Sakura Pink', bg: '#2a1a22', ink: '#ffb7d5', idle: '#20131a' },
  { id: 'paper', label: 'Paper Light', bg: '#f4efe3', ink: '#2b2a26', idle: '#e9e3d3' },
  { id: 'sunrise', label: 'Sunrise Gold', bg: '#2b1c06', ink: '#ffcf5c', idle: '#211504' },
  { id: 'graphite', label: 'Graphite Blue', bg: '#1b2128', ink: '#9fc4ff', idle: '#141a20' },
  { id: 'mint', label: 'Cool Mint', bg: '#0f2420', ink: '#9ff5d8', idle: '#0a1a17' },
  { id: 'crimson', label: 'Crimson Alert', bg: '#2a0a0f', ink: '#ff5c6c', idle: '#1f070b' },
  { id: 'lavender', label: 'Lavender Haze', bg: '#201a2e', ink: '#d8c8ff', idle: '#171222' },
  { id: 'sand', label: 'Desert Sand', bg: '#2a2418', ink: '#f0dfb2', idle: '#201b12' },
  { id: 'slate', label: 'Slate Light', bg: '#e6eaee', ink: '#1f2933', idle: '#d9dee3' },
];

export function themeById(id) {
  return THEMES.find((theme) => theme.id === id) ?? THEMES[0];
}

// A stored theme the page does not know falls back to the default.
export function normalizeTheme(value) {
  return themeById(value).id;
}

// A volume is a whole percent from 0 to 100; anything else is full volume.
export function normalizeVolume(value) {
  const number = Number(value);

  if (value === null || value === undefined || value === '' || !Number.isFinite(number)) return 100;

  return Math.min(100, Math.max(0, Math.round(number)));
}

// The tab title: the talkgroup that is playing while a call plays, the page's own title otherwise.
export function tabTitle(call, paused, original) {
  if (!call || paused) return original;

  const name = call.talkgroupData?.name || call.talkgroupData?.label || call.talkgroup;

  return `[TG ${call.talkgroup} - ${name}] ${original}`;
}
