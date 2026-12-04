package services

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"math"
	"net"
	"net/http"
	"net/url"
	"os"
	"strings"
	"sync"
	"time"

	"catavor-backend/internal/models"

	"gorm.io/gorm"
)

const (
	DefaultAulaaBaseURL = "https://api.aulaa.co/v1"
	DefaultHTTPTimeout  = 10 * time.Second
)

// AulaaConfig holds runtime configuration for the Aulaa Payment Gateway
type AulaaConfig struct {
	BaseURL       string
	APIKey        string
	WebhookSecret string
}

// ValidateAulaaBaseURL validates an outbound Aulaa API base URL against SSRF vectors.
// It enforces HTTPS, rejects embedded credentials, and blocks loopback, private (RFC1918),
// link-local / cloud metadata (169.254.0.0/16), and internal hostnames unless
// AULAA_ALLOW_LOCAL_HTTP=true is explicitly set for local integration tests.
func ValidateAulaaBaseURL(rawURL string) (string, error) {
	trimmed := strings.TrimRight(strings.TrimSpace(rawURL), "/")
	if trimmed == "" {
		return DefaultAulaaBaseURL, nil
	}

	u, err := url.Parse(trimmed)
	if err != nil || u.Host == "" {
		return "", fmt.Errorf("format Base URL Aulaa tidak valid")
	}
	if u.User != nil {
		return "", fmt.Errorf("Base URL Aulaa tidak boleh memuat kredensial userinfo")
	}

	allowLocal := isAulaaLocalHTTPAllowed()
	scheme := strings.ToLower(u.Scheme)
	if scheme != "https" && !(allowLocal && scheme == "http") {
		return "", fmt.Errorf("Base URL Aulaa wajib menggunakan protokol HTTPS")
	}

	host := strings.ToLower(u.Hostname())
	if host == "" {
		return "", fmt.Errorf("hostname Base URL Aulaa kosong")
	}

	if !allowLocal {
		if host == "localhost" || strings.HasSuffix(host, ".local") || strings.HasSuffix(host, ".internal") {
			return "", fmt.Errorf("hostname lokal atau internal tidak diizinkan untuk Base URL Aulaa")
		}
		if ip := net.ParseIP(host); ip != nil {
			if isDisallowedAulaaIP(ip) {
				return "", fmt.Errorf("alamat IP privat, loopback, atau metadata tidak diizinkan untuk Base URL Aulaa")
			}
		} else if ips, lookupErr := net.LookupIP(host); lookupErr == nil {
			for _, resolvedIP := range ips {
				if isDisallowedAulaaIP(resolvedIP) {
					return "", fmt.Errorf("hostname Base URL Aulaa mengarah ke alamat IP internal/privat yang dilarang")
				}
			}
		}
	}

	return trimmed, nil
}

var (
	// Subnet IPv4 & IPv6 khusus yang dilarang untuk mencegah SSRF
	disallowedIPNets = []*net.IPNet{
		mustParseCIDR("0.0.0.0/8"),          // "This network" (0.0.0.1 - 0.255.255.255 diarahkan ke localhost di Linux)
		mustParseCIDR("100.64.0.0/10"),      // Carrier-Grade NAT (RFC 6598)
		mustParseCIDR("192.0.0.0/24"),        // IETF Protocol Assignments (RFC 6890)
		mustParseCIDR("198.18.0.0/15"),       // Benchmark Testing (RFC 2544)
		mustParseCIDR("240.0.0.0/4"),        // Reserved Class E (RFC 1112)
		mustParseCIDR("255.255.255.255/32"),  // Limited Broadcast
		mustParseCIDR("64:ff9b::/96"),        // IPv4/IPv6 translation NAT64 (RFC 6052)
		mustParseCIDR("64:ff9b:1::/48"),      // Local-Use IPv4/IPv6 translation (RFC 8215)
		mustParseCIDR("192.88.99.0/24"),      // 6to4 Relay Anycast (RFC 7526)
		mustParseCIDR("2002::/16"),           // 6to4 IPv4-embedded IPv6 (RFC 3056 — mencegah ::/16 -> 127.0.0.1)
		mustParseCIDR("2001::/32"),           // Teredo tunneling (RFC 4380)
		mustParseCIDR("2001:db8::/32"),       // Documentation IPv6 (RFC 3849)
	}
)

