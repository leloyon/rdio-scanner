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

func TestSameTransmission(t *testing.T) {
	if !sameTransmission(4090280, 4090280) || !sameTransmission(0, 4090280) || !sameTransmission(4090280, 0) || !sameTransmission(0, 0) {
		t.Fatal("same or unknown radios must count as the same transmission")
	}
	if sameTransmission(7190774, 7190331) {
		t.Fatal("different radios are different transmissions")
	}
	if sourceID(uint(5)) != 5 || sourceID(nil) != 0 || sourceID(float64(7)) != 7 {
		t.Fatal("sourceID")
	}
}
