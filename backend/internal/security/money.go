package security

import (
	"database/sql/driver"
	"encoding/json"
	"fmt"
	"math"
	"math/big"
	"strconv"
	"strings"
	"time"
)

// Money merepresentasikan nilai moneter fixed-point dalam unit minor (1/100 Rupiah).
// Dibungkus dalam struct dengan field privat `minor int64` agar kompiler Go menolak
// pencampuran literal mentah (mis. `30000` vs `Rp 30.000`), sementara tetap sebanding (`==`),
// zero-value-nya tepat nol, serta sejajar 1:1 dengan SQL DECIMAL(15,2) / NUMERIC(15,2).
type Money struct {
	minor int64
}

// MoneyScale adalah jumlah unit minor per 1 satuan mata uang utama (100 = 2 desimal).
const MoneyScale int64 = 100

const (
	maxSafeRupiah int64 = math.MaxInt64 / MoneyScale
	minSafeRupiah int64 = math.MinInt64 / MoneyScale
)

// ZeroMoney mengembalikan Money bernilai tepat 0.
func ZeroMoney() Money { return Money{} }

// MoneyFromRupiah mengonversi nominal Rupiah bulat menjadi Money (unit minor).
// Nilai yang melampaui kapasitas int64 diklem aman daripada overflow.
func MoneyFromRupiah(rupiah int64) Money {
	if rupiah >= maxSafeRupiah {
		return Money{minor: math.MaxInt64}
	}
	if rupiah <= minSafeRupiah {
		return Money{minor: math.MinInt64}
	}
	return Money{minor: rupiah * MoneyScale}
}

// MoneyFromMinor membangun Money langsung dari unit minor (1/100 satuan utama).
func MoneyFromMinor(minor int64) Money {
	return Money{minor: minor}
}

// MoneyFromFloat mengonversi nilai float64 jembatan menjadi Money terkalibrasi 2 desimal.
// Nilai NaN, +Inf, atau -Inf dipetakan aman ke 0.
func MoneyFromFloat(v float64) Money {
	if math.IsNaN(v) || math.IsInf(v, 0) {
		return Money{}
	}
	scaled := math.Round(v * float64(MoneyScale))
	if scaled >= float64(math.MaxInt64) {
		return Money{minor: math.MaxInt64}
	}
	if scaled <= float64(math.MinInt64) {
		return Money{minor: math.MinInt64}
	}
	return Money{minor: int64(scaled)}
}

// ParseMoneyString mengurai string desimal ("25000", "25000.5", "25000.50", "-100.25")
// menggunakan aritmatika integer murni tanpa parse float perantara.
// Digit pecahan ke-3 ke atas dibulatkan half-away-from-zero.
func ParseMoneyString(raw string) (Money, error) {
	s := strings.TrimSpace(raw)
	if s == "" {
		return Money{}, fmt.Errorf("money: string kosong")
	}

	neg := false
	switch s[0] {
	case '-':
		neg = true
		s = s[1:]
	case '+':
		s = s[1:]
	}
	if s == "" {
		return Money{}, fmt.Errorf("money: tanda tanpa angka pada %q", raw)
	}

	dotIdx := strings.IndexByte(s, '.')
	var intPartStr, fracPartStr string
	if dotIdx >= 0 {
		intPartStr = s[:dotIdx]
		fracPartStr = s[dotIdx+1:]
		if strings.IndexByte(fracPartStr, '.') >= 0 {
			return Money{}, fmt.Errorf("money: format desimal ganda tidak valid pada %q", raw)
		}
	} else {
		intPartStr = s
	}

	if intPartStr == "" && fracPartStr == "" {
		return Money{}, fmt.Errorf("money: angka tidak valid pada %q", raw)
	}
	if intPartStr == "" {
		intPartStr = "0"
	}

	var whole uint64
	for i := 0; i < len(intPartStr); i++ {
		c := intPartStr[i]
		if c < '0' || c > '9' {
			return Money{}, fmt.Errorf("money: karakter non-digit pada %q", raw)
		}
		d := uint64(c - '0')
		if whole > (uint64(math.MaxInt64)-d)/10 {
			return Money{}, fmt.Errorf("money: nilai melampaui batas int64 pada %q", raw)
		}
		whole = whole*10 + d
	}

	for i := 0; i < len(fracPartStr); i++ {
		if fracPartStr[i] < '0' || fracPartStr[i] > '9' {
			return Money{}, fmt.Errorf("money: karakter pecahan non-digit pada %q", raw)
		}
	}

	var d1, d2 uint64
	if len(fracPartStr) >= 1 {
		d1 = uint64(fracPartStr[0] - '0')
	}
	if len(fracPartStr) >= 2 {
		d2 = uint64(fracPartStr[1] - '0')
	}
	frac := d1*10 + d2
	if len(fracPartStr) >= 3 && fracPartStr[2] >= '5' {
		frac++
		if frac == 100 {
			frac = 0
			if whole == uint64(math.MaxInt64) {
				return Money{}, fmt.Errorf("money: overflow pembulatan pada %q", raw)
			}
			whole++
		}
	}

	if whole > uint64(maxSafeRupiah) {
		return Money{}, fmt.Errorf("money: nilai melampaui kapasitas Money pada %q", raw)
	}
	mag := whole*uint64(MoneyScale) + frac
	if neg {
		if mag > uint64(math.MaxInt64) {
			return Money{minor: math.MinInt64}, nil
		}
		return Money{minor: -int64(mag)}, nil
	}
	if mag > uint64(math.MaxInt64) {
		return Money{}, fmt.Errorf("money: overflow positif pada %q", raw)
	}
	return Money{minor: int64(mag)}, nil
}

