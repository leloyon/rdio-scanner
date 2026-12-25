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

package application_test

import (
	"context"
	"errors"
	"testing"
	"time"

	"rdio-scanner/internal/application"
	"rdio-scanner/internal/application/fakes"
	"rdio-scanner/internal/application/ports"
)

func statisticsRow(hour time.Time, system, talkgroup uint, count uint64) ports.CallHourTalkgroupCount {
	return ports.CallHourTalkgroupCount{Hour: hour, SystemRef: system, TalkgroupRef: talkgroup, Count: count}
}

func TestStatisticsCountsTheRangeAndThePeriodBeforeIt(t *testing.T) {
	now := time.Date(2026, 12, 10, 15, 30, 0, 0, time.UTC)

	repo := &fakes.CallStatistics{Rows: []ports.CallHourTalkgroupCount{
		statisticsRow(time.Date(2026, 12, 10, 14, 0, 0, 0, time.UTC), 1, 100, 4),
		statisticsRow(time.Date(2026, 12, 10, 14, 0, 0, 0, time.UTC), 1, 200, 1),
		statisticsRow(time.Date(2026, 12, 10, 9, 0, 0, 0, time.UTC), 1, 100, 2),
		// the day before: the 24h range's previous period
		statisticsRow(time.Date(2026, 12, 9, 12, 0, 0, 0, time.UTC), 1, 100, 6),
	}}

	handler := application.NewGetCallStatisticsHandler(repo, fakes.NewClock(now))

	got, err := handler.Handle(context.Background(), application.GetCallStatisticsQuery{Range: "24h"})
	if err != nil {
		t.Fatal(err)
	}

	if got.Total != 7 {
		t.Errorf("total = %d, want 7", got.Total)
	}

	if got.PreviousTotal != 6 {
		t.Errorf("previous total = %d, want 6", got.PreviousTotal)
	}

	if len(got.Hourly) != 24 {
		t.Fatalf("hourly has %d hours, want 24", len(got.Hourly))
	}

	if got.PeakHour != 14 || got.PeakCount != 5 {
		t.Errorf("peak = %d with %d, want 14 with 5", got.PeakHour, got.PeakCount)
	}

	if len(got.Busiest) != 2 || got.Busiest[0].TalkgroupRef != 100 || got.Busiest[0].Count != 6 {
		t.Errorf("busiest = %+v, want talkgroup 100 first with 6", got.Busiest)
	}
}

func TestStatisticsTodayFollowsTheAdministratorsClock(t *testing.T) {
	// 02:30 UTC on the 10th is 21:30 on the 9th at UTC-5
	now := time.Date(2026, 12, 10, 2, 30, 0, 0, time.UTC)

	repo := &fakes.CallStatistics{Rows: []ports.CallHourTalkgroupCount{
		statisticsRow(time.Date(2026, 12, 9, 6, 0, 0, 0, time.UTC), 1, 100, 3),  // 01:00 on the 9th, local
		statisticsRow(time.Date(2026, 12, 10, 1, 0, 0, 0, time.UTC), 1, 100, 5), // 20:00 on the 9th, local
		statisticsRow(time.Date(2026, 12, 9, 4, 0, 0, 0, time.UTC), 1, 100, 9),  // 23:00 on the 8th, local
	}}

	handler := application.NewGetCallStatisticsHandler(repo, fakes.NewClock(now))

	got, err := handler.Handle(context.Background(), application.GetCallStatisticsQuery{Range: "today", UTCOffsetMinutes: -300})
	if err != nil {
		t.Fatal(err)
	}

	if got.Total != 8 {
		t.Errorf("total = %d, want 8", got.Total)
	}

	if got.PreviousTotal != 9 {
		t.Errorf("previous total = %d, want 9", got.PreviousTotal)
	}

	if got.PeakHour != 20 {
		t.Errorf("peak hour = %d, want 20", got.PeakHour)
	}
}

