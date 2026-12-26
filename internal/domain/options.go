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
	"crypto/rand"
	"math/big"
	"time"
)

// Audio conversion modes, shared with the administrator configuration payload.
const (
	AudioConversionDisabled        uint = 0
	AudioConversionEnabled         uint = 1
	AudioConversionEnabledNorm     uint = 2
	AudioConversionEnabledLoudNorm uint = 3
)

// DefaultAdminPassword is the initial administrator password; a server still using it
// reports that the password needs changing.
const DefaultAdminPassword = "rdio-scanner"

// DuplicateDetectionWindowMs is the default for how close two calls on the same system,
// talkgroup and site must be to count as duplicates. The Lel Edition keeps the
// `duplicateDetectionTimeFrame` option that tunes it; a value of zero falls back to this.
const DuplicateDetectionWindowMs = 500

// DefaultBlankAudioSize is the default blank-audio threshold in bytes: a recording smaller
// than this holds no speech worth keeping.
const DefaultBlankAudioSize = 3584

// SecretLength is the length of the signing secret persisted in the options table.
const SecretLength = 256

const secretAlphabet = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!#$%&"

// Options holds the server-wide business settings and their defaults.
type Options struct {
	AudioConversion uint
	AutoPopulate    bool

	// AutoPopulateOverwrite lets an incoming call rename a talkgroup that already carries a
	// label or name of its own. Off, a call only fills in the placeholders auto-populate wrote.
	AutoPopulateOverwrite bool

	Branding                  string
	DisableDuplicateDetection bool

	// DuplicateDetectionTimeFrame is the duplicate window in milliseconds.
	DuplicateDetectionTimeFrame uint

	// DuplicateBlankAudioSize is the size in bytes under which a received recording is
	// rejected as blank. Zero turns the check off.
	DuplicateBlankAudioSize uint

	Email       string
	KeypadBeeps string
	MaxClients  uint
	PruneDays   uint

	// NormalizeTalkgroups lists the talkgroups whose calls are converted and normalized
	// whatever the global audio conversion is (see EffectiveAudioMode).
	NormalizeTalkgroups string

	// PublicStatistics offers the statistics page to every listener, on a STATS button of the listener
	// page, instead of the administrator alone.
	PublicStatistics bool

	ShowListenersCount bool
	SortTalkgroups     bool

	// Time12hFormat shows the listener page's clock and call times as 12-hour AM/PM time; off follows
	// the browser's own locale.
	Time12hFormat bool

	// AdminPasswordHash is the bcrypt hash produced outside the domain; the domain
	// only stores and reports it.
	AdminPasswordHash       string
	AdminPasswordNeedChange bool

	// Secret signs administrator session tokens.
	Secret string
}

// DefaultOptions returns the option values a fresh server starts with.
func DefaultOptions() Options {
	return Options{
		AudioConversion:           AudioConversionEnabled,
		AutoPopulate:              true,
		DisableDuplicateDetection: false,

		DuplicateDetectionTimeFrame: DuplicateDetectionWindowMs,
		DuplicateBlankAudioSize:     DefaultBlankAudioSize,

		KeypadBeeps:        "uniden",
		MaxClients:         200,
		PruneDays:          7,
		ShowListenersCount: false,
		SortTalkgroups:     false,

		AdminPasswordNeedChange: true,
	}
}

// AcceptSecret takes the signing secret a stored configuration holds.
//
// A secret is a secret only at the length the server signs with: a value of any other length — the
// short string a legacy database actually holds, or the empty string one a server that has never saved
// its configuration holds — cannot sign a token, so it is not taken and the options keep what they had.
func (options Options) AcceptSecret(value string) Options {
	if len(value) != SecretLength {
		return options
	}

	options.Secret = value

	return options
}

// WithSigningSecret gives the options a secret they can sign sessions with, making a
// fresh one when they hold nothing usable. The second result says a secret was made,
// so the caller knows to put the new one on record: a secret that lives only in this
// process dies with every token issued under it at the next start.
func (options Options) WithSigningSecret() (Options, bool) {
	if len(options.Secret) == SecretLength {
		return options, false
	}

	options.Secret = GenerateSecret(SecretLength)

	return options, true
}