// GormDataType memastikan AutoMigrate GORM selalu membentuk kolom decimal(15,2).
func (Money) GormDataType() string {
	return "decimal(15,2)"
}

// Minor mengembalikan representasi int64 unit minor internal.
func (m Money) Minor() int64 { return m.minor }

// IsZero melaporkan apakah nilai tepat nol.
func (m Money) IsZero() bool { return m.minor == 0 }

// IsPositive melaporkan apakah nilai lebih besar dari nol.
func (m Money) IsPositive() bool { return m.minor > 0 }

// IsNegative melaporkan apakah nilai lebih kecil dari nol.
func (m Money) IsNegative() bool { return m.minor < 0 }

// Lt melaporkan apakah m < other.
func (m Money) Lt(other Money) bool { return m.minor < other.minor }

// Lte melaporkan apakah m <= other.
func (m Money) Lte(other Money) bool { return m.minor <= other.minor }

// Gt melaporkan apakah m > other.
func (m Money) Gt(other Money) bool { return m.minor > other.minor }

// Gte melaporkan apakah m >= other.
func (m Money) Gte(other Money) bool { return m.minor >= other.minor }

// ClampZero mengembalikan 0 bila nilai negatif.
func (m Money) ClampZero() Money {
	if m.minor < 0 {
		return Money{}
	}
	return m
}

// Add menjumlahkan dua Money secara eksplisit dengan klem aman agar tidak wrap pada batas int64.
func (m Money) Add(other Money) Money {
	if other.minor > 0 && m.minor > math.MaxInt64-other.minor {
		return Money{minor: math.MaxInt64}
	}
	if other.minor < 0 && m.minor < math.MinInt64-other.minor {
		return Money{minor: math.MinInt64}
	}
	return Money{minor: m.minor + other.minor}
}

// Sub mengurangkan dua Money tanpa floating-point drift dan dengan klem aman pada batas int64.
func (m Money) Sub(other Money) Money {
	if other.minor < 0 {
		if other.minor == math.MinInt64 {
			if m.minor >= 0 {
				return Money{minor: math.MaxInt64}
			}
			return Money{minor: int64(uint64(m.minor) - uint64(other.minor))}
		}
		if m.minor > math.MaxInt64+other.minor {
			return Money{minor: math.MaxInt64}
		}
	} else if other.minor > 0 && m.minor < math.MinInt64+other.minor {
		return Money{minor: math.MinInt64}
	}
	return Money{minor: m.minor - other.minor}
}

// MulInt mengalikan Money dengan pengali bilangan bulat (misal jumlah hari / qty) dengan klem aman.
func (m Money) MulInt(factor int64) Money {
	if m.minor == 0 || factor == 0 {
		return Money{}
	}
	var prod big.Int
	prod.Mul(big.NewInt(m.minor), big.NewInt(factor))
	if !prod.IsInt64() {
		if prod.Sign() > 0 {
			return Money{minor: math.MaxInt64}
		}
		return Money{minor: math.MinInt64}
	}
	return Money{minor: prod.Int64()}
}

// Prorate menghitung porsi proporsional (m * remaining / total) menggunakan math/big.Int
// agar perkalian besar tidak overflow int64 sebelum pembagian.
func (m Money) Prorate(remaining, total time.Duration) Money {
	if m.minor <= 0 || remaining <= 0 || total <= 0 {
		return Money{}
	}
	if remaining >= total {
		return m
	}
	var prod big.Int
	prod.Mul(big.NewInt(m.minor), big.NewInt(int64(remaining)))
	prod.Div(&prod, big.NewInt(int64(total)))
	if !prod.IsInt64() {
		return m
	}
	return Money{minor: prod.Int64()}
}

