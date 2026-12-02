package services

import (
	"fmt"
	"strings"

	"catavor-backend/internal/models"

	"gorm.io/gorm"
)

// PlatformPaymentPolicy summarizes active checkout modes, manual payment channels,
// and Aulaa gateway categories resolved from DB settings with backward-compatible defaults.
type PlatformPaymentPolicy struct {
	SystemMode string

	// Granular toggles for manual payment mode
	ManualQRISEnabled    bool
	ManualBankEnabled    bool
	ManualEWalletEnabled bool

	// Manual destination snapshots
	ManualQRISMerchant    string
	ManualQRISImage       string
	ManualBankName        string
	ManualBankAccount     string
	ManualBankHolder      string
	ManualEWalletProvider string
	ManualEWalletNumber   string
	ManualEWalletHolder   string

	// Granular toggles for Aulaa gateway categories
	AulaaQRIS    bool
	AulaaVA      bool
	AulaaEWallet bool
	AulaaCC      bool
}

var paymentPolicyKeys = []string{
	"payment_system_mode",
	"payment_manual_qris_enabled",
	"payment_manual_bank_enabled",
	"payment_manual_ewallet_enabled",
	"payment_qris_manual_merchant",
	"payment_qris_manual_image",
	"payment_bank_name",
	"payment_bank_account",
	"payment_bank_holder",
	"payment_ewallet_provider",
	"payment_ewallet_number",
	"payment_ewallet_holder",
	"payment_aulaa_channel_qris",
	"payment_aulaa_channel_va",
	"payment_aulaa_channel_ewallet",
	"payment_aulaa_channel_cc",
}

// PaymentModeFamily returns "gateway_aulaa", "manual", "maintenance", or "unknown".
func PaymentModeFamily(mode string) string {
	switch strings.ToLower(strings.TrimSpace(mode)) {
	case "gateway_aulaa":
		return "gateway_aulaa"
	case "manual_qris", "manual_bank", "manual_ewallet", "manual":
		return "manual"
	case "maintenance":
		return "maintenance"
	default:
		return "unknown"
	}
}

// ParseBoolSettingFlag parses Catavor "1"/"0"/"true"/"false" setting flags with an explicit default.
func ParseBoolSettingFlag(raw string, defaultVal bool) bool {
	trimmed := strings.ToLower(strings.TrimSpace(raw))
	if trimmed == "" {
		return defaultVal
	}
	switch trimmed {
	case "1", "true", "yes", "on":
		return true
	case "0", "false", "no", "off":
		return false
	default:
		return defaultVal
	}
}

