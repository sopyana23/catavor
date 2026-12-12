package models

import (
	"time"
)

// Report represents a violation or complaint submitted by a user for a Catalog or specific Item
type Report struct {
	ID                  uint       `gorm:"primaryKey;autoIncrement" json:"id"`
	ReportNumber        string     `gorm:"size:50;uniqueIndex;not null" json:"report_number"`
	TargetType          string     `gorm:"size:50;index;not null" json:"target_type"` // 'catalog' | 'item'
	StoreID             uint       `gorm:"index;not null" json:"store_id"`
	ProductID           *uint      `gorm:"index" json:"product_id,omitempty"` // Universal product foreign key
	FaunaID             *uint      `gorm:"index" json:"fauna_id,omitempty"`   // Legacy backward-compatible field
	StoreSlug           string     `gorm:"size:255;not null" json:"store_slug"`
	StoreTitle          string     `gorm:"size:255;not null" json:"store_title"`
	ItemName            string     `gorm:"size:255" json:"item_name,omitempty"`
	ItemType            string     `gorm:"size:50" json:"item_type,omitempty"`
	ReasonCategory      string     `gorm:"size:100;index;not null" json:"reason_category"`
	ReasonLabel         string     `gorm:"size:255;not null" json:"reason_label"`
	Description         string     `gorm:"type:text" json:"description"`
	ReporterEmail       string     `gorm:"size:255" json:"reporter_email"`
	ReporterIP          string     `gorm:"size:100" json:"reporter_ip"`
	ReporterUserAgent   string     `gorm:"type:text" json:"reporter_user_agent"`
	Status              string     `gorm:"size:50;default:'pending';index" json:"status"` // pending | investigating | re_review | action_taken | resolved | dismissed | rejected | banned
	AdminNotes          string     `gorm:"type:text" json:"admin_notes"`                  // Catatan audit internal admin (tidak dikirim ke merchant)
	OfficialReason      string     `gorm:"type:text;default:''" json:"official_reason"`   // Alasan resmi yang disampaikan ke merchant (email & in-app)
	SuspendDurationDays int        `gorm:"default:0" json:"suspend_duration_days"`
	ActionTaken         string     `gorm:"size:100;default:'none'" json:"action_taken"` // none | warning_issued | item_needs_fix | item_locked | item_hidden | item_banned | item_restored | catalog_suspended | catalog_banned | account_banned | catalog_reactivated
	ReviewedBy          *uint      `gorm:"index" json:"reviewed_by,omitempty"`
	ReviewedAt          *time.Time `json:"reviewed_at,omitempty"`
	CreatedAt           time.Time  `gorm:"index" json:"created_at"`
	UpdatedAt           time.Time  `json:"updated_at"`

	// Relations
	Store   *Store   `gorm:"foreignKey:StoreID;constraint:OnDelete:CASCADE" json:"store,omitempty"`
	Product *Product `gorm:"foreignKey:ProductID;constraint:OnDelete:SET NULL;" json:"product,omitempty"`
	Fauna   *Product `gorm:"foreignKey:FaunaID;constraint:OnDelete:SET NULL;" json:"fauna,omitempty"`
}

// GetTargetProductID returns the effective target product ID regardless of which column is populated.
func (r *Report) GetTargetProductID() *uint {
	if r.ProductID != nil && *r.ProductID > 0 {
		return r.ProductID
	}
	return r.FaunaID
}
