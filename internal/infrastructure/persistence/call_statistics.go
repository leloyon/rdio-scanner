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

package persistence

import (
	"context"
	"database/sql"
	"time"

	"rdio-scanner/internal/application/ports"
)

var _ ports.CallStatisticsRepository = (*Calls)(nil)

// CountCallsByHourAndTalkgroup counts the recorded calls between two instants per whole
// hour and talkgroup. Calls still held back are left out, as in every other tally.
func (calls *Calls) CountCallsByHourAndTalkgroup(ctx context.Context, from, to time.Time, systemRef uint) ([]ports.CallHourTalkgroupCount, error) {
	bucket := hourBucketExpression(calls.dialect, `c."timestamp"`)

	query := `SELECT ` + bucket + ` AS "bucket", s."systemRef", t."talkgroupRef", t."label", t."name", s."label", COUNT(*) ` + callHistoryFrom +
		` WHERE d."callId" IS NULL AND c."timestamp" >= ? AND c."timestamp" < ?`

	args := []any{millisOf(from), millisOf(to)}

	if systemRef != 0 {
		query += ` AND s."systemRef" = ?`

		args = append(args, systemRef)
	}

	query += ` GROUP BY "bucket", s."systemRef", t."talkgroupRef", t."label", t."name", s."label" ORDER BY "bucket" ASC, s."systemRef" ASC, t."talkgroupRef" ASC`

	rows, err := calls.query(ctx, query, args...)
	if err != nil {
		return nil, statementError(historySection, "statisticscalls", err, query)
	}

	defer rows.Close()

	counts := []ports.CallHourTalkgroupCount{}

	for rows.Next() {
		var (
			index        int64
			system       int64
			talkgroupRef int64
			label        sql.NullString
			name         sql.NullString
			systemLabel  sql.NullString
			count        int64
		)

		if err := rows.Scan(&index, &system, &talkgroupRef, &label, &name, &systemLabel, &count); err != nil {
			return nil, operationError(historySection, "statisticscalls", err)
		}

		counts = append(counts, ports.CallHourTalkgroupCount{
			Hour:         hourOfBucket(index),
			SystemRef:    uint(clampNonNegative(system)),
			TalkgroupRef: uint(clampNonNegative(talkgroupRef)),
			Label:        label.String,
			Name:         name.String,
			SystemLabel:  systemLabel.String,
			Count:        clampNonNegative(count),
		})
	}

	if err := rows.Err(); err != nil {
		return nil, operationError(historySection, "statisticscalls", err)
	}

	return counts, nil
}