func mustParseCIDR(s string) *net.IPNet {
	_, ipNet, err := net.ParseCIDR(s)
	if err != nil {
		panic(fmt.Sprintf("invalid CIDR %s: %v", s, err))
	}
	return ipNet
}

func isDisallowedAulaaIP(ip net.IP) bool {
	if ip == nil {
		return true
	}
	// Normalisasi IPv4-mapped IPv6 (mis. ::ffff:127.0.0.1 -> 127.0.0.1)
	if v4 := ip.To4(); v4 != nil {
		ip = v4
	}

	if ip.IsLoopback() ||
		ip.IsPrivate() ||
		ip.IsLinkLocalUnicast() ||
		ip.IsLinkLocalMulticast() ||
		ip.IsMulticast() ||
		ip.IsUnspecified() {
		return true
	}

	for _, ipNet := range disallowedIPNets {
		if ipNet.Contains(ip) {
			return true
		}
	}

	return false
}

func isAulaaLocalHTTPAllowed() bool {
	return strings.EqualFold(strings.TrimSpace(os.Getenv("AULAA_ALLOW_LOCAL_HTTP")), "true")
}

type dnsLookupFunc func(ctx context.Context, host string) ([]net.IPAddr, error)

// newSafeAulaaHTTPClientWithResolver membuat klien HTTP dengan perlindungan anti-SSRF dan anti-DNS Rebinding.
// Resolver dapat diinjeksikan untuk unit testing deterministik offline.
func newSafeAulaaHTTPClientWithResolver(lookup dnsLookupFunc) *http.Client {
	if lookup == nil {
		lookup = net.DefaultResolver.LookupIPAddr
	}

	dialer := &net.Dialer{
		Timeout:   10 * time.Second,
		KeepAlive: 30 * time.Second,
	}

	transport := &http.Transport{
		MaxIdleConns:          50,
		MaxIdleConnsPerHost:   10,
		IdleConnTimeout:       90 * time.Second,
		TLSHandshakeTimeout:   10 * time.Second,
		ExpectContinueTimeout: 1 * time.Second,
		ForceAttemptHTTP2:     true,
		DialContext: func(ctx context.Context, network, addr string) (net.Conn, error) {
			host, port, err := net.SplitHostPort(addr)
			if err != nil {
				return nil, fmt.Errorf("SSRF guard: format alamat dial tidak valid %q: %w", addr, err)
			}

			allowLocal := isAulaaLocalHTTPAllowed()

			// 1. Resolusi DNS
			ips, err := lookup(ctx, host)
			if err != nil {
				return nil, fmt.Errorf("SSRF guard: gagal resolusi DNS untuk host %s: %w", host, err)
			}
			if len(ips) == 0 {
				return nil, fmt.Errorf("SSRF guard: tidak ada alamat IP yang ditemukan untuk host %s", host)
			}

			// 2. Evaluasi seluruh IP hasil resolusi:
			// BILA ADA 1 SAJA IP TERLARANG, TOLAK TOTAL (anti dual-record DNS poisoning)
			var safeIPs []net.IP
			for _, ipAddr := range ips {
				ip := ipAddr.IP
				if !allowLocal && isDisallowedAulaaIP(ip) {
					return nil, fmt.Errorf("SSRF guard: koneksi ke host %s diblokir karena mengarah ke IP internal/metadata (%s)", host, ip.String())
				}
				safeIPs = append(safeIPs, ip)
			}

			// 3. Multi-IP Sequential Failover pada IP yang lolos validasi:
			// Penting untuk domain Cloudflare/dual-stack (IPv6 AAAA + IPv4 A) bila IPv6 host tidak tersedia.
			var lastDialErr error
			perDialTimeout := 3 * time.Second
			if len(safeIPs) <= 1 {
				perDialTimeout = 10 * time.Second
			}
			for _, safeIP := range safeIPs {
				targetAddr := net.JoinHostPort(safeIP.String(), port)
				dialCtx, dialCancel := context.WithTimeout(ctx, perDialTimeout)
				conn, dialErr := dialer.DialContext(dialCtx, network, targetAddr)
				dialCancel()
				if dialErr == nil {
					return conn, nil
				}
				lastDialErr = dialErr
			}

			return nil, fmt.Errorf("SSRF guard: gagal menghubungkan ke seluruh IP aman untuk host %s: %w", host, lastDialErr)
		},
	}

	return &http.Client{
		Timeout:   DefaultHTTPTimeout,
		Transport: transport,
		CheckRedirect: func(req *http.Request, via []*http.Request) error {
			// Tolak auto-redirect pada interaksi API pembayaran untuk mencegah open-redirect SSRF
			return http.ErrUseLastResponse
		},
	}
}

