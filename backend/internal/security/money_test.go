package security

import (
	"encoding/json"
	"math"
	"strings"
	"testing"
	"time"

	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func TestParseMoneyStringAndPrecision(t *testing.T) {
	cases := []struct {
		in      string
		want    Money
		wantDec string
	}{
		{"0", Money{}, "0.00"},
		{"25000", MoneyFromMinor(2500000), "25000.00"},
		{"25000.5", MoneyFromMinor(2500050), "25000.50"},
		{"25000.50", MoneyFromMinor(2500050), "25000.50"},
		{"199000.99", MoneyFromMinor(19900099), "199000.99"},
		{"199000.995", MoneyFromMinor(19900100), "199001.00"},
		{".75", MoneyFromMinor(75), "0.75"},
		{"-1500.25", MoneyFromMinor(-150025), "-1500.25"},
		{"-0.50", MoneyFromMinor(-50), "-0.50"},
		{" 100000 ", MoneyFromMinor(10000000), "100000.00"},
	}
	for _, tc := range cases {
		got, err := ParseMoneyString(tc.in)
		if err != nil {
			t.Fatalf("ParseMoneyString(%q) unexpected err: %v", tc.in, err)
		}
		if got != tc.want {
			t.Errorf("ParseMoneyString(%q) = %v, want %v", tc.in, got, tc.want)
		}
		if got.FormatDecimal() != tc.wantDec {
			t.Errorf("ParseMoneyString(%q).FormatDecimal() = %q, want %q", tc.in, got.FormatDecimal(), tc.wantDec)
		}
	}

	for _, bad := range []string{"", "   ", "-", ".", "abc", "12.3.4", "1e5", "NaN", "Infinity"} {
		if _, err := ParseMoneyString(bad); err == nil {
			t.Errorf("ParseMoneyString(%q) expected error, got nil", bad)
		}
	}
}

func TestMoneyArithmeticAndFloatDriftEliminated(t *testing.T) {
	a, _ := ParseMoneyString("0.10")
	b, _ := ParseMoneyString("0.20")
	c, _ := ParseMoneyString("0.30")
	if a.Add(b) != c {
		t.Fatalf("0.10 + 0.20 = %s, want 0.30", a.Add(b))
	}

	annual := MoneyFromRupiah(5_000_000)
	credit := annual.Prorate(15*24*time.Hour, 30*24*time.Hour)
	if credit != MoneyFromRupiah(2_500_000) {
		t.Fatalf("50pct Prorate = %s, want 2500000.00", credit)
	}

	rawCredit := MoneyFromRupiah(99_940)
	if rounded := rawCredit.RoundToRupiahStep(100); rounded != MoneyFromRupiah(99_900) {
		t.Errorf("RoundToRupiahStep(99940, 100) = %s, want 99900.00", rounded)
	}
	rawUp := MoneyFromRupiah(99_960)
	if rounded := rawUp.RoundToRupiahStep(100); rounded != MoneyFromRupiah(100_000) {
		t.Errorf("RoundToRupiahStep(99960, 100) = %s, want 100000.00", rounded)
	}

	if neg := MoneyFromMinor(-500); neg.ClampZero() != ZeroMoney() {
		t.Errorf("ClampZero(-500) = %v, want 0", neg.ClampZero())
	}

	if !MoneyFromFloat(math.NaN()).IsZero() || !MoneyFromFloat(math.Inf(1)).IsZero() {
		t.Error("MoneyFromFloat must return 0 for NaN/Inf")
	}
}

func TestMoneyJSONContract(t *testing.T) {
	type dto struct {
		Whole    Money `json:"whole"`
		Decimal  Money `json:"decimal"`
		FromStr  Money `json:"from_str"`
		Nullable Money `json:"nullable"`
	}

	payload := `{"whole":25000,"decimal":25000.50,"from_str":"149999.95","nullable":null}`
	var out dto
	if err := json.Unmarshal([]byte(payload), &out); err != nil {
		t.Fatalf("UnmarshalJSON: %v", err)
	}
	if out.Whole != MoneyFromMinor(2500000) || out.Decimal != MoneyFromMinor(2500050) || out.FromStr != MoneyFromMinor(14999995) || !out.Nullable.IsZero() {
		t.Fatalf("unexpected UnmarshalJSON struct: %+v", out)
	}

	raw, err := json.Marshal(out)
	if err != nil {
		t.Fatalf("MarshalJSON: %v", err)
	}
	got := string(raw)
	if !strings.Contains(got, `"whole":25000`) || !strings.Contains(got, `"decimal":25000.50`) {
		t.Fatalf("unexpected MarshalJSON wire output: %s", got)
	}

	var bad dto
	if err := json.Unmarshal([]byte(`{"whole":true}`), &bad); err == nil {
		t.Error("expected boolean in Money JSON to fail")
	}
}

func TestMoneySQLiteDecimalRoundtripSortingAndAggregation(t *testing.T) {
	db, err := gorm.Open(sqlite.Open("file:money_test?mode=memory&cache=shared"),
		&gorm.Config{Logger: logger.Default.LogMode(logger.Silent)})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}

	type ledgerRow struct {
		ID     uint   `gorm:"primaryKey;autoIncrement"`
		Label  string `gorm:"size:50;not null"`
		Amount Money  `gorm:"type:decimal(15,2);not null"`
	}
	if err := db.AutoMigrate(&ledgerRow{}); err != nil {
		t.Fatalf("automigrate: %v", err)
	}

	seed := []ledgerRow{
		{Label: "besar", Amount: MoneyFromRupiah(150000)},
		{Label: "kecil", Amount: MoneyFromRupiah(9000)},
		{Label: "pecahan", Amount: MoneyFromMinor(2550)},
	}
	for i := range seed {
		if err := db.Create(&seed[i]).Error; err != nil {
			t.Fatalf("seed %s: %v", seed[i].Label, err)
		}
	}

	var sorted []ledgerRow
	if err := db.Order("amount ASC").Find(&sorted).Error; err != nil {
		t.Fatal(err)
	}
	if len(sorted) != 3 || sorted[0].Label != "pecahan" || sorted[1].Label != "kecil" || sorted[2].Label != "besar" {
		t.Fatalf("numeric sort order broken: %+v", sorted)
	}

	var high []ledgerRow
	if err := db.Where("amount >= ?", MoneyFromRupiah(10000)).Find(&high).Error; err != nil {
		t.Fatal(err)
	}
	if len(high) != 1 || high[0].Label != "besar" {
		t.Fatalf("range filter amount >= 10000 returned %+v", high)
	}

	var total Money
	if err := db.Model(&ledgerRow{}).Select("COALESCE(SUM(amount), 0)").Scan(&total).Error; err != nil {
		t.Fatalf("SUM scan error: %v", err)
	}
	if total != MoneyFromRupiah(159000).Add(MoneyFromMinor(2550)) {
		t.Fatalf("SUM(amount) = %s, want 159025.50", total)
	}

	for _, src := range []struct {
		raw  interface{}
		want Money
	}{
		{[]byte("499000.00"), MoneyFromMinor(49900000)},
		{"12500.75", MoneyFromMinor(1250075)},
		{int64(75000), MoneyFromMinor(7500000)},
		{float64(1999.95), MoneyFromMinor(199995)},
		{nil, ZeroMoney()},
	} {
		var scanned Money
		if err := scanned.Scan(src.raw); err != nil {
			t.Fatalf("Scan(%T) err: %v", src.raw, err)
		}
		if scanned != src.want {
			t.Errorf("Scan(%#v) = %v, want %v", src.raw, scanned, src.want)
		}
	}
}
