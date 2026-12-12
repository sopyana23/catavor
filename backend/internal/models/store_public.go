package models

import (
	"strings"
	"time"
)

// PublicStoreView adalah representasi toko yang AMAN untuk dibaca pengunjung
// tanpa login (storefront publik).
//
// SECURITY (N-08): sebelumnya handler publik (mis. GET /api/products/:id)
// mengirim seluruh models.Store lewat relasi Preload("Store"), sehingga
// pengunjung anonim bisa membaca data operasional internal: is_blacklisted,
// suspension_reason, is_suspended, plan/plan_status, storage_used_bytes,
// dormancy_status, last_activity_at, dan user_id pemilik toko.
//
// DTO ini whitelist eksplisit: field yang boleh tampil di storefront saja.
// Field baru pada models.Store TIDAK otomatis bocor ke publik.
type PublicStoreView struct {
	ID                 uint      `json:"id"`
	Slug               string    `json:"slug"`
	StoreTitle         string    `json:"store_title"`
	StoreSlogan        string    `json:"store_slogan"`
	PromoBanner        string    `json:"promo_banner"`
	WhatsappNumber     string    `json:"whatsapp_number"`
	OfficialWebsite    string    `json:"official_website"`
	StoreLogoURL       string    `json:"store_logo_url"`
	StoreCoverURL      string    `json:"store_cover_url"`
	StoreCoverPosition string    `json:"store_cover_position"`
	StoreTheme         string    `json:"store_theme"`
	AboutTitle         string    `json:"about_title"`
	AboutSlogan        string    `json:"about_slogan"`
	AboutDescription   string    `json:"about_description"`
	AboutCards         string    `json:"about_cards,omitempty"`
	AboutLocation      string    `json:"about_location"`
	AboutHours         string    `json:"about_hours"`
	ShowHours          bool      `json:"show_hours"`
	AboutDisclaimer    string    `json:"about_disclaimer"`
	SocialLinks        string    `json:"social_links,omitempty"`
	CustomDomain       *string   `json:"custom_domain,omitempty"`
	CustomDomainStatus string    `json:"custom_domain_status,omitempty"`
	EnableWADirect     bool      `json:"enable_wa_direct"`
	EnableWARekber     bool      `json:"enable_wa_rekber"`
	ViewCount          int64     `json:"view_count"`
	TotalActionsCount  int64     `json:"total_actions_count"`
	PrimaryProductType string    `json:"primary_product_type"`
	IsFeatured         bool      `json:"is_featured"`
	IsVerified         bool      `json:"is_verified"`
	HasVerifiedBadge   bool      `json:"has_verified_badge"`
	CreatedAt          time.Time `json:"created_at"`
}

// HasActiveVerifiedBadge evaluates default Pro verified-badge eligibility from the store's active plan state.
func (s *Store) HasActiveVerifiedBadge() bool {
	if s == nil {
		return false
	}
	if s.IsSuspended || s.IsBlacklisted || strings.EqualFold(strings.TrimSpace(s.DormancyStatus), "banned") || strings.EqualFold(strings.TrimSpace(s.DormancyStatus), "suspended") {
		return false
	}
	planLower := strings.ToLower(strings.TrimSpace(s.Plan))
	if planLower == "" || planLower == "free" {
		return false
	}
	statusLower := strings.ToLower(strings.TrimSpace(s.PlanStatus))
	if statusLower == "expired" {
		return false
	}
	return true
}

// ToPublicView memetakan store ke representasi publik yang aman.
// Mengembalikan nil bila store nil, agar pemanggil bisa memakai `omitempty`.
func (s *Store) ToPublicView() *PublicStoreView {
	if s == nil {
		return nil
	}
	var pubDomain *string
	pubDomainStatus := ""
	if s.CustomDomain != nil && strings.TrimSpace(*s.CustomDomain) != "" && strings.EqualFold(strings.TrimSpace(s.CustomDomainStatus), "active") {
		cleanDomain := strings.ToLower(strings.TrimSpace(*s.CustomDomain))
		pubDomain = &cleanDomain
		pubDomainStatus = "active"
	}
	verified := s.HasActiveVerifiedBadge()
	return &PublicStoreView{
		ID:                 s.ID,
		Slug:               s.Slug,
		StoreTitle:         s.StoreTitle,
		StoreSlogan:        s.StoreSlogan,
		PromoBanner:        s.PromoBanner,
		WhatsappNumber:     s.WhatsappNumber,
		OfficialWebsite:    s.OfficialWebsite,
		StoreLogoURL:       s.StoreLogoURL,
		StoreCoverURL:      s.StoreCoverURL,
		StoreCoverPosition: s.StoreCoverPosition,
		StoreTheme:         s.StoreTheme,
		AboutTitle:         s.AboutTitle,
		AboutSlogan:        s.AboutSlogan,
		AboutDescription:   s.AboutDescription,
		AboutCards:         string(s.AboutCards),
		AboutLocation:      s.AboutLocation,
		AboutHours:         s.AboutHours,
		ShowHours:          s.ShowHours,
		AboutDisclaimer:    s.AboutDisclaimer,
		SocialLinks:        string(s.SocialLinks),
		CustomDomain:       pubDomain,
		CustomDomainStatus: pubDomainStatus,
		EnableWADirect:     s.EnableWADirect,
		EnableWARekber:     s.EnableWARekber,
		ViewCount:          s.ViewCount,
		TotalActionsCount:  s.TotalActionsCount,
		PrimaryProductType: s.PrimaryProductType,
		IsFeatured:         s.IsFeatured,
		IsVerified:         verified,
		HasVerifiedBadge:   verified,
		CreatedAt:          s.CreatedAt,
	}
}