// safeAulaaHTTPClient adalah singleton level paket untuk mencegah socket/goroutine leak
var safeAulaaHTTPClient = newSafeAulaaHTTPClientWithResolver(nil)

const MaxAulaaResponseBodySize = 2 * 1024 * 1024 // 2 MB

func validateAulaaBaseURLScheme(baseURL string) error {
	if isAulaaLocalHTTPAllowed() {
		return nil
	}
	u, err := url.Parse(strings.TrimSpace(baseURL))
	if err != nil || !strings.EqualFold(u.Scheme, "https") {
		return fmt.Errorf("keamanan outbound: Base URL Aulaa wajib menggunakan protokol HTTPS")
	}
	return nil
}

// IsAulaaConfigured reports whether a real (non-empty, non-placeholder) Aulaa API key is configured.
func IsAulaaConfigured(cfg AulaaConfig) bool {
	k := strings.TrimSpace(cfg.APIKey)
	if k == "" {
		return false
	}
	lower := strings.ToLower(k)
	if strings.Contains(lower, "****") || strings.Contains(lower, "xxxxxxxx") {
		return false
	}
	return true
}

// GetAulaaConfig retrieves active Aulaa credentials from the database settings
// with automatic fallback to environment variables (AULAA_API_KEY, AULAA_WEBHOOK_SECRET, AULAA_BASE_URL).
func GetAulaaConfig(db *gorm.DB) AulaaConfig {
	cfg := AulaaConfig{
		BaseURL: DefaultAulaaBaseURL,
	}
	dbBaseURLSet := false
	if db != nil {
		var settings []models.Setting
		if err := db.Where("key IN ?", []string{
			"aulaa_base_url",
			"aulaa_api_key",
			"aulaa_webhook_secret",
		}).Find(&settings).Error; err == nil {
			for _, s := range settings {
				switch s.Key {
				case "aulaa_base_url":
					if validURL, valErr := ValidateAulaaBaseURL(s.Value); valErr == nil && validURL != "" {
						cfg.BaseURL = validURL
						dbBaseURLSet = true
					}
				case "aulaa_api_key":
					cfg.APIKey = strings.TrimSpace(s.Value)
				case "aulaa_webhook_secret":
					cfg.WebhookSecret = strings.TrimSpace(s.Value)
				}
			}
		}
	}
	if !IsAulaaConfigured(cfg) {
		if envKey := strings.TrimSpace(os.Getenv("AULAA_API_KEY")); envKey != "" {
			cfg.APIKey = envKey
		}
	}
	if strings.TrimSpace(cfg.WebhookSecret) == "" {
		if envSecret := strings.TrimSpace(os.Getenv("AULAA_WEBHOOK_SECRET")); envSecret != "" {
			cfg.WebhookSecret = envSecret
		}
	}
	if !dbBaseURLSet {
		if envBase := strings.TrimSpace(os.Getenv("AULAA_BASE_URL")); envBase != "" {
			if validURL, valErr := ValidateAulaaBaseURL(envBase); valErr == nil && validURL != "" {
				cfg.BaseURL = validURL
			}
		}
	}
	return cfg
}

