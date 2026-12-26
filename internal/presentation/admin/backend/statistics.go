// Copyright (C) 2019-2026 Chrystian Huot <chrystian.huot@saubeo.solutions>
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with this program.  If not, see <http://www.gnu.org/licenses/>

package backend

import (
	"errors"
	"net/http"
	"strconv"

	"rdio-scanner/internal/application"
	"rdio-scanner/internal/presentation/common/dto"
)

// Statistics answers the Statistics section: the calls of one range counted by hour and
// talkgroup. The query names the range, optionally one system, and the administrator's
// offset from UTC in minutes. The credential is settled first, then the method.
func (admin *Admin) Statistics(w http.ResponseWriter, r *http.Request) {
	if !admin.sessionIsOpen(r) {
		w.WriteHeader(http.StatusUnauthorized)

		return
	}

	if r.Method != http.MethodGet {
		w.WriteHeader(http.StatusMethodNotAllowed)

		return
	}

	if admin.statistics == nil {
		w.WriteHeader(http.StatusNotFound)

		return
	}

	values := r.URL.Query()

	system, _ := strconv.ParseUint(values.Get("system"), 10, 32)
	offset, _ := strconv.Atoi(values.Get("offset"))

	result, err := admin.statistics.Handle(r.Context(), application.GetCallStatisticsQuery{
		Range:            values.Get("range"),
		SystemRef:        uint(system),
		UTCOffsetMinutes: offset,
	})
	if errors.Is(err, application.ErrUnknownStatisticsRange) {
		w.WriteHeader(http.StatusBadRequest)

		return
	}

	if err != nil {
		w.WriteHeader(http.StatusExpectationFailed)

		return
	}

	writeJSON(w, dto.NewStatisticsPayload(result))
}
