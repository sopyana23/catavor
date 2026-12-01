package models

import "time"

// PlatformFAQ stores dynamic frequently asked questions editable from Admin Pengelola
// and displayed uniformly across Desktop, Tablet, and Mobile public landing pages.
type PlatformFAQ struct {
	ID        uint      `gorm:"primaryKey;autoIncrement" json:"id"`
	Question  string    `gorm:"type:text;not null" json:"question"`
	Answer    string    `gorm:"type:text;not null" json:"answer"`
	Category  string    `gorm:"size:64;not null;default:'umum'" json:"category"`
	SortOrder int       `gorm:"not null;default:0;index:idx_platform_faqs_active_sort,priority:2" json:"sort_order"`
	IsActive  bool      `gorm:"not null;default:true;index:idx_platform_faqs_active_sort,priority:1" json:"is_active"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

func (PlatformFAQ) TableName() string {
	return "platform_faqs"
}