// AulaaCreatePaymentRequest represents the payload for POST /v1/payments
type AulaaCreatePaymentRequest struct {
	OrderID       string  `json:"order_id"`
	Amount        float64 `json:"amount"`
	RedirectURL   string  `json:"redirect_url,omitempty"`
	PaymentMethod string  `json:"payment_method,omitempty"`
}

// AulaaPaymentMethodFee represents transaction fee details for a payment method
type AulaaPaymentMethodFee struct {
	Flat    float64 `json:"flat"`
	Percent float64 `json:"percent"`
}

// AulaaPaymentMethodItem represents a payment method returned by GET /v1/payments/methods
type AulaaPaymentMethodItem struct {
	Code        string                 `json:"code"`
	Name        string                 `json:"name"`
	Type        string                 `json:"type"`
	Category    string                 `json:"category,omitempty"`
	IsAvailable *bool                  `json:"is_available,omitempty"`
	MinAmount   float64                `json:"min_amount,omitempty"`
	MaxAmount   float64                `json:"max_amount,omitempty"`
	Fee         *AulaaPaymentMethodFee `json:"fee,omitempty"`
}

// ResolveAulaaChannelCategory maps an Aulaa payment method code or type to a normalized Catavor gateway category:
// qris | va | ewallet | cc
func ResolveAulaaChannelCategory(code string, methodType string) string {
	c := strings.ToLower(strings.TrimSpace(code))
	t := strings.ToLower(strings.TrimSpace(methodType))
	switch {
	case c == "qris" || t == "qr_code" || t == "qris" || strings.Contains(c, "qris"):
		return "qris"
	case c == "cc" || c == "credit_card" || c == "card" || t == "card" || t == "credit_card" || strings.Contains(c, "card"):
		return "cc"
	case c == "va" || t == "virtual_account" || t == "bank_transfer" || t == "va" ||
		strings.HasSuffix(c, "_va") || strings.HasPrefix(c, "va_") || strings.Contains(c, "virtual_account") ||
		c == "bca" || c == "bni" || c == "bri" || c == "mandiri" || c == "permata" || c == "cimb" || c == "bsi" || c == "danamon" || c == "maybank":
		return "va"
	case c == "ewallet" || t == "ewallet" || t == "e_wallet" || t == "e-wallet" ||
		c == "dana" || c == "ovo" || c == "gopay" || c == "shopeepay" || c == "linkaja" || c == "astrapay":
		return "ewallet"
	default:
		return ""
	}
}

// ResolveAulaaAPIMethodCode maps a UI/order payment_method identifier into the exact code expected by POST /v1/payments.
// Generic category buckets ("va", "ewallet") map to "" so Aulaa's checkout page lets the buyer choose among active banks/wallets without returning HTTP 422.
func ResolveAulaaAPIMethodCode(requestedMethod string) string {
	clean := strings.ToLower(strings.TrimSpace(requestedMethod))
	switch clean {
	case "", "va", "ewallet":
		return ""
	case "cc", "credit_card", "card":
		return "credit_card"
	default:
		return clean
	}
}

// AulaaCreatePaymentResponse represents the response from POST /v1/payments
type AulaaCreatePaymentResponse struct {
	ID            string  `json:"id"`
	OrderID       string  `json:"order_id"`
	Amount        float64 `json:"amount"`
	Status        string  `json:"status"`
	PaymentMethod string  `json:"payment_method,omitempty"`
	PaymentLink   string  `json:"payment_link"`
	ExpiredAt     string  `json:"expired_at,omitempty"`
	CreatedAt     string  `json:"created_at,omitempty"`
}

