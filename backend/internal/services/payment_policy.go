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
	SystemMode          string
	GatewayAulaaEnabled bool
	ManualEnabled       bool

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
	"payment_gateway_aulaa_enabled",
	"payment_manual_enabled",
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

// PaymentModeFamily returns "gateway_aulaa", "manual", "combined", "maintenance", or "unknown".
func PaymentModeFamily(mode string) string {
	switch strings.ToLower(strings.TrimSpace(mode)) {
	case "gateway_aulaa":
		return "gateway_aulaa"
	case "manual_qris", "manual_bank", "manual_ewallet", "manual":
		return "manual"
	case "combined", "hybrid", "all":
		return "combined"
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
		SystemMode:            "gateway_aulaa",
		GatewayAulaaEnabled:   true,
		ManualEnabled:         false,
		ManualQRISEnabled:     true,
		ManualBankEnabled:     true,
		ManualEWalletEnabled:  false,
		ManualQRISMerchant:    "Catavor Official Store",
		ManualBankName:        "Bank Central Asia (BCA)",
		ManualBankAccount:     "8830-1928-3920",
		ManualBankHolder:      "PT Catavor Media Digital",
		ManualEWalletProvider: "DANA",
		ManualEWalletHolder:   "PT Catavor Media Digital",
		AulaaQRIS:             true,
		AulaaVA:               true,
		AulaaEWallet:          true,
		AulaaCC:               false,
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
	switch PaymentModeFamily(policy.SystemMode) {
	case "maintenance":
		policy.GatewayAulaaEnabled = false
		policy.ManualEnabled = false
	case "combined":
		policy.GatewayAulaaEnabled = ParseBoolSettingFlag(m["payment_gateway_aulaa_enabled"], true)
		policy.ManualEnabled = ParseBoolSettingFlag(m["payment_manual_enabled"], true)
	case "manual":
		policy.GatewayAulaaEnabled = false
		policy.ManualEnabled = true
	default:
		policy.GatewayAulaaEnabled = true
		policy.ManualEnabled = false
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

// AllowsGatewayAulaa reports whether Aulaa payment gateway checkout is active for buyers/merchants.
func (p PlatformPaymentPolicy) AllowsGatewayAulaa() bool {
	return !p.IsMaintenance() && p.GatewayAulaaEnabled
}

// AllowsManual reports whether manual payment checkout is active for buyers/merchants.
func (p PlatformPaymentPolicy) AllowsManual() bool {
	return !p.IsMaintenance() && p.ManualEnabled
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
// Supports single-family mode (gateway_aulaa OR manual) and combined mode (both active simultaneously),
// while blocking maintenance state, client-side tampering into disabled families, or disabled sub-channels.
func ValidatePaidCheckoutSelection(policy PlatformPaymentPolicy, requestedMode string, requestedMethod string) (family string, effectiveMode string, canonicalMethod string, err error) {
	if policy.IsMaintenance() {
		return "maintenance", "maintenance", "", fmt.Errorf("PAYMENT_GATEWAY_MAINTENANCE: Layanan transaksi pembayaran sedang dalam masa pemeliharaan berkala.")
	}

	allowGateway := policy.AllowsGatewayAulaa()
	allowManual := policy.AllowsManual()
	if !allowGateway && !allowManual {
		return "", "", "", fmt.Errorf("PAYMENT_GATEWAY_MAINTENANCE: Belum ada metode pembayaran yang diaktifkan oleh platform.")
	}

	reqModeClean := strings.ToLower(strings.TrimSpace(requestedMode))
	reqMethodClean := strings.ToLower(strings.TrimSpace(requestedMethod))
	targetFamily := ""
	if reqModeClean != "" {
		reqFamily := PaymentModeFamily(reqModeClean)
		switch reqFamily {
		case "gateway_aulaa":
			if !allowGateway {
				return "", "", "", fmt.Errorf("mode pembayaran tidak sesuai dengan konfigurasi platform yang sedang aktif")
			}
			targetFamily = "gateway_aulaa"
		case "manual":
			if !allowManual {
				return "", "", "", fmt.Errorf("mode pembayaran tidak sesuai dengan konfigurasi platform yang sedang aktif")
			}
			targetFamily = "manual"
		default:
			return "", "", "", fmt.Errorf("mode pembayaran tidak sesuai dengan konfigurasi platform yang sedang aktif")
		}
	} else {
		// Backward-compatible inference when caller omits payment_mode
		if allowGateway && !allowManual {
			targetFamily = "gateway_aulaa"
		} else if allowManual && !allowGateway {
			targetFamily = "manual"
		} else {
			switch reqMethodClean {
			case "bank", "bank_transfer", "transfer", "manual_bank", "manual_transfer", "manual_qris", "manual_ewallet":
				targetFamily = "manual"
			case "qris":
				if policy.AulaaQRIS {
					targetFamily = "gateway_aulaa"
				} else {
					targetFamily = "manual"
				}
			default:
				if ResolveAulaaChannelCategory(reqMethodClean, "") != "" || reqMethodClean == "" {
					if policy.FirstEnabledAulaaCategory() != "" {
						targetFamily = "gateway_aulaa"
					} else {
						targetFamily = "manual"
					}
				} else {
					targetFamily = "manual"
				}
			}
		}
	}

	if targetFamily == "gateway_aulaa" {
		if reqMethodClean == "" || reqMethodClean == "bank" || reqMethodClean == "bank_transfer" || reqMethodClean == "manual_transfer" {
			// Legacy callers omitting an Aulaa channel fall back to the first enabled channel.
			reqMethodClean = policy.FirstEnabledAulaaCategory()
		}
		if reqMethodClean == "" || !policy.IsAulaaCategoryEnabled(reqMethodClean) {
			return "", "", "", fmt.Errorf("kanal pembayaran gateway yang dipilih sedang dinonaktifkan oleh pengelola platform")
		}
		return "gateway_aulaa", "gateway_aulaa", reqMethodClean, nil
	}

	// Manual payment family
	if reqMethodClean == "" {
		if strings.EqualFold(reqModeClean, "manual_bank") && policy.ManualBankEnabled {
			reqMethodClean = "bank"
		} else if strings.EqualFold(reqModeClean, "manual_ewallet") && policy.ManualEWalletEnabled {
			reqMethodClean = "ewallet"
		} else if strings.EqualFold(policy.SystemMode, "manual_bank") && policy.ManualBankEnabled {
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

// DescribeActiveManualMethods formats active manual payment channels into natural Indonesian copy.
func (p PlatformPaymentPolicy) DescribeActiveManualMethods() string {
	if !p.AllowsManual() {
		return ""
	}
	var channels []string
	if p.ManualQRISEnabled {
		channels = append(channels, "QRIS Manual")
	}
	if p.ManualBankEnabled {
		channels = append(channels, "Transfer Bank")
	}
	if p.ManualEWalletEnabled {
		channels = append(channels, "E-Wallet Manual")
	}
	switch len(channels) {
	case 0:
		return ""
	case 1:
		return channels[0]
	case 2:
		return channels[0] + " atau " + channels[1]
	default:
		return strings.Join(channels[:len(channels)-1], ", ") + ", atau " + channels[len(channels)-1]
	}
}

// FormatGatewayIssueGuidance returns a consistent, policy-aware Indonesian disruption message.
// It directs buyers/merchants to Manual Payment ONLY when Admin Pengelola has enabled Manual Payment.
func FormatGatewayIssueGuidance(policy PlatformPaymentPolicy, kind string, allowFreeFallback bool) (string, bool) {
	manualAvailable := policy.AllowsManual() && policy.FirstEnabledManualMethod() != ""
	manualChannels := policy.DescribeActiveManualMethods()

	manualSuffix := ""
	if manualAvailable {
		if manualChannels != "" {
			manualSuffix = fmt.Sprintf("silakan selesaikan pembayaran melalui metode Pembayaran Manual yang tersedia (%s)", manualChannels)
		} else {
			manualSuffix = "silakan selesaikan pembayaran melalui metode Pembayaran Manual yang tersedia"
		}
	}

	switch kind {
	case "uninitialized":
		if manualAvailable {
			return fmt.Sprintf("Sesi tujuan pembayaran pada gerbang otomatis belum terbentuk karena saluran sedang mengalami kendala. Saldo Anda belum terpotong; silakan batalkan tagihan ini lalu %s.", manualSuffix), true
		}
		return "Sesi tujuan pembayaran pada gerbang otomatis belum terbentuk karena saluran sedang mengalami kendala. Saldo Anda belum terpotong; silakan batalkan tagihan ini lalu coba ajukan kembali beberapa saat lagi atau hubungi tim dukungan.", false

	case "ad_not_configured":
		if manualAvailable {
			return fmt.Sprintf("Saluran pembayaran otomatis sedang tidak tersedia sementara waktu. Saldo Anda belum terpotong; %s.", manualSuffix), true
		}
		return "Saluran pembayaran otomatis sedang tidak tersedia sementara waktu. Saldo Anda belum terpotong; silakan coba beberapa saat lagi atau hubungi tim dukungan platform.", false

	case "ad_unavailable":
		if manualAvailable {
			return fmt.Sprintf("Gagal menerbitkan tautan tujuan pembayaran iklan pada gerbang otomatis. Saldo Anda belum terpotong; %s atau coba kembali beberapa saat lagi.", manualSuffix), true
		}
		return "Gagal menerbitkan tautan tujuan pembayaran iklan pada gerbang otomatis. Saldo Anda belum terpotong; silakan coba kembali beberapa saat lagi atau hubungi tim dukungan platform.", false

	case "unavailable":
		if manualAvailable {
			if allowFreeFallback {
				return fmt.Sprintf("Gagal menerbitkan tautan tujuan pembayaran pada gerbang otomatis. Saldo Anda belum terpotong; %s, coba kembali, atau lanjutkan dengan Paket Gratis terlebih dahulu.", manualSuffix), true
			}
			return fmt.Sprintf("Gagal menerbitkan tautan tujuan pembayaran pada gerbang otomatis. Saldo Anda belum terpotong; %s atau coba kembali beberapa saat lagi.", manualSuffix), true
		}
		if allowFreeFallback {
			return "Gagal menerbitkan tautan tujuan pembayaran pada gerbang otomatis. Saldo Anda belum terpotong; silakan coba beberapa saat lagi atau lanjutkan dengan Paket Gratis terlebih dahulu.", false
		}
		return "Gagal menerbitkan tautan tujuan pembayaran pada gerbang otomatis. Saldo Anda belum terpotong; silakan coba kembali beberapa saat lagi atau hubungi tim dukungan platform.", false

	default: // "not_configured"
		if manualAvailable {
			if allowFreeFallback {
				return fmt.Sprintf("Saluran pembayaran otomatis sedang tidak tersedia sementara waktu. Saldo Anda belum terpotong; %s atau lanjutkan dengan Paket Gratis terlebih dahulu.", manualSuffix), true
			}
			return fmt.Sprintf("Saluran pembayaran otomatis sedang tidak tersedia sementara waktu. Saldo Anda belum terpotong; %s.", manualSuffix), true
		}
		if allowFreeFallback {
			return "Saluran pembayaran otomatis sedang tidak tersedia sementara waktu. Saldo Anda belum terpotong; silakan coba beberapa saat lagi atau lanjutkan dengan Paket Gratis terlebih dahulu.", false
		}
		return "Saluran pembayaran otomatis sedang tidak tersedia sementara waktu. Saldo Anda belum terpotong; silakan coba beberapa saat lagi atau hubungi tim dukungan platform.", false
	}
}

// FormatOrderPaymentChannelLabel formats payment_mode/payment_method/gateway_provider into a professional Indonesian label.
func FormatOrderPaymentChannelLabel(paymentMode, paymentMethod, gatewayProvider string) string {
	mode := strings.ToLower(strings.TrimSpace(paymentMode))
	method := strings.ToLower(strings.TrimSpace(paymentMethod))
	provider := strings.ToLower(strings.TrimSpace(gatewayProvider))

	if mode == "coupon_free" || method == "coupon_free" {
		return "Kupon Aktivasi Gratis"
	}
	if mode == "gateway_aulaa" || provider == "aulaa" {
		subLabel := "Pembayaran Otomatis"
		switch {
		case method == "qris":
			subLabel = "QRIS"
		case method == "dana":
			subLabel = "DANA"
		case method == "ovo":
			subLabel = "OVO"
		case method == "gopay":
			subLabel = "GoPay"
		case method == "shopeepay" || method == "shopee_pay":
			subLabel = "ShopeePay"
		case method == "linkaja":
			subLabel = "LinkAja"
		case method == "ewallet":
			subLabel = "Dompet Digital (E-Wallet)"
		case method == "va":
			subLabel = "Virtual Account"
		case strings.HasSuffix(method, "_va"):
			bank := strings.ToUpper(strings.ReplaceAll(strings.TrimSuffix(method, "_va"), "_", " "))
			subLabel = "Virtual Account " + bank
		case method == "cc" || method == "credit_card":
			subLabel = "Kartu Kredit"
		case method == "alfamart":
			subLabel = "Alfamart"
		case method == "indomaret":
			subLabel = "Indomaret"
		case method != "":
			subLabel = strings.ToUpper(strings.ReplaceAll(method, "_", " "))
		}
		return fmt.Sprintf("Aulaa Payment Gateway (%s)", subLabel)
	}
	if mode == "manual_qris" || method == "qris" {
		return "QRIS Manual (Verifikasi Finance)"
	}
	if mode == "manual_ewallet" || method == "ewallet" {
		return "E-Wallet Manual (Verifikasi Finance)"
	}
	return "Transfer Bank Manual (Verifikasi Finance)"
}
