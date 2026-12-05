package security

import "testing"

func TestEscapeLikePattern(t *testing.T) {
	cases := []struct {
		in   string
		want string
	}{
		{"plain", "plain"},
		{"100%_off", `100\%\_off`},
		{`a\b%c_d`, `a\\b\%c\_d`},
		{"", ""},
	}
	for _, tc := range cases {
		if got := EscapeLikePattern(tc.in); got != tc.want {
			t.Errorf("EscapeLikePattern(%q) = %q, want %q", tc.in, got, tc.want)
		}
	}
}