// AulaaPaymentStatusResponse represents the response from GET /v1/payments/{id}
type AulaaPaymentStatusResponse struct {
	ID              string  `json:"id"`
	OrderID         string  `json:"order_id"`
	Amount          float64 `json:"amount"`
	FeeAmount       float64 `json:"fee_amount,omitempty"`
	ChargedAmount   float64 `json:"charged_amount,omitempty"`
	Currency        string  `json:"currency"`
	CountryCode     string  `json:"country_code,omitempty"`
	Status          string  `json:"status"` // pending | paid | expired | cancelled | failed | refunded
	PaymentMethod   string  `json:"payment_method,omitempty"`
	FormattedAmount string  `json:"formatted_amount,omitempty"`
	PaymentLink     string  `json:"payment_link,omitempty"`
	PaidAt          string  `json:"paid_at,omitempty"`
	ExpiredAt       string  `json:"expired_at,omitempty"`
	CreatedAt       string  `json:"created_at,omitempty"`
}

// AulaaWebhookPayload represents the normalized server-to-server webhook payload from Aulaa.
type AulaaWebhookPayload struct {
	ID              string  `json:"id,omitempty"`
	Event           string  `json:"event,omitempty"`
	OrderID         string  `json:"order_id"`
	Amount          float64 `json:"amount"`
	FeeAmount       float64 `json:"fee_amount,omitempty"`
	ChargedAmount   float64 `json:"charged_amount,omitempty"`
	Currency        string  `json:"currency"`
	CountryCode     string  `json:"country_code"`
	Status          string  `json:"status"` // pending | paid | expired | cancelled | failed | refunded
	PaymentMethod   string  `json:"payment_method"`
	FormattedAmount string  `json:"formatted_amount"`
	PaidAt          string  `json:"paid_at,omitempty"`
}

// ParseAulaaWebhookPayload decodes both Aulaa's documented envelope format ({ "event": "...", "data": { ... } })
// and legacy flat JSON webhook bodies into a single normalized payload struct.
func ParseAulaaWebhookPayload(rawBody []byte) (*AulaaWebhookPayload, error) {
	var envelope struct {
		Event string               `json:"event"`
		Data  *AulaaWebhookPayload `json:"data"`
	}
	if err := json.Unmarshal(rawBody, &envelope); err == nil && envelope.Data != nil && strings.TrimSpace(envelope.Data.OrderID) != "" {
		out := *envelope.Data
		if out.Event == "" {
			out.Event = strings.TrimSpace(envelope.Event)
		}
		if strings.TrimSpace(out.Status) == "" && strings.HasPrefix(strings.ToLower(strings.TrimSpace(out.Event)), "payment.") {
			out.Status = strings.TrimPrefix(strings.ToLower(strings.TrimSpace(out.Event)), "payment.")
		}
		return &out, nil
	}

	var flat AulaaWebhookPayload
	if err := json.Unmarshal(rawBody, &flat); err != nil {
		return nil, err
	}
	if strings.TrimSpace(flat.Status) == "" && strings.HasPrefix(strings.ToLower(strings.TrimSpace(flat.Event)), "payment.") {
		flat.Status = strings.TrimPrefix(strings.ToLower(strings.TrimSpace(flat.Event)), "payment.")
	}
	return &flat, nil
}

// ParseAulaaPaidAt parses Aulaa's ISO-8601/RFC3339 paid_at timestamp and falls back when empty or invalid.
func ParseAulaaPaidAt(raw string, fallback time.Time) time.Time {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return fallback.UTC()
	}
	for _, layout := range []string{time.RFC3339Nano, time.RFC3339} {
		if parsed, err := time.Parse(layout, trimmed); err == nil {
			return parsed.UTC()
		}
	}
	return fallback.UTC()
}

// VerifyAulaaSignature validates the raw body HMAC-SHA256 against X-Webhook-Signature
func VerifyAulaaSignature(rawBody []byte, signatureHeader string, webhookSecret string) bool {
	if len(rawBody) == 0 || strings.TrimSpace(signatureHeader) == "" || strings.TrimSpace(webhookSecret) == "" {
		return false
	}

	mac := hmac.New(sha256.New, []byte(strings.TrimSpace(webhookSecret)))
	mac.Write(rawBody)
	expectedSignature := hex.EncodeToString(mac.Sum(nil))

	cleanSignature := strings.ToLower(strings.TrimSpace(signatureHeader))
	cleanExpected := strings.ToLower(expectedSignature)

	return subtle.ConstantTimeCompare([]byte(cleanExpected), []byte(cleanSignature)) == 1
}