// ApplyMap merges an administrator configuration payload into the options. Absent or
// wrongly typed keys fall back to the defaults, except the free-text branding and
// email which keep their current value, matching the legacy server key by key.
func (options Options) ApplyMap(m map[string]any) Options {
	if v, ok := m["audioConversion"].(float64); ok {
		options.AudioConversion = uint(v)
	} else {
		// Legacy quirk: the default branch assigns the audio-conversion default to
		// MaxClients. Reproduced for configuration round-trip parity.
		options.MaxClients = uint(AudioConversionEnabled)
	}

	if v, ok := m["autoPopulate"].(bool); ok {
		options.AutoPopulate = v
	} else {
		options.AutoPopulate = true
	}

	if v, ok := m["autoPopulateOverwrite"].(bool); ok {
		options.AutoPopulateOverwrite = v
	} else {
		options.AutoPopulateOverwrite = false
	}

	if v, ok := m["branding"].(string); ok {
		options.Branding = v
	}

	// Retired legacy option: the old boolean flag maps onto the conversion modes.
	if v, ok := m["disableAudioConversion"].(bool); ok {
		if v {
			options.AudioConversion = AudioConversionEnabledNorm
		} else {
			options.AudioConversion = AudioConversionDisabled
		}
	}

	if v, ok := m["disableDuplicateDetection"].(bool); ok {
		options.DisableDuplicateDetection = v
	} else {
		options.DisableDuplicateDetection = false
	}

	if v, ok := m["duplicateDetectionTimeFrame"].(float64); ok {
		options.DuplicateDetectionTimeFrame = uint(v)
	} else {
		options.DuplicateDetectionTimeFrame = DuplicateDetectionWindowMs
	}

	if v, ok := m["duplicateBlankAudioSize"].(float64); ok {
		options.DuplicateBlankAudioSize = uint(v)
	} else {
		options.DuplicateBlankAudioSize = DefaultBlankAudioSize
	}

	if v, ok := m["email"].(string); ok {
		options.Email = v
	}

	if v, ok := m["keypadBeeps"].(string); ok {
		options.KeypadBeeps = v
	} else {
		options.KeypadBeeps = "uniden"
	}

	if v, ok := m["maxClients"].(float64); ok {
		options.MaxClients = uint(v)
	} else {
		options.MaxClients = 200
	}

	if v, ok := m["normalizeTalkgroups"].(string); ok {
		options.NormalizeTalkgroups = v
	}

	if v, ok := m["pruneDays"].(float64); ok {
		options.PruneDays = uint(v)
	} else {
		options.PruneDays = 7
	}

	if v, ok := m["publicStatistics"].(bool); ok {
		options.PublicStatistics = v
	} else {
		options.PublicStatistics = false
	}

	if v, ok := m["showListenersCount"].(bool); ok {
		options.ShowListenersCount = v
	} else {
		options.ShowListenersCount = false
	}

	if v, ok := m["time12hFormat"].(bool); ok {
		options.Time12hFormat = v
	} else {
		options.Time12hFormat = false
	}

	if v, ok := m["sortTalkgroups"].(bool); ok {
		options.SortTalkgroups = v
	} else {
		options.SortTalkgroups = false
	}

	return options
}

// DuplicateDetectionWindow is how close two calls must be to count as duplicates; a
// zero window means detection is disabled. The window is the configured time frame,
// or the default when none is set.
func (options Options) DuplicateDetectionWindow() time.Duration {
	if options.DisableDuplicateDetection {
		return 0
	}

	if options.DuplicateDetectionTimeFrame == 0 {
		return time.Duration(DuplicateDetectionWindowMs) * time.Millisecond
	}

	return time.Duration(options.DuplicateDetectionTimeFrame) * time.Millisecond
}

// PruneBefore is the instant before which calls and logs are old enough to be pruned.
func (options Options) PruneBefore(now time.Time) time.Time {
	return now.Add(-time.Duration(options.PruneDays) * 24 * time.Hour)
}

// GenerateSecret builds a new signing secret. The picks come from crypto/rand
// because a clock-seeded generator lets anyone who knows roughly when the
// server started reproduce its secret. A failed entropy read panics, following
// crypto/rand.Read: a server that cannot make a signing secret must not fall
// back to a weak one, and must not do so in silence.
func GenerateSecret(n int) string {
	secret := make([]rune, n)
	alphabet := []rune(secretAlphabet)

	span := big.NewInt(int64(len(alphabet)))

	for i := range secret {
		pick, err := rand.Int(rand.Reader, span)
		if err != nil {
			panic("domain: generating the signing secret: " + err.Error())
		}

		secret[i] = alphabet[pick.Int64()]
	}

	return string(secret)
}
