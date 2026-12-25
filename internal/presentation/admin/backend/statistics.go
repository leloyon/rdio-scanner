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
)

// statisticsReply is the body of the Statistics section's read.
type statisticsReply struct {
	Range         string    `json:"range"`
	SystemRef     uint      `json:"systemRef"`
	From          int64     `json:"from"`
	To            int64     `json:"to"`
	Total         uint64    `json:"total"`
	PreviousTotal uint64    `json:"previousTotal"`
	PeakHour      int       `json:"peakHour"`
	PeakCount     uint64    `json:"peakCount"`
	Usual         []float64 `json:"usual"`

	Hourly  []statisticsHourReply      `json:"hourly"`
	Busiest []statisticsTalkgroupReply `json:"busiest"`

	Heatmap   [][]uint64                     `json:"heatmap"`
	HeatTop   [][][]statisticsTalkgroupReply `json:"heatTop"`
	HeatDates []string                       `json:"heatDates"`
	TodayRow  int                            `json:"todayRow"`
	NowHour   int                            `json:"nowHour"`
}

type statisticsHourReply struct {
	Hour  int64  `json:"hour"`
	Count uint64 `json:"count"`
}

type statisticsTalkgroupReply struct {
	SystemRef    uint   `json:"systemRef"`
	TalkgroupRef uint   `json:"talkgroupRef"`
	SystemLabel  string `json:"systemLabel"`
	Label        string `json:"label"`
	Name         string `json:"name"`
	Count        uint64 `json:"count"`
}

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

	writeJSON(w, statisticsPayload(result))
}

func statisticsPayload(result application.CallStatistics) statisticsReply {
	reply := statisticsReply{
		Range:         result.Range,
		SystemRef:     result.SystemRef,
		From:          result.From.UnixMilli(),
		To:            result.To.UnixMilli(),
		Total:         result.Total,
		PreviousTotal: result.PreviousTotal,
		PeakHour:      result.PeakHour,
		PeakCount:     result.PeakCount,
		Usual:         result.Usual[:],
		Hourly:        make([]statisticsHourReply, 0, len(result.Hourly)),
		Busiest:       make([]statisticsTalkgroupReply, 0, len(result.Busiest)),
		Heatmap:       make([][]uint64, 0, len(result.Heatmap)),
		HeatTop:       make([][][]statisticsTalkgroupReply, 0, len(result.HeatTop)),
		HeatDates:     result.HeatDates[:],
		TodayRow:      result.TodayRow,
		NowHour:       result.NowHour,
	}

	for _, hour := range result.Hourly {
		reply.Hourly = append(reply.Hourly, statisticsHourReply{Hour: hour.Hour.UnixMilli(), Count: hour.Count})
	}

	for _, busiest := range result.Busiest {
		reply.Busiest = append(reply.Busiest, statisticsTalkgroupReply(busiest))
	}

	for _, day := range result.Heatmap {
		reply.Heatmap = append(reply.Heatmap, day[:])
	}

	for _, day := range result.HeatTop {
		row := make([][]statisticsTalkgroupReply, 0, len(day))

		for _, cell := range day {
			shares := make([]statisticsTalkgroupReply, 0, len(cell))

			for _, share := range cell {
				shares = append(shares, statisticsTalkgroupReply(share))
			}

			row = append(row, shares)
		}

		reply.HeatTop = append(reply.HeatTop, row)
	}

	return reply
}