// CreateAulaaPayment initializes an online payment checkout on Aulaa.co
func CreateAulaaPayment(cfg AulaaConfig, req AulaaCreatePaymentRequest) (*AulaaCreatePaymentResponse, error) {
	if cfg.APIKey == "" {
		return nil, fmt.Errorf("AULAA_API_KEY belum dikonfigurasi pada pengaturan platform")
	}
	if err := validateAulaaBaseURLScheme(cfg.BaseURL); err != nil {
		return nil, err
	}

	req.PaymentMethod = ResolveAulaaAPIMethodCode(req.PaymentMethod)
	// Aulaa docs require amount as whole Rupiah integer
	req.Amount = math.Round(req.Amount)

	cleanBase := strings.TrimRight(strings.TrimSpace(cfg.BaseURL), "/")
	endpoint := fmt.Sprintf("%s/payments", cleanBase)
	payloadBytes, err := json.Marshal(req)
	if err != nil {
		return nil, fmt.Errorf("gagal menyusun payload request aulaa: %w", err)
	}

	httpReq, err := http.NewRequest(http.MethodPost, endpoint, bytes.NewBuffer(payloadBytes))
	if err != nil {
		return nil, fmt.Errorf("gagal membuat http request ke aulaa: %w", err)
	}

	httpReq.Header.Set("Authorization", fmt.Sprintf("Bearer %s", cfg.APIKey))
	httpReq.Header.Set("Content-Type", "application/json")
	httpReq.Header.Set("Accept", "application/json")

	resp, err := safeAulaaHTTPClient.Do(httpReq)
	if err != nil {
		return nil, fmt.Errorf("koneksi ke api aulaa.co gagal: %w", err)
	}
	defer resp.Body.Close()

	respBody, err := io.ReadAll(io.LimitReader(resp.Body, MaxAulaaResponseBodySize))
	if err != nil {
		return nil, fmt.Errorf("gagal membaca respon dari aulaa.co: %w", err)
	}

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return nil, fmt.Errorf("aulaa api mengembalikan error (HTTP %d): %s", resp.StatusCode, string(respBody))
	}

	var paymentResp AulaaCreatePaymentResponse
	if err := json.Unmarshal(respBody, &paymentResp); err != nil {
		return nil, fmt.Errorf("gagal membedah json respon aulaa: %w (raw: %s)", err, string(respBody))
	}

	return &paymentResp, nil
}

// CheckAulaaPaymentStatus retrieves the latest payment state from Aulaa.co
func CheckAulaaPaymentStatus(cfg AulaaConfig, paymentID string) (*AulaaPaymentStatusResponse, error) {
	if cfg.APIKey == "" {
		return nil, fmt.Errorf("AULAA_API_KEY belum dikonfigurasi")
	}
	if err := validateAulaaBaseURLScheme(cfg.BaseURL); err != nil {
		return nil, err
	}
	cleanPaymentID := strings.TrimSpace(paymentID)
	if cleanPaymentID == "" {
		return nil, fmt.Errorf("paymentID kosong")
	}

	cleanBase := strings.TrimRight(strings.TrimSpace(cfg.BaseURL), "/")
	endpoint := fmt.Sprintf("%s/payments/%s", cleanBase, url.PathEscape(cleanPaymentID))
	httpReq, err := http.NewRequest(http.MethodGet, endpoint, nil)
	if err != nil {
		return nil, fmt.Errorf("gagal membuat request cek status: %w", err)
	}

	httpReq.Header.Set("Authorization", fmt.Sprintf("Bearer %s", cfg.APIKey))
	httpReq.Header.Set("Accept", "application/json")

	resp, err := safeAulaaHTTPClient.Do(httpReq)
	if err != nil {
		return nil, fmt.Errorf("gagal menghubungi aulaa: %w", err)
	}
	defer resp.Body.Close()

	respBody, err := io.ReadAll(io.LimitReader(resp.Body, MaxAulaaResponseBodySize))
	if err != nil {
		return nil, fmt.Errorf("gagal membaca respon cek status aulaa: %w", err)
	}

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return nil, fmt.Errorf("aulaa status api error (HTTP %d): %s", resp.StatusCode, string(respBody))
	}

	var statusResp AulaaPaymentStatusResponse
	if err := json.Unmarshal(respBody, &statusResp); err != nil {
		return nil, fmt.Errorf("gagal membedah respon status aulaa: %w", err)
	}

	return &statusResp, nil
}