// RoundToRupiahStep membulatkan Money ke kelipatan Rupiah tertentu (misal kelipatan Rp 100
// pada kalkulasi kredit prorata upgrade paket langganan).
func (m Money) RoundToRupiahStep(stepRupiah int64) Money {
	if stepRupiah <= 0 {
		return m
	}
	step := big.NewInt(stepRupiah * MoneyScale)
	val := big.NewInt(m.minor)
	half := new(big.Int).Quo(step, big.NewInt(2))
	if val.Sign() >= 0 {
		val.Add(val, half)
	} else {
		val.Sub(val, half)
	}
	q := new(big.Int).Quo(val, step)
	q.Mul(q, step)
	if !q.IsInt64() {
		return m
	}
	return Money{minor: q.Int64()}
}

// RupiahInt64 mengembalikan nilai Rupiah utuh dengan pembulatan ke bilangan bulat terdekat tanpa overflow int64.
func (m Money) RupiahInt64() int64 {
	q := m.minor / MoneyScale
	r := m.minor % MoneyScale
	if r >= MoneyScale/2 {
		q++
	} else if r <= -MoneyScale/2 {
		q--
	}
	return q
}

// Float64 mengembalikan representasi float64 untuk adaptor lama selama transisi.
func (m Money) Float64() float64 {
	return float64(m.minor) / float64(MoneyScale)
}

// FormatDecimal memformat Money sebagai string desimal tetap 2 digit (mis. "25000.00", "-150.50").
func (m Money) FormatDecimal() string {
	v := m.minor
	sign := ""
	var mag uint64
	if v < 0 {
		sign = "-"
		mag = -uint64(v)
	} else {
		mag = uint64(v)
	}
	whole := mag / uint64(MoneyScale)
	frac := mag % uint64(MoneyScale)
	return fmt.Sprintf("%s%d.%02d", sign, whole, frac)
}

// FormatJSONNumber memformat Money sebagai literal angka JSON yang hemat:
// bilangan bulat bila kelipatan Rupiah penuh ("25000"), atau 2 desimal ("25000.50").
func (m Money) FormatJSONNumber() string {
	if m.minor%MoneyScale == 0 {
		return strconv.FormatInt(m.minor/MoneyScale, 10)
	}
	return m.FormatDecimal()
}

// String mengimplementasikan fmt.Stringer.
func (m Money) String() string {
	return m.FormatDecimal()
}

// Value mengimplementasikan driver.Valuer untuk GORM / database/sql (PostgreSQL & SQLite).
func (m Money) Value() (driver.Value, error) {
	return m.FormatDecimal(), nil
}

// Scan mengimplementasikan sql.Scanner untuk PostgreSQL DECIMAL/NUMERIC dan SQLite.
func (m *Money) Scan(src interface{}) error {
	if m == nil {
		return fmt.Errorf("money: target Scan nil")
	}
	if src == nil {
		*m = Money{}
		return nil
	}
	switch v := src.(type) {
	case int64:
		*m = MoneyFromRupiah(v)
		return nil
	case int:
		*m = MoneyFromRupiah(int64(v))
		return nil
	case float64:
		*m = MoneyFromFloat(v)
		return nil
	case []byte:
		parsed, err := ParseMoneyString(string(v))
		if err != nil {
			return err
		}
		*m = parsed
		return nil
	case string:
		parsed, err := ParseMoneyString(v)
		if err != nil {
			return err
		}
		*m = parsed
		return nil
	default:
		return fmt.Errorf("money: tipe Scan SQL tidak didukung %T", src)
	}
}

// MarshalJSON mempertahankan kontrak angka JSON (number) bagi seluruh klien Desktop, Tablet, & Mobile.
func (m Money) MarshalJSON() ([]byte, error) {
	return []byte(m.FormatJSONNumber()), nil
}

// UnmarshalJSON menerima angka JSON maupun string numerik tanpa melalui float64 mentah.
func (m *Money) UnmarshalJSON(data []byte) error {
	if m == nil {
		return fmt.Errorf("money: target UnmarshalJSON nil")
	}
	trimmed := strings.TrimSpace(string(data))
	if trimmed == "" || trimmed == "null" {
		*m = Money{}
		return nil
	}
	if len(trimmed) >= 2 && trimmed[0] == '"' && trimmed[len(trimmed)-1] == '"' {
		var s string
		if err := json.Unmarshal(data, &s); err != nil {
			return err
		}
		s = strings.TrimSpace(s)
		if s == "" {
			*m = Money{}
			return nil
		}
		parsed, err := ParseMoneyString(s)
		if err != nil {
			return err
		}
		*m = parsed
		return nil
	}
	parsed, err := ParseMoneyString(trimmed)
	if err != nil {
		return err
	}
	*m = parsed
	return nil
}
