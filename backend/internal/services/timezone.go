package services

import (
	"fmt"
	"strings"
	"time"
	_ "time/tzdata"

	"catavor-backend/internal/models"
)

const DefaultStoreTimezone = "Asia/Jakarta"

// NormalizeIANATimezone validates an incoming IANA timezone identifier and falls back to Asia/Jakarta.
func NormalizeIANATimezone(raw string) string {
	clean := strings.TrimSpace(raw)
	if clean == "" || len(clean) > 64 || strings.EqualFold(clean, "local") {
		return DefaultStoreTimezone
	}
	// Accept common uppercase aliases cleanly.
	switch strings.ToUpper(clean) {
	case "WIB":
		return "Asia/Jakarta"
	case "WITA":
		return "Asia/Makassar"
	case "WIT":
		return "Asia/Jayapura"
	case "UTC", "GMT":
		return "UTC"
	}
	if loc, err := time.LoadLocation(clean); err == nil && loc != nil {
		return loc.String()
	}
	return DefaultStoreTimezone
}

// IsValidIANATimezone reports whether raw resolves to an explicit non-Local IANA timezone.
func IsValidIANATimezone(raw string) bool {
	clean := strings.TrimSpace(raw)
	if clean == "" || len(clean) > 64 || strings.EqualFold(clean, "local") {
		return false
	}
	upper := strings.ToUpper(clean)
	if upper == "WIB" || upper == "WITA" || upper == "WIT" || upper == "UTC" || upper == "GMT" {
		return true
	}
	loc, err := time.LoadLocation(clean)
	return err == nil && loc != nil
}

// ResolveLocationByIANA loads a *time.Location from an IANA string, defaulting safely to Asia/Jakarta.
func ResolveLocationByIANA(tz string) (*time.Location, string) {
	norm := NormalizeIANATimezone(tz)
	if loc, err := time.LoadLocation(norm); err == nil && loc != nil {
		return loc, norm
	}
	return analyticsWibLoc, DefaultStoreTimezone
}

// ResolveStoreLocation returns the store's reporting *time.Location and canonical IANA name.
func ResolveStoreLocation(store *models.Store) (*time.Location, string) {
	if store == nil {
		return ResolveLocationByIANA(DefaultStoreTimezone)
	}
	candidate := strings.TrimSpace(store.Timezone)
	if candidate == "" {
		candidate = strings.TrimSpace(store.RegistrationTimezone)
	}
	return ResolveLocationByIANA(candidate)
}

// StoreNow returns current wall-clock time in the store's reporting timezone.
func StoreNow(store *models.Store) time.Time {
	loc, _ := ResolveStoreLocation(store)
	return time.Now().In(loc)
}

// FormatUTCOffset formats a fixed offset in seconds as UTC+07:00 / UTC-05:00 / UTC.
func FormatUTCOffset(offsetSec int) string {
	if offsetSec == 0 {
		return "UTC"
	}
	sign := "+"
	absSec := offsetSec
	if absSec < 0 {
		sign = "-"
		absSec = -absSec
	}
	hours := absSec / 3600
	mins := (absSec % 3600) / 60
	return fmt.Sprintf("UTC%s%02d:%02d", sign, hours, mins)
}

// TimezoneShortLabel produces a concise human-readable timezone code (e.g. WIB, WITA, WIT, JST, UTC+8).
func TimezoneShortLabel(tz string, ref ...time.Time) string {
	loc, norm := ResolveLocationByIANA(tz)
	switch norm {
	case "Asia/Jakarta", "Asia/Pontianak":
		return "WIB"
	case "Asia/Makassar", "Asia/Ujung_Pandang":
		return "WITA"
	case "Asia/Jayapura":
		return "WIT"
	case "UTC", "Etc/UTC":
		return "UTC"
	}

	at := time.Now()
	if len(ref) > 0 && !ref[0].IsZero() {
		at = ref[0]
	}
	localT := at.In(loc)
	abbr, offsetSec := localT.Zone()
	trimmedAbbr := strings.TrimSpace(abbr)
	if trimmedAbbr != "" && !strings.HasPrefix(trimmedAbbr, "+") && !strings.HasPrefix(trimmedAbbr, "-") {
		return trimmedAbbr
	}
	if offsetSec%3600 == 0 {
		sign := "+"
		if offsetSec < 0 {
			sign = "-"
			offsetSec = -offsetSec
		}
		return fmt.Sprintf("UTC%s%d", sign, offsetSec/3600)
	}
	return FormatUTCOffset(offsetSec)
}

// FormatTimestampInTimezone formats t inside tz with its short timezone code.
func FormatTimestampInTimezone(t time.Time, tz string, layout string) string {
	if t.IsZero() {
		return "-"
	}
	loc, norm := ResolveLocationByIANA(tz)
	localT := t.In(loc)
	label := TimezoneShortLabel(norm, localT)
	return fmt.Sprintf("%s %s", localT.Format(layout), label)
}

var indonesianMonths = [...]string{
	"", "Januari", "Februari", "Maret", "April", "Mei", "Juni",
	"Juli", "Agustus", "September", "Oktober", "November", "Desember",
}

// NowWIB returns the current wall-clock time in Asia/Jakarta (WIB, UTC+7).
func NowWIB() time.Time {
	loc, _ := ResolveLocationByIANA(DefaultStoreTimezone)
	return time.Now().In(loc)
}

// FormatWIB formats t in Asia/Jakarta (WIB, UTC+7) using the supplied Go layout.
func FormatWIB(t time.Time, layout string) string {
	if t.IsZero() {
		return "-"
	}
	loc, _ := ResolveLocationByIANA(DefaultStoreTimezone)
	return t.In(loc).Format(layout)
}

// FormatIndonesianDate formats a timestamp as "02 Januari 2006" in the given IANA timezone (default WIB).
func FormatIndonesianDate(t time.Time, tz string) string {
	if t.IsZero() {
		return "-"
	}
	loc, _ := ResolveLocationByIANA(tz)
	localT := t.In(loc)
	monthName := indonesianMonths[int(localT.Month())]
	return fmt.Sprintf("%02d %s %04d", localT.Day(), monthName, localT.Year())
}

// FormatIndonesianDateTime formats a timestamp as "02 Januari 2006, 15:04 WIB" in the given IANA timezone (default WIB).
func FormatIndonesianDateTime(t time.Time, tz string) string {
	if t.IsZero() {
		return "-"
	}
	loc, norm := ResolveLocationByIANA(tz)
	localT := t.In(loc)
	monthName := indonesianMonths[int(localT.Month())]
	label := TimezoneShortLabel(norm, localT)
	return fmt.Sprintf("%02d %s %04d, %02d:%02d %s", localT.Day(), monthName, localT.Year(), localT.Hour(), localT.Minute(), label)
}