var aulaaMethodsCache = struct {
	mu        sync.RWMutex
	cacheKey  string
	expiresAt time.Time
	items     []AulaaPaymentMethodItem
}{}

// InvalidateAulaaMethodsCache clears the in-memory cached live methods list (called after credential updates/test).
func InvalidateAulaaMethodsCache() {
	aulaaMethodsCache.mu.Lock()
	aulaaMethodsCache.cacheKey = ""
	aulaaMethodsCache.expiresAt = time.Time{}
	aulaaMethodsCache.items = nil
	aulaaMethodsCache.mu.Unlock()
}

func normalizeAulaaMethodItems(raw []AulaaPaymentMethodItem) []AulaaPaymentMethodItem {
	out := make([]AulaaPaymentMethodItem, 0, len(raw))
	for _, item := range raw {
		if item.IsAvailable != nil && !*item.IsAvailable {
			continue
		}
		item.Code = strings.ToLower(strings.TrimSpace(item.Code))
		if item.Code == "" {
			continue
		}
		if item.Category == "" {
			item.Category = ResolveAulaaChannelCategory(item.Code, item.Type)
		}
		out = append(out, item)
	}
	return out
}

// GetCachedAulaaPaymentMethods retrieves live active methods from Aulaa with a short 2-minute TTL cache.
func GetCachedAulaaPaymentMethods(cfg AulaaConfig) ([]AulaaPaymentMethodItem, error) {
	if cfg.APIKey == "" {
		return nil, fmt.Errorf("AULAA_API_KEY belum dikonfigurasi")
	}
	keyHash := sha256.Sum256([]byte(strings.TrimSpace(cfg.BaseURL) + "|" + cfg.APIKey))
	cacheKey := hex.EncodeToString(keyHash[:8])
	now := time.Now()

	aulaaMethodsCache.mu.RLock()
	if aulaaMethodsCache.cacheKey == cacheKey && now.Before(aulaaMethodsCache.expiresAt) {
		cloned := make([]AulaaPaymentMethodItem, len(aulaaMethodsCache.items))
		copy(cloned, aulaaMethodsCache.items)
		aulaaMethodsCache.mu.RUnlock()
		return cloned, nil
	}
	aulaaMethodsCache.mu.RUnlock()

	items, err := GetAulaaPaymentMethods(cfg)
	if err != nil {
		return nil, err
	}

	aulaaMethodsCache.mu.Lock()
	aulaaMethodsCache.cacheKey = cacheKey
	aulaaMethodsCache.expiresAt = now.Add(2 * time.Minute)
	aulaaMethodsCache.items = append([]AulaaPaymentMethodItem(nil), items...)
	aulaaMethodsCache.mu.Unlock()

	return items, nil
}

