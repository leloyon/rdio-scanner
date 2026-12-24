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

package domain

import (
	"strconv"
	"strings"
	"unicode"
)

// EffectiveAudioMode returns the audio conversion mode to use for one call: the global
// mode, unless the call's system and talkgroup are listed in the "Normalize Talkgroups"
// option (a Lel Edition option).
//
// The list names the talkgroups whose new calls are converted and normalized whatever
// the global Audio Conversion choice is, Disabled included: with conversion disabled, only
// the listed talkgroups are converted and the others are left untouched. Entries are
// separated by commas, semicolons, spaces or new lines, and are written with the system
// and talkgroup references:
//
//	1:101         talkgroup 101 of system 1, standard normalization
//	1:101:loud    same, loud normalization
//	1:*  or 1:all   every talkgroup of system 1 (an exact talkgroup entry wins over this)
//
// Invalid entries are ignored.
func EffectiveAudioMode(global uint, list string, systemRef, talkgroupRef uint) uint {
	if strings.TrimSpace(list) == "" {
		return global
	}

	var (
		systemMode uint
		haveSystem bool
	)

	entries := strings.FieldsFunc(list, func(r rune) bool {
		return r == ',' || r == ';' || unicode.IsSpace(r)
	})

	for _, entry := range entries {
		parts := strings.Split(entry, ":")
		if len(parts) < 2 || len(parts) > 3 {
			continue
		}

		system, err := strconv.ParseUint(parts[0], 10, 32)
		if err != nil || uint(system) != systemRef {
			continue
		}

		mode := AudioConversionEnabledNorm

		if len(parts) == 3 {
			if !strings.EqualFold(parts[2], "loud") {
				continue
			}

			mode = AudioConversionEnabledLoudNorm
		}

		if parts[1] == "*" || strings.EqualFold(parts[1], "all") {
			systemMode, haveSystem = mode, true

			continue
		}

		talkgroup, err := strconv.ParseUint(parts[1], 10, 32)
		if err != nil || uint(talkgroup) != talkgroupRef {
			continue
		}

		return mode
	}

	if haveSystem {
		return systemMode
	}

	return global
}
