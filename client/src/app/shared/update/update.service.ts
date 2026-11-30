/*
 * *****************************************************************************
 * Copyright (C) 2019-2022 Chrystian Huot <chrystian.huot@saubeo.solutions>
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

import { ApplicationRef, Injectable } from '@angular/core';
import { SwUpdate } from '@angular/service-worker';
import { concat, interval } from 'rxjs';
import { first } from 'rxjs/operators';

// New versions of the webapp are downloaded in the background and used the next
// time the page is loaded. No "new version available" dialog is shown; the admin
// panel shows the banner when a newer release is out.
@Injectable()
export class AppUpdateService {
  constructor(
    private ngAppRef: ApplicationRef,
    private ngSwUpdate: SwUpdate,
  ) {
    if (!ngSwUpdate.isEnabled) {
      return;
    }

    concat(
      this.ngAppRef.isStable.pipe(first((stable) => stable === true)),
      interval(5 * 60 * 1000),
    ).subscribe(() => this.ngSwUpdate.checkForUpdate());
  }
}