// GetAulaaPaymentMethods retrieves the list of active payment methods from GET /v1/payments/methods
func GetAulaaPaymentMethods(cfg AulaaConfig) ([]AulaaPaymentMethodItem, error) {
	if cfg.APIKey == "" {
		return nil, fmt.Errorf("AULAA_API_KEY belum dikonfigurasi")
	}
	if err := validateAulaaBaseURLScheme(cfg.BaseURL); err != nil {
		return nil, err
	}

	cleanBase := strings.TrimRight(strings.TrimSpace(cfg.BaseURL), "/")
	endpoint := fmt.Sprintf("%s/payments/methods", cleanBase)
	httpReq, err := http.NewRequest(http.MethodGet, endpoint, nil)
	if err != nil {
		return nil, fmt.Errorf("gagal membuat request metode pembayaran: %w", err)
	}

	httpReq.Header.Set("Authorization", fmt.Sprintf("Bearer %s", cfg.APIKey))
	httpReq.Header.Set("Accept", "application/json")

	resp, err := safeAulaaHTTPClient.Do(httpReq)
	if err != nil {
		return nil, fmt.Errorf("gagal menghubungi api aulaa.co: %w", err)
	}
	defer resp.Body.Close()

	respBody, err := io.ReadAll(io.LimitReader(resp.Body, MaxAulaaResponseBodySize))
	if err != nil {
		return nil, fmt.Errorf("gagal membaca respon metode pembayaran aulaa: %w", err)
	}

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return nil, fmt.Errorf("aulaa methods api error (HTTP %d): %s", resp.StatusCode, string(respBody))
	}

	// Official Aulaa v1 docs format: { "country": "ID", "currency": "IDR", "methods": [...] }
	// Also supports legacy envelope { "success": true, "data": [...] } or direct array [...].
	var envelope struct {
		Success bool                     `json:"success"`
		Message string                   `json:"message"`
		Methods []AulaaPaymentMethodItem `json:"methods"`
		Data    []AulaaPaymentMethodItem `json:"data"`
	}
	if err := json.Unmarshal(respBody, &envelope); err == nil {
		if len(envelope.Methods) > 0 {
			return normalizeAulaaMethodItems(envelope.Methods), nil
		}
		if len(envelope.Data) > 0 {
			return normalizeAulaaMethodItems(envelope.Data), nil
		}
		if envelope.Methods != nil || envelope.Data != nil {
			return []AulaaPaymentMethodItem{}, nil
		}
	}

	var directList []AulaaPaymentMethodItem
	if err := json.Unmarshal(respBody, &directList); err == nil {
		return normalizeAulaaMethodItems(directList), nil
	}

	return nil, fmt.Errorf("gagal membedah data metode pembayaran: raw response=%s", string(respBody))
}

// CancelAulaaPayment cancels an active pending payment via POST /v1/payments/{id}/cancel
func CancelAulaaPayment(cfg AulaaConfig, paymentID string) error {
	if cfg.APIKey == "" {
		return fmt.Errorf("AULAA_API_KEY belum dikonfigurasi")
	}
	if err := validateAulaaBaseURLScheme(cfg.BaseURL); err != nil {
		return err
	}
	cleanPaymentID := strings.TrimSpace(paymentID)
	if cleanPaymentID == "" {
		return fmt.Errorf("paymentID kosong")
	}

	cleanBase := strings.TrimRight(strings.TrimSpace(cfg.BaseURL), "/")
	endpoint := fmt.Sprintf("%s/payments/%s/cancel", cleanBase, url.PathEscape(cleanPaymentID))
	httpReq, err := http.NewRequest(http.MethodPost, endpoint, nil)
	if err != nil {
		return fmt.Errorf("gagal membuat request cancel payment: %w", err)
	}

	httpReq.Header.Set("Authorization", fmt.Sprintf("Bearer %s", cfg.APIKey))
	httpReq.Header.Set("Accept", "application/json")

	resp, err := safeAulaaHTTPClient.Do(httpReq)
	if err != nil {
		return fmt.Errorf("gagal menghubungi aulaa: %w", err)
	}
	defer resp.Body.Close()

	respBody, err := io.ReadAll(io.LimitReader(resp.Body, MaxAulaaResponseBodySize))
	if err != nil {
		return fmt.Errorf("gagal membaca respon cancel aulaa: %w", err)
	}

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("aulaa cancel api error (HTTP %d): %s", resp.StatusCode, string(respBody))
	}

	return nil
}


