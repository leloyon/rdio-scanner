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

package application

import (
	"context"
	"errors"
	"sort"
	"time"

	"rdio-scanner/internal/application/ports"
)

// The Statistics section's read: how busy the server has been over a range the
// administrator picks, how that compares with the same stretch before it, what is usual
// for each hour of the day, which talkgroups were busiest, and a week-by-hour map of
// when the traffic is. It is a projection over tallies the repository already
// counted per hour and talkgroup; nothing here is written down.

// The ranges the section offers.
const (
	StatisticsRangeToday     = "today"
	StatisticsRangeYesterday = "yesterday"
	StatisticsRange24Hours   = "24h"
	StatisticsRange7Days     = "7d"
	StatisticsRange30Days    = "30d"
)

const (
	// StatisticsBusiestLimit is how many talkgroups the busiest list names.
	StatisticsBusiestLimit = 10

	// statisticsUsualDays is how many whole days before the range the usual hour is averaged over.
	statisticsUsualDays = 7

	// statisticsHeatmapDays is how far back the week-by-hour map reaches.
	statisticsHeatmapDays = 7
)

// ErrUnknownStatisticsRange is answered when the range asked for is not one of the five.
var ErrUnknownStatisticsRange = errors.New("unknown statistics range")

// GetCallStatisticsQuery asks for the statistics of one range, for every system or for
// one. The offset is the administrator's own distance from UTC in minutes, east
// positive, so "today" and the hour of the day mean what the administrator's clock says.
type GetCallStatisticsQuery struct {
	Range            string
	SystemRef        uint
	UTCOffsetMinutes int
}

// StatisticsHour is one whole hour of the range.
type StatisticsHour struct {
	Hour  time.Time
	Count uint64
}

// StatisticsTalkgroup is one talkgroup's share of the range.
type StatisticsTalkgroup struct {
	SystemRef    uint
	TalkgroupRef uint
	Label        string
	Count        uint64
}

// StatisticsCell is one weekday and hour of the map, with the talkgroup that was busiest in it.
type StatisticsCell struct {
	Count           uint64
	TopSystemRef    uint
	TopTalkgroupRef uint
	TopLabel        string
	TopCount        uint64
}

// CallStatistics is the whole answer.
type CallStatistics struct {
	Range     string
	SystemRef uint
	From      time.Time
	To        time.Time

	Total         uint64
	PreviousTotal uint64

	Hourly []StatisticsHour

	// Usual is the average number of calls at each hour of the administrator's day over
	// the whole days before the range.
	Usual [24]float64

	// PeakHour is the hour of the administrator's day that was busiest in the range, or -1 when it had no calls.
	PeakHour  int
	PeakCount uint64

	Busiest []StatisticsTalkgroup

	// Heatmap is indexed by weekday (Sunday first) and then hour of the administrator's day.
	Heatmap [7][24]StatisticsCell
}

// GetCallStatisticsHandler answers GetCallStatisticsQuery.
type GetCallStatisticsHandler struct {
	statistics ports.CallStatisticsRepository
	clock      ports.Clock
}

// NewGetCallStatisticsHandler builds the read over the tallies and the server's clock.
func NewGetCallStatisticsHandler(statistics ports.CallStatisticsRepository, clock ports.Clock) *GetCallStatisticsHandler {
	return &GetCallStatisticsHandler{statistics: statistics, clock: clock}
}

type talkgroupKey struct {
	system, talkgroup uint
}