// LoadPlatformPaymentPolicy reads platform payment settings once into a normalized policy object.
func LoadPlatformPaymentPolicy(db *gorm.DB) PlatformPaymentPolicy {
	policy := PlatformPaymentPolicy{
		SystemMode:           "gateway_aulaa",
		ManualQRISEnabled:    true,
		ManualBankEnabled:    true,
		ManualEWalletEnabled: false,
		ManualQRISMerchant:   "Catavor Official Store",
		ManualBankName:       "Bank Central Asia (BCA)",
		ManualBankAccount:    "8830-1928-3920",
		ManualBankHolder:     "PT Catavor Media Digital",
		ManualEWalletProvider: "DANA",
		ManualEWalletHolder:  "PT Catavor Media Digital",
		AulaaQRIS:            true,
		AulaaVA:              true,
		AulaaEWallet:         true,
		AulaaCC:              false,
	}
	if db == nil {
		return policy
	}

	var rows []models.Setting
	if err := db.Where("key IN ?", paymentPolicyKeys).Find(&rows).Error; err != nil {
		return policy
	}
	m := make(map[string]string, len(rows))
	for _, r := range rows {
		m[r.Key] = r.Value
	}

	if mode := strings.ToLower(strings.TrimSpace(m["payment_system_mode"])); mode != "" {
		policy.SystemMode = mode
	}
	policy.ManualQRISEnabled = ParseBoolSettingFlag(m["payment_manual_qris_enabled"], true)
	policy.ManualBankEnabled = ParseBoolSettingFlag(m["payment_manual_bank_enabled"], true)
	policy.ManualEWalletEnabled = ParseBoolSettingFlag(m["payment_manual_ewallet_enabled"], false)

	if v := strings.TrimSpace(m["payment_qris_manual_merchant"]); v != "" {
		policy.ManualQRISMerchant = v
	}
	policy.ManualQRISImage = strings.TrimSpace(m["payment_qris_manual_image"])
	if v := strings.TrimSpace(m["payment_bank_name"]); v != "" {
		policy.ManualBankName = v
	}
	if v := strings.TrimSpace(m["payment_bank_account"]); v != "" {
		policy.ManualBankAccount = v
	}
	if v := strings.TrimSpace(m["payment_bank_holder"]); v != "" {
		policy.ManualBankHolder = v
	}
	if v := strings.TrimSpace(m["payment_ewallet_provider"]); v != "" {
		policy.ManualEWalletProvider = v
	}
	policy.ManualEWalletNumber = strings.TrimSpace(m["payment_ewallet_number"])
	if v := strings.TrimSpace(m["payment_ewallet_holder"]); v != "" {
		policy.ManualEWalletHolder = v
	}

	policy.AulaaQRIS = ParseBoolSettingFlag(m["payment_aulaa_channel_qris"], true)
	policy.AulaaVA = ParseBoolSettingFlag(m["payment_aulaa_channel_va"], true)
	policy.AulaaEWallet = ParseBoolSettingFlag(m["payment_aulaa_channel_ewallet"], true)
	policy.AulaaCC = ParseBoolSettingFlag(m["payment_aulaa_channel_cc"], false)

	return policy
}

// IsMaintenance returns true when paid checkouts are globally paused.
func (p PlatformPaymentPolicy) IsMaintenance() bool {
	return PaymentModeFamily(p.SystemMode) == "maintenance"
}

// FirstEnabledManualMethod returns the first active manual payment channel ("qris", "bank", or "ewallet").
func (p PlatformPaymentPolicy) FirstEnabledManualMethod() string {
	switch {
	case p.ManualBankEnabled:
		return "bank"
	case p.ManualQRISEnabled:
		return "qris"
	case p.ManualEWalletEnabled:
		return "ewallet"
	default:
		return ""
	}
}

// IsManualMethodEnabled reports whether a canonical manual method ("qris" | "bank" | "ewallet") is enabled.
func (p PlatformPaymentPolicy) IsManualMethodEnabled(method string) bool {
	switch NormalizeManualMethod(method) {
	case "qris":
		return p.ManualQRISEnabled
	case "bank":
		return p.ManualBankEnabled
	case "ewallet":
		return p.ManualEWalletEnabled
	default:
		return false
	}
}

// FirstEnabledAulaaCategory returns the first active Aulaa gateway bucket.
func (p PlatformPaymentPolicy) FirstEnabledAulaaCategory() string {
	switch {
	case p.AulaaQRIS:
		return "qris"
	case p.AulaaVA:
		return "va"
	case p.AulaaEWallet:
		return "ewallet"
	case p.AulaaCC:
		return "cc"
	default:
		return ""
	}
}

// IsAulaaCategoryEnabled checks if a specific Aulaa category or concrete method code is allowed by platform settings.
func (p PlatformPaymentPolicy) IsAulaaCategoryEnabled(method string) bool {
	cat := ResolveAulaaChannelCategory(method, "")
	switch cat {
	case "qris":
		return p.AulaaQRIS
	case "va":
		return p.AulaaVA
	case "ewallet":
		return p.AulaaEWallet
	case "cc":
		return p.AulaaCC
	default:
		return false
	}
}

// NormalizeManualMethod normalizes manual payment method aliases into "qris", "bank", or "ewallet".
func NormalizeManualMethod(raw string) string {
	clean := strings.ToLower(strings.TrimSpace(raw))
	switch clean {
	case "qris", "manual_qris":
		return "qris"
	case "bank", "bank_transfer", "transfer", "manual_bank", "manual_transfer":
		return "bank"
	case "ewallet", "e-wallet", "e_wallet", "manual_ewallet":
		return "ewallet"
	default:
		return clean
	}
}

