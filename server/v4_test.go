package main

import "testing"

func TestPhantomOnlyUnnamed(t *testing.T) {
	if !talkgroupIsPhantom(&Talkgroup{Id: 12582922, Label: "12582922", Name: "12582922"}) {
		t.Fatal("unnamed big id should be phantom")
	}
	if !talkgroupIsPhantom(&Talkgroup{Id: 27, Label: "27"}) {
		t.Fatal("unnamed small id should be phantom")
	}
	if talkgroupIsPhantom(&Talkgroup{Id: 27, Label: "JAC Fire", Name: "Jackson Fire"}) {
		t.Fatal("named talkgroup must never be pruned")
	}
	if talkgroupIsPhantom(&Talkgroup{Id: 4501, Label: "4501"}) {
		t.Fatal("normal-range id is not phantom")
	}
	if !talkgroupIsUnnamed(&Talkgroup{Id: 4501, Label: "4501"}) {
		t.Fatal("4501 is unnamed")
	}
}

func TestDuplicateLongestWins(t *testing.T) {
	row := func(id uint, size int, src uint) []duplicateRow {
		return []duplicateRow{{id, size, "audio/x-wav", src}}
	}
	const wav = "audio/x-wav"
	// same radio, new copy longer: replaces, whatever the sizes
	if a, ids := decideDuplicate(200000, wav, 7, row(1, 20000, 7)); a != DuplicateReplace || len(ids) != 1 || ids[0] != 1 {
		t.Fatal(a, ids)
	}
	// same radio, new copy shorter or equal: rejected
	if a, _ := decideDuplicate(20000, wav, 7, row(1, 200000, 7)); a != DuplicateReject {
		t.Fatal(a)
	}
	if a, _ := decideDuplicate(96000, wav, 7, row(1, 96000, 7)); a != DuplicateReject {
		t.Fatal(a)
	}
	// different radios are different calls
	if a, _ := decideDuplicate(96000, wav, 7, row(1, 96000, 8)); a != DuplicateNone {
		t.Fatal(a)
	}
	// unknown radio: similar sizes are copies, very different sizes are not
	if a, _ := decideDuplicate(90000, wav, 0, row(1, 96000, 7)); a != DuplicateReject {
		t.Fatal(a)
	}
	if a, _ := decideDuplicate(200000, wav, 0, row(1, 20000, 7)); a != DuplicateNone {
		t.Fatal(a)
	}
	// different audio formats stay apart
	if a, _ := decideDuplicate(96000, "audio/mpeg", 7, row(1, 96000, 7)); a != DuplicateNone {
		t.Fatal(a)
	}
	// a longer copy already stored wins over a shorter one that would be replaced
	two := []duplicateRow{{1, 20000, wav, 7}, {2, 300000, wav, 7}}
	if a, _ := decideDuplicate(200000, wav, 7, two); a != DuplicateReject {
		t.Fatal(a)
	}
	if sourceID(uint(5)) != 5 || sourceID(nil) != 0 || sourceID(float64(7)) != 7 {
		t.Fatal("sourceID")
	}
}
