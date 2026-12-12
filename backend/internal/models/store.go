package models

import (
	"time"

	"gorm.io/datatypes"
)

type Store struct {
	ID                            uint           `gorm:"primaryKey;autoIncrement" json:"id"`
	UserID                        uint           `gorm:"index;not null" json:"user_id"`
	Slug                          string         `gorm:"size:255;uniqueIndex;not null" json:"slug"`
	StoreTitle                    string         `gorm:"size:255;not null" json:"store_title"`
	StoreSlogan                   string         `gorm:"type:text" json:"store_slogan"`
	PromoBanner                   string         `gorm:"type:text" json:"promo_banner"`
	WhatsappNumber                string         `gorm:"type:text" json:"whatsapp_number"`
	OfficialWebsite               string         `gorm:"size:255" json:"official_website"`
	StoreLogoURL                  string         `gorm:"type:text" json:"store_logo_url"`
	StoreCoverURL                 string         `gorm:"type:text;default:''" json:"store_cover_url"`
	StoreCoverPosition            string         `gorm:"size:16;default:'center'" json:"store_cover_position"`
	StoreTheme                    string         `gorm:"size:50;default:'navy'" json:"store_theme"`
	ThemeConfig                   datatypes.JSON `gorm:"type:jsonb" json:"theme_config,omitempty"`
	AboutTitle                    string         `gorm:"size:255" json:"about_title"`
	AboutSlogan                   string         `gorm:"type:text" json:"about_slogan"`
	AboutDescription              string         `gorm:"type:text" json:"about_description"`
	AboutCards                    datatypes.JSON `gorm:"type:jsonb" json:"about_cards"`
	AboutLocation                 string         `gorm:"type:text" json:"about_location"`
	AboutHours                    string         `gorm:"type:text" json:"about_hours"`
	ShowHours                     bool           `gorm:"default:false" json:"show_hours"`
	AboutDisclaimer               string         `gorm:"type:text" json:"about_disclaimer"`
	SocialLinks                   datatypes.JSON `gorm:"type:jsonb" json:"social_links"`
	Plan                          string         `gorm:"size:50;default:'free'" json:"plan"`
	NextPlanCode                  *string        `gorm:"size:50" json:"next_plan_code,omitempty"`
	PlanStatus                    string         `gorm:"size:50;default:'active'" json:"plan_status"` // active | grace_period | expired
	PlanExpiresAt                 *time.Time     `gorm:"index:idx_stores_plan_expires_at" json:"plan_expires_at,omitempty"`
	GracePeriodUntil              *time.Time     `json:"grace_period_until,omitempty"`
	PlanH7RemindedAt              *time.Time     `json:"plan_h7_reminded_at,omitempty"`
	PlanH1RemindedAt              *time.Time     `json:"plan_h1_reminded_at,omitempty"`
	StorageUsedBytes              int64          `gorm:"default:0" json:"storage_used_bytes"`
	ViewCount                     int64          `gorm:"default:0;index" json:"view_count"`
	TotalActionsCount             int64          `gorm:"default:0" json:"total_actions_count"`
	TrendingScore7D               int64          `gorm:"column:trending_score_7d;default:0;index" json:"trending_score_7d"`
	PrimaryProductType            string         `gorm:"size:50;default:'general';index" json:"primary_product_type"`
	IsFeatured                    bool           `gorm:"default:false;index" json:"is_featured"`
	CustomDomain                  *string        `gorm:"size:255" json:"custom_domain,omitempty"`
	CustomDomainStatus            string         `gorm:"size:50;default:'none'" json:"custom_domain_status"` // none | pending | verifying | active | failed | inactive_expired
	CustomDomainVerificationToken string         `gorm:"size:128;default:''" json:"custom_domain_verification_token,omitempty"`
	CustomDomainVerifiedAt        *time.Time     `json:"custom_domain_verified_at,omitempty"`
	CustomDomainLastCheckedAt     *time.Time     `json:"custom_domain_last_checked_at,omitempty"`
	CustomDomainError             string         `gorm:"type:text;default:''" json:"custom_domain_error,omitempty"`
	PaymentStatus                 string         `gorm:"size:50;default:'free_active'" json:"payment_status"`
	EnableWADirect                bool           `gorm:"default:true" json:"enable_wa_direct"`
	EnableWARekber                bool           `gorm:"default:true" json:"enable_wa_rekber"`
	Timezone                      string         `gorm:"size:64;default:'Asia/Jakarta'" json:"timezone"`
	RegistrationTimezone          string         `gorm:"size:50;default:'Asia/Jakarta'" json:"registration_timezone"`
	MasterCategories              datatypes.JSON `gorm:"type:jsonb" json:"master_categories"`
	MasterClasses                 datatypes.JSON `gorm:"type:jsonb" json:"master_classes"`
	MasterHabitats                datatypes.JSON `gorm:"type:jsonb" json:"master_habitats"`
	MasterStatuses                datatypes.JSON `gorm:"type:jsonb" json:"master_statuses"`
	MasterShippingCoverages       datatypes.JSON `gorm:"type:jsonb" json:"master_shipping_coverages"`
	LastActivityAt                time.Time      `gorm:"index;default:CURRENT_TIMESTAMP" json:"last_activity_at"`
	DormancyStatus                string         `gorm:"size:50;default:'active';index" json:"dormancy_status"` // active | warning_1 | warning_2 | suspended | purged
	DormancyWarning1SentAt        *time.Time     `json:"dormancy_warning1_sent_at,omitempty"`
	DormancyWarning2SentAt        *time.Time     `json:"dormancy_warning2_sent_at,omitempty"`
	DormancySuspendedAt           *time.Time     `json:"dormancy_suspended_at,omitempty"`
	DormancyBannedAt              *time.Time     `json:"dormancy_banned_at,omitempty"`
	SuspendedUntil                *time.Time     `gorm:"index:idx_stores_suspended_until" json:"suspended_until,omitempty"`
	StrikeCount                   int            `gorm:"default:0;index:idx_stores_strike_count" json:"strike_count"`
	StrikeAcknowledgedCount       int            `gorm:"default:0" json:"strike_acknowledged_count"`
	LastStrikeAt                  *time.Time     `json:"last_strike_at,omitempty"`
	SuspensionReason              string         `gorm:"size:100;default:'none';index" json:"suspension_reason,omitempty"` // none | dormancy | moderation_violation
	IsSuspended                   bool           `gorm:"default:false;index" json:"is_suspended"`
	IsBlacklisted                 bool           `gorm:"default:false;index" json:"is_blacklisted"`
	ReactivationToken             string         `gorm:"size:128;index" json:"-"`
	IsExemptFromDormancy          bool           `gorm:"default:false" json:"is_exempt_from_dormancy"`
	CreatedAt                     time.Time      `json:"created_at"`
	UpdatedAt                     time.Time      `json:"updated_at"`

	// Relations
	User       *User      `gorm:"foreignKey:UserID;constraint:OnDelete:CASCADE" json:"user,omitempty"`
	Products   []Product  `gorm:"foreignKey:StoreID;constraint:OnDelete:CASCADE" json:"products,omitempty"`
	Categories []Category `gorm:"foreignKey:StoreID;constraint:OnDelete:CASCADE" json:"categories,omitempty"`
}