// ManualMethodNeedsUniqueCode returns true for manual channels reconciled via 3-digit unique transfer suffixes.
func ManualMethodNeedsUniqueCode(method string) bool {
	norm := NormalizeManualMethod(method)
	return norm == "bank" || norm == "ewallet"
}

// ManualPaymentModeForMethod returns the persistent payment_mode enum for a canonical manual method.
func ManualPaymentModeForMethod(method string) string {
	switch NormalizeManualMethod(method) {
	case "bank":
		return "manual_bank"
	case "ewallet":
		return "manual_ewallet"
	default:
		return "manual_qris"
	}
}

// ValidatePaidCheckoutSelection enforces server-authoritative payment mode and active method availability.
// It blocks client-side tampering across gateway vs manual families or disabled sub-channels.
func ValidatePaidCheckoutSelection(policy PlatformPaymentPolicy, requestedMode string, requestedMethod string) (family string, effectiveMode string, canonicalMethod string, err error) {
	if policy.IsMaintenance() {
		return "maintenance", "maintenance", "", fmt.Errorf("PAYMENT_GATEWAY_MAINTENANCE: Layanan transaksi pembayaran sedang dalam masa pemeliharaan berkala.")
	}

	serverFamily := PaymentModeFamily(policy.SystemMode)
	if serverFamily == "unknown" {
		serverFamily = "gateway_aulaa"
	}

	reqModeClean := strings.ToLower(strings.TrimSpace(requestedMode))
	if reqModeClean != "" {
		reqFamily := PaymentModeFamily(reqModeClean)
		if reqFamily == "unknown" || reqFamily != serverFamily {
			return "", "", "", fmt.Errorf("mode pembayaran tidak sesuai dengan konfigurasi platform yang sedang aktif")
		}
	}

	reqMethodClean := strings.ToLower(strings.TrimSpace(requestedMethod))
	if serverFamily == "gateway_aulaa" {
		if reqMethodClean == "" || reqMethodClean == "bank" || reqMethodClean == "bank_transfer" || reqMethodClean == "manual_transfer" {
			// Legacy callers omitting an Aulaa channel fall back to the first enabled channel.
			reqMethodClean = policy.FirstEnabledAulaaCategory()
		}
		if reqMethodClean == "" || !policy.IsAulaaCategoryEnabled(reqMethodClean) {
			return "", "", "", fmt.Errorf("kanal pembayaran gateway yang dipilih sedang dinonaktifkan oleh pengelola platform")
		}
		// Normalize alias "credit_card" / "cc" -> stored payment_method "cc" or specific Aulaa code (e.g. "bca_va", "dana", "qris")
		return "gateway_aulaa", "gateway_aulaa", reqMethodClean, nil
	}

	// Manual payment family
	if reqMethodClean == "" {
		if strings.EqualFold(policy.SystemMode, "manual_bank") && policy.ManualBankEnabled {
			reqMethodClean = "bank"
		} else if strings.EqualFold(policy.SystemMode, "manual_ewallet") && policy.ManualEWalletEnabled {
			reqMethodClean = "ewallet"
		} else {
			reqMethodClean = policy.FirstEnabledManualMethod()
		}
	}
	normManual := NormalizeManualMethod(reqMethodClean)
	if normManual != "qris" && normManual != "bank" && normManual != "ewallet" {
		return "", "", "", fmt.Errorf("metode pembayaran manual harus 'qris', 'bank', atau 'ewallet'")
	}
	if !policy.IsManualMethodEnabled(normManual) {
		return "", "", "", fmt.Errorf("metode pembayaran manual '%s' sedang dinonaktifkan oleh pengelola platform", normManual)
	}
	return "manual", ManualPaymentModeForMethod(normManual), normManual, nil
}
