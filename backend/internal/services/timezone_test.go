package services

import (
	"testing"
	"time"

	"catavor-backend/internal/models"
)

func TestNormalizeAndResolveTimezone(t *testing.T) {
	if got := NormalizeIANATimezone(""); got != DefaultStoreTimezone {
		t.Fatalf("empty tz = %q, want %q", got, DefaultStoreTimezone)
	}
	if got := NormalizeIANATimezone("Local"); got != DefaultStoreTimezone {
		t.Fatalf("Local tz = %q, want %q", got, DefaultStoreTimezone)
	}
	if got := NormalizeIANATimezone("invalid/zone_xx"); got != DefaultStoreTimezone {
		t.Fatalf("invalid tz = %q, want %q", got, DefaultStoreTimezone)
	}
	if got := NormalizeIANATimezone("Asia/Makassar"); got != "Asia/Makassar" {
		t.Fatalf("Makassar tz = %q, want Asia/Makassar", got)
	}
	if got := NormalizeIANATimezone("Asia/Tokyo"); got != "Asia/Tokyo" {
		t.Fatalf("Tokyo tz = %q, want Asia/Tokyo", got)
	}
	if got := NormalizeIANATimezone("WITA"); got != "Asia/Makassar" {
		t.Fatalf("WITA alias = %q, want Asia/Makassar", got)
	}

	locWita, normWita := ResolveStoreLocation(&models.Store{
		Timezone:             "",
		RegistrationTimezone: "Asia/Makassar",
	})
	if normWita != "Asia/Makassar" || locWita == nil {
		t.Fatalf("fallback to RegistrationTimezone failed: norm=%q loc=%v", normWita, locWita)
	}

	locWit, normWit := ResolveStoreLocation(&models.Store{
		Timezone:             "Asia/Jayapura",
		RegistrationTimezone: "Asia/Jakarta",
	})
	if normWit != "Asia/Jayapura" || locWit == nil {
		t.Fatalf("explicit Timezone override failed: norm=%q loc=%v", normWit, locWit)
	}
}

func TestTimezoneShortLabelsAndConversion(t *testing.T) {
	sampleUTC := time.Date(2026, 12, 3, 16, 30, 0, 0, time.UTC)

	if lbl := TimezoneShortLabel("Asia/Jakarta", sampleUTC); lbl != "WIB" {
		t.Fatalf("Jakarta label = %q, want WIB", lbl)
	}
	if lbl := TimezoneShortLabel("Asia/Makassar", sampleUTC); lbl != "WITA" {
		t.Fatalf("Makassar label = %q, want WITA", lbl)
	}
	if lbl := TimezoneShortLabel("Asia/Jayapura", sampleUTC); lbl != "WIT" {
		t.Fatalf("Jayapura label = %q, want WIT", lbl)
	}
	if lbl := TimezoneShortLabel("Asia/Tokyo", sampleUTC); lbl != "JST" {
		t.Fatalf("Tokyo label = %q, want JST", lbl)
	}

	// Verify day rollover differs cleanly between WIB (+7 -> Dec 3 23:30) and WIT (+9 -> Dec 4 01:30).
	locWib, _ := ResolveLocationByIANA("Asia/Jakarta")
	locWit, _ := ResolveLocationByIANA("Asia/Jayapura")
	if got := sampleUTC.In(locWib).Format("2006-01-02 15"); got != "2026-12-03 23" {
		t.Fatalf("WIB date/hour = %q, want 2026-12-03 23", got)
	}
	if got := sampleUTC.In(locWit).Format("2006-01-02 15"); got != "2026-12-04 01" {
		t.Fatalf("WIT date/hour = %q, want 2026-12-04 01", got)
	}
}