func TestStatisticsUsualHourAveragesTheWeekBefore(t *testing.T) {
	now := time.Date(2026, 12, 10, 15, 0, 0, 0, time.UTC)

	repo := &fakes.CallStatistics{Rows: []ports.CallHourTalkgroupCount{
		statisticsRow(time.Date(2026, 12, 5, 8, 0, 0, 0, time.UTC), 1, 100, 7),
		statisticsRow(time.Date(2026, 12, 6, 8, 0, 0, 0, time.UTC), 1, 100, 14),
	}}

	got, err := application.NewGetCallStatisticsHandler(repo, fakes.NewClock(now)).
		Handle(context.Background(), application.GetCallStatisticsQuery{Range: "24h"})
	if err != nil {
		t.Fatal(err)
	}

	if got.Usual[8] != 3 {
		t.Errorf("usual at 08 = %v, want 3", got.Usual[8])
	}

	if got.Total != 0 || got.PeakHour != -1 {
		t.Errorf("an empty range answered total %d peak %d", got.Total, got.PeakHour)
	}
}

func TestStatisticsHeatmapNamesTheBusiestTalkgroupOfEachCell(t *testing.T) {
	now := time.Date(2026, 12, 10, 15, 0, 0, 0, time.UTC) // a Thursday

	repo := &fakes.CallStatistics{Rows: []ports.CallHourTalkgroupCount{
		statisticsRow(time.Date(2026, 12, 8, 10, 0, 0, 0, time.UTC), 1, 100, 2), // Tuesday
		func() ports.CallHourTalkgroupCount {
			row := statisticsRow(time.Date(2026, 12, 8, 10, 0, 0, 0, time.UTC), 1, 300, 5)
			row.Name, row.SystemLabel = "Police", "Marcs"

			return row
		}(),
	}}

	got, err := application.NewGetCallStatisticsHandler(repo, fakes.NewClock(now)).
		Handle(context.Background(), application.GetCallStatisticsQuery{Range: "30d"})
	if err != nil {
		t.Fatal(err)
	}

	if got.Heatmap[int(time.Tuesday)][10] != 7 {
		t.Errorf("cell count = %d, want 7", got.Heatmap[int(time.Tuesday)][10])
	}

	top := got.HeatTop[int(time.Tuesday)][10]

	if len(top) != 2 || top[0].TalkgroupRef != 300 || top[0].Count != 5 || top[0].Name != "Police" || top[0].SystemLabel != "Marcs" {
		t.Errorf("cell top = %+v, want talkgroup 300 (Police, Marcs) first with 5, then 100", top)
	}

	if got.HeatDates[int(time.Tuesday)] != "2026-12-08" || got.TodayRow != int(time.Thursday) || got.NowHour != 15 {
		t.Errorf("heat dates %v today row %d now hour %d", got.HeatDates, got.TodayRow, got.NowHour)
	}
}

func TestStatisticsPassesTheSystemOnAndRefusesAnUnknownRange(t *testing.T) {
	repo := &fakes.CallStatistics{}
	handler := application.NewGetCallStatisticsHandler(repo, fakes.NewClock(time.Date(2026, 12, 10, 15, 0, 0, 0, time.UTC)))

	if _, err := handler.Handle(context.Background(), application.GetCallStatisticsQuery{Range: "7d", SystemRef: 12}); err != nil {
		t.Fatal(err)
	}

	if len(repo.Asked) != 1 || repo.Asked[0].SystemRef != 12 {
		t.Errorf("the system was not passed on: %+v", repo.Asked)
	}

	if _, err := handler.Handle(context.Background(), application.GetCallStatisticsQuery{Range: "decade"}); !errors.Is(err, application.ErrUnknownStatisticsRange) {
		t.Errorf("an unknown range answered %v", err)
	}
}

func TestStatisticsReportsAFailedRead(t *testing.T) {
	boom := errors.New("boom")
	handler := application.NewGetCallStatisticsHandler(&fakes.CallStatistics{Err: boom}, fakes.NewClock(time.Now()))

	if _, err := handler.Handle(context.Background(), application.GetCallStatisticsQuery{}); !errors.Is(err, boom) {
		t.Errorf("a failed read answered %v", err)
	}
}
