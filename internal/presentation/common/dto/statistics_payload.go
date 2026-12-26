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

package dto

import "rdio-scanner/internal/application"

// StatisticsPayload is the body of the Statistics section's read.
type StatisticsPayload struct {
	Range         string    `json:"range"`
	SystemRef     uint      `json:"systemRef"`
	From          int64     `json:"from"`
	To            int64     `json:"to"`
	Total         uint64    `json:"total"`
	PreviousTotal uint64    `json:"previousTotal"`
	PeakHour      int       `json:"peakHour"`
	PeakCount     uint64    `json:"peakCount"`
	Usual         []float64 `json:"usual"`

	Hourly  []StatisticsHourPayload      `json:"hourly"`
	Busiest []StatisticsTalkgroupPayload `json:"busiest"`

	Heatmap   [][]uint64                       `json:"heatmap"`
	HeatTop   [][][]StatisticsTalkgroupPayload `json:"heatTop"`
	HeatDates []string                         `json:"heatDates"`
	TodayRow  int                              `json:"todayRow"`
	NowHour   int                              `json:"nowHour"`
}

type StatisticsHourPayload struct {
	Hour  int64  `json:"hour"`
	Count uint64 `json:"count"`
}

type StatisticsTalkgroupPayload struct {
	SystemRef    uint   `json:"systemRef"`
	TalkgroupRef uint   `json:"talkgroupRef"`
	SystemLabel  string `json:"systemLabel"`
	Label        string `json:"label"`
	Name         string `json:"name"`
	Count        uint64 `json:"count"`
}

// NewStatisticsPayload is the statistics as the admin section and the listener page read them.
func NewStatisticsPayload(result application.CallStatistics) StatisticsPayload {
	reply := StatisticsPayload{
		Range:         result.Range,
		SystemRef:     result.SystemRef,
		From:          result.From.UnixMilli(),
		To:            result.To.UnixMilli(),
		Total:         result.Total,
		PreviousTotal: result.PreviousTotal,
		PeakHour:      result.PeakHour,
		PeakCount:     result.PeakCount,
		Usual:         result.Usual[:],
		Hourly:        make([]StatisticsHourPayload, 0, len(result.Hourly)),
		Busiest:       make([]StatisticsTalkgroupPayload, 0, len(result.Busiest)),
		Heatmap:       make([][]uint64, 0, len(result.Heatmap)),
		HeatTop:       make([][][]StatisticsTalkgroupPayload, 0, len(result.HeatTop)),
		HeatDates:     result.HeatDates[:],
		TodayRow:      result.TodayRow,
		NowHour:       result.NowHour,
	}

	for _, hour := range result.Hourly {
		reply.Hourly = append(reply.Hourly, StatisticsHourPayload{Hour: hour.Hour.UnixMilli(), Count: hour.Count})
	}

	for _, busiest := range result.Busiest {
		reply.Busiest = append(reply.Busiest, StatisticsTalkgroupPayload(busiest))
	}

	for _, day := range result.Heatmap {
		reply.Heatmap = append(reply.Heatmap, day[:])
	}

	for _, day := range result.HeatTop {
		row := make([][]StatisticsTalkgroupPayload, 0, len(day))

		for _, cell := range day {
			shares := make([]StatisticsTalkgroupPayload, 0, len(cell))

			for _, share := range cell {
				shares = append(shares, StatisticsTalkgroupPayload(share))
			}

			row = append(row, shares)
		}

		reply.HeatTop = append(reply.HeatTop, row)
	}

	return reply
}
