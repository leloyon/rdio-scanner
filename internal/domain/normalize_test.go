package domain

import "testing"

func TestEffectiveAudioMode(t *testing.T) {
	const (
		off   = AudioConversionDisabled
		plain = AudioConversionEnabled
		norm  = AudioConversionEnabledNorm
		loud  = AudioConversionEnabledLoudNorm
	)

	cases := []struct {
		name   string
		global uint
		list   string
		sys    uint
		tg     uint
		want   uint
	}{
		{"empty list keeps global", plain, "", 1, 101, plain},
		{"blank list keeps global", plain, "  \n ", 1, 101, plain},
		{"listed talkgroup normalized", plain, "1:101", 1, 101, norm},
		{"unlisted talkgroup unchanged", plain, "1:101", 1, 102, plain},
		{"other system unchanged", plain, "1:101", 2, 101, plain},
		{"loud suffix", plain, "1:101:loud", 1, 101, loud},
		{"loud suffix case-insensitive", plain, "1:101:LOUD", 1, 101, loud},
		{"bad suffix ignored", plain, "1:101:quiet", 1, 101, plain},
		{"disabled: listed talkgroup normalized", off, "1:101", 1, 101, norm},
		{"disabled: listed talkgroup loud", off, "1:101:loud", 1, 101, loud},
		{"disabled: unlisted talkgroup untouched", off, "1:101", 1, 102, off},
		{"disabled: other system untouched", off, "1:101", 2, 101, off},
		{"disabled: system wildcard", off, "1:*", 1, 5, norm},
		{"disabled: empty list untouched", off, "", 1, 101, off},
		{"separators", plain, "9:9, 1:101;2:2\n3:3\t4:4", 1, 101, norm},
		{"later separator entries", plain, "9:9, 1:5;2:2\n3:3 4:4", 4, 4, norm},
		{"system wildcard", plain, "1:*", 1, 777, norm},
		{"system wildcard other system", plain, "1:*", 2, 777, plain},
		{"exact beats wildcard", plain, "1:*, 1:101:loud", 1, 101, loud},
		{"exact beats wildcard (other order)", plain, "1:101:loud, 1:*", 1, 101, loud},
		{"wildcard loud", plain, "1:*:loud", 1, 5, loud},
		{"all word wildcard", plain, "1:ALL", 1, 5, norm},
		{"global norm overridden by loud entry", norm, "1:101:loud", 1, 101, loud},
		{"global loud overridden by plain entry", loud, "1:101", 1, 101, norm},
		{"garbage ignored", plain, "abc, 1:, :2, 1:x, 1:2:3:4, 1", 1, 2, plain},
		{"huge number ignored", plain, "99999999999:1", 1, 1, plain},
	}

	for _, c := range cases {
		if got := EffectiveAudioMode(c.global, c.list, c.sys, c.tg); got != c.want {
			t.Errorf("%s: got %d, want %d", c.name, got, c.want)
		}
	}
}