// Handle reads the tallies once and cuts every figure of the answer out of them.
func (handler *GetCallStatisticsHandler) Handle(ctx context.Context, query GetCallStatisticsQuery) (CallStatistics, error) {
	offset := query.UTCOffsetMinutes
	if offset < -14*60 {
		offset = -14 * 60
	}

	if offset > 14*60 {
		offset = 14 * 60
	}

	zone := time.FixedZone("", offset*60)
	now := handler.clock.Now()
	local := now.In(zone)
	midnight := time.Date(local.Year(), local.Month(), local.Day(), 0, 0, 0, 0, zone)

	var from, to time.Time

	switch query.Range {
	case StatisticsRangeToday:
		from, to = midnight, now
	case StatisticsRangeYesterday:
		from, to = midnight.AddDate(0, 0, -1), midnight
	case StatisticsRange24Hours, "":
		query.Range = StatisticsRange24Hours
		from, to = now.Truncate(time.Hour).Add(-23*time.Hour), now
	case StatisticsRange7Days:
		from, to = now.Truncate(time.Hour).Add(-(7*24-1)*time.Hour), now
	case StatisticsRange30Days:
		from, to = now.Truncate(time.Hour).Add(-(30*24-1)*time.Hour), now
	default:
		return CallStatistics{}, ErrUnknownStatisticsRange
	}

	// the tallies are whole hours: a range that starts inside an hour starts at that hour
	from = from.Truncate(time.Hour)

	length := to.Sub(from)

	usualFrom := from.Add(-statisticsUsualDays * 24 * time.Hour)
	previousFrom := from.Add(-length)
	heatmapFrom := now.Truncate(time.Hour).Add(-(statisticsHeatmapDays*24 - 1) * time.Hour)

	earliest := usualFrom

	for _, candidate := range []time.Time{previousFrom, heatmapFrom} {
		if candidate.Before(earliest) {
			earliest = candidate
		}
	}

	rows, err := handler.statistics.CountCallsByHourAndTalkgroup(ctx, earliest, now, query.SystemRef)
	if err != nil {
		return CallStatistics{}, err
	}

	result := CallStatistics{
		Range:     query.Range,
		SystemRef: query.SystemRef,
		From:      from,
		To:        to,
		PeakHour:  -1,
	}

	perHour := map[int64]uint64{}
	perTalkgroup := map[talkgroupKey]uint64{}
	labels := map[talkgroupKey]string{}

	var hourOfDay [24]uint64

	var usualTotals [24]uint64

	type cellKey struct {
		weekday, hour int
		talkgroup     talkgroupKey
	}

	cellTalkgroups := map[cellKey]uint64{}

	for _, row := range rows {
		hour := row.Hour
		inDay := hour.In(zone)

		if row.Label != "" {
			labels[talkgroupKey{row.SystemRef, row.TalkgroupRef}] = row.Label
		}

		if !hour.Before(from) && hour.Before(to) {
			result.Total += row.Count
			perHour[hour.Unix()] += row.Count
			perTalkgroup[talkgroupKey{row.SystemRef, row.TalkgroupRef}] += row.Count
			hourOfDay[inDay.Hour()] += row.Count
		}

		if !hour.Before(previousFrom) && hour.Before(from) {
			result.PreviousTotal += row.Count
		}

		if !hour.Before(usualFrom) && hour.Before(from) {
			usualTotals[inDay.Hour()] += row.Count
		}

		if !hour.Before(heatmapFrom) && hour.Before(now) {
			cell := &result.Heatmap[int(inDay.Weekday())][inDay.Hour()]
			cell.Count += row.Count

			key := cellKey{int(inDay.Weekday()), inDay.Hour(), talkgroupKey{row.SystemRef, row.TalkgroupRef}}
			cellTalkgroups[key] += row.Count
		}
	}

	for index := range usualTotals {
		result.Usual[index] = float64(usualTotals[index]) / statisticsUsualDays
	}

	for hour := from; hour.Before(to); hour = hour.Add(time.Hour) {
		result.Hourly = append(result.Hourly, StatisticsHour{Hour: hour, Count: perHour[hour.Unix()]})
	}

	for index, total := range hourOfDay {
		if total > result.PeakCount {
			result.PeakCount = total
			result.PeakHour = index
		}
	}

	for key, count := range cellTalkgroups {
		cell := &result.Heatmap[key.weekday][key.hour]

		better := count > cell.TopCount ||
			(count == cell.TopCount && (key.talkgroup.system < cell.TopSystemRef ||
				(key.talkgroup.system == cell.TopSystemRef && key.talkgroup.talkgroup < cell.TopTalkgroupRef)))

		if better {
			cell.TopCount = count
			cell.TopSystemRef = key.talkgroup.system
			cell.TopTalkgroupRef = key.talkgroup.talkgroup
			cell.TopLabel = labels[key.talkgroup]
		}
	}

	for key, count := range perTalkgroup {
		result.Busiest = append(result.Busiest, StatisticsTalkgroup{SystemRef: key.system, TalkgroupRef: key.talkgroup, Label: labels[key], Count: count})
	}

	sort.Slice(result.Busiest, func(i, j int) bool {
		a, b := result.Busiest[i], result.Busiest[j]

		if a.Count != b.Count {
			return a.Count > b.Count
		}

		if a.SystemRef != b.SystemRef {
			return a.SystemRef < b.SystemRef
		}

		return a.TalkgroupRef < b.TalkgroupRef
	})

	if len(result.Busiest) > StatisticsBusiestLimit {
		result.Busiest = result.Busiest[:StatisticsBusiestLimit]
	}

	return result, nil
}
