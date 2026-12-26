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

// rdio-admin-statistics (Lel Edition): the admin Statistics section. It hands the shared statistics
// view the admin's own read and the systems the configuration names.

import { getAdminContext } from '../../application/admin-context.js';
import { systemChoices } from '../../../../common/frontend/domain/statistics-view.js';
import '../../../../common/frontend/presentation/rdio-statistics-view.js';

class RdioAdminStatistics extends HTMLElement {
  connectedCallback() {
    if (this.dataset.bound) return;
    this.dataset.bound = '1';

    const { store, useCases } = getAdminContext();

    const view = document.createElement('rdio-statistics-view');
    view.className = 'rdio-admin-card';
    view.systems = systemChoices(store.getState().config);
    view.loader = (range, systemRef) => useCases.loadStatistics(range, systemRef);

    this.append(view);
  }
}

customElements.define('rdio-admin-statistics', RdioAdminStatistics);
