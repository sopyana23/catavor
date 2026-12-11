package models

import (
	"time"

	"gorm.io/datatypes"
)

// TelegramBot represents a dynamically configured Telegram Bot registered by Platform Admins.
// TokenEncrypted stores an AES-256-GCM sealed bot token and is strictly excluded from JSON output.
type TelegramBot struct {
	ID               uint       `gorm:"primaryKey;autoIncrement" json:"id"`
	Name             string     `gorm:"size:120;not null" json:"name"`
	BotUsername      string     `gorm:"size:120;not null;default:''" json:"bot_username"`
	TokenEncrypted   string     `gorm:"type:text;not null" json:"-"`
	TokenMasked      string     `gorm:"size:64;not null" json:"token_masked"`
	TokenFingerprint string     `gorm:"size:64;uniqueIndex;not null" json:"-"`
	Description      string     `gorm:"size:255;not null;default:''" json:"description"`
	IsActive         bool       `gorm:"default:true;index;not null" json:"is_active"`
	LastVerifiedAt   *time.Time `json:"last_verified_at,omitempty"`
	LastError        string     `gorm:"type:text;not null;default:''" json:"last_error"`
	CreatedAt        time.Time  `gorm:"not null" json:"created_at"`
	UpdatedAt        time.Time  `gorm:"not null" json:"updated_at"`
}

func (TelegramBot) TableName() string {
	return "telegram_bots"
}

// TelegramGroup represents a target Telegram group, supergroup, or channel with per-chat anti-spam pacing.
type TelegramGroup struct {
	ID               uint       `gorm:"primaryKey;autoIncrement" json:"id"`
	DefaultBotID     uint       `gorm:"not null;index:idx_tg_group_default_bot" json:"default_bot_id"`
	Name             string     `gorm:"size:140;not null" json:"name"`
	ChatID           string     `gorm:"size:64;uniqueIndex;not null" json:"chat_id"`
	ChatType         string     `gorm:"size:32;not null;default:'supergroup'" json:"chat_type"` // group | supergroup | channel
	IsForum          bool       `gorm:"default:true;not null" json:"is_forum"`
	MinIntervalMs    int        `gorm:"default:3500;not null" json:"min_interval_ms"` // Per-chat rate limit spacing (default 3.5s < Telegram 20 msg/min/group limit)
	RateLimitedUntil *time.Time `gorm:"index" json:"rate_limited_until,omitempty"`
	IsActive         bool       `gorm:"default:true;index;not null" json:"is_active"`
	CreatedAt        time.Time  `gorm:"not null" json:"created_at"`
	UpdatedAt        time.Time  `gorm:"not null" json:"updated_at"`

	DefaultBot *TelegramBot    `gorm:"foreignKey:DefaultBotID;constraint:OnDelete:RESTRICT" json:"default_bot,omitempty"`
	Topics     []TelegramTopic `gorm:"foreignKey:GroupID;constraint:OnDelete:CASCADE" json:"topics,omitempty"`
}

func (TelegramGroup) TableName() string {
	return "telegram_groups"
}

// TelegramTopic maps a Telegram forum topic (message_thread_id, 0 = General) inside a group
// to subscribed platform event categories and anti-spam dispatch rules.
type TelegramTopic struct {
	ID              uint           `gorm:"primaryKey;autoIncrement" json:"id"`
	GroupID         uint           `gorm:"not null;index:idx_tg_topic_group;uniqueIndex:uidx_tg_group_thread,priority:1" json:"group_id"`
	BotOverrideID   *uint          `gorm:"index" json:"bot_override_id,omitempty"`
	Name            string         `gorm:"size:140;not null" json:"name"`
	ThreadID        int            `gorm:"not null;default:0;uniqueIndex:uidx_tg_group_thread,priority:2" json:"thread_id"`
	EventCategories datatypes.JSON `gorm:"type:jsonb;not null" json:"event_categories"` // JSON array of event category codes
	DispatchMode    string         `gorm:"size:32;not null;default:'smart_digest'" json:"dispatch_mode"` // smart_digest | instant_paced
	BurstWindowSec  int            `gorm:"not null;default:20" json:"burst_window_sec"`
	MinSeverity     string         `gorm:"size:24;not null;default:'info'" json:"min_severity"` // info | warning | critical
	IsActive        bool           `gorm:"default:true;index;not null" json:"is_active"`
	CreatedAt       time.Time      `gorm:"not null" json:"created_at"`
	UpdatedAt       time.Time      `gorm:"not null" json:"updated_at"`

	Group       *TelegramGroup `gorm:"foreignKey:GroupID;constraint:OnDelete:CASCADE" json:"group,omitempty"`
	BotOverride *TelegramBot   `gorm:"foreignKey:BotOverrideID;constraint:OnDelete:SET NULL" json:"bot_override,omitempty"`
}

func (TelegramTopic) TableName() string {
	return "telegram_topics"
}

// TelegramOutboxLog is the transactional outbox record persisted BEFORE delivery to Telegram.
// Snapshot columns guarantee monitoring history remains intact even if a bot, group, or topic is later renamed or deleted.
type TelegramOutboxLog struct {
	ID                  uint64         `gorm:"primaryKey;autoIncrement" json:"id"`
	BotID               *uint          `gorm:"index:idx_tg_outbox_bot_status,priority:1" json:"bot_id,omitempty"`
	BotNameSnapshot     string         `gorm:"size:120;not null;default:''" json:"bot_name_snapshot"`
	BotUsernameSnapshot string         `gorm:"size:120;not null;default:''" json:"bot_username_snapshot"`
	GroupID             *uint          `gorm:"index:idx_tg_outbox_group_status,priority:1" json:"group_id,omitempty"`
	GroupNameSnapshot   string         `gorm:"size:140;not null;default:''" json:"group_name_snapshot"`
	ChatIDSnapshot      string         `gorm:"size:64;not null;index" json:"chat_id_snapshot"`
	TopicID             *uint          `gorm:"index:idx_tg_outbox_topic_status,priority:1" json:"topic_id,omitempty"`
	TopicNameSnapshot   string         `gorm:"size:140;not null;default:''" json:"topic_name_snapshot"`
	ThreadIDSnapshot    int            `gorm:"not null;default:0" json:"thread_id_snapshot"`
	EventCategory       string         `gorm:"size:50;not null;index" json:"event_category"`
	EventKey            string         `gorm:"size:100;not null;index" json:"event_key"`
	Severity            string         `gorm:"size:24;not null;default:'info'" json:"severity"` // info | warning | critical
	DedupKey            string         `gorm:"size:191;not null;default:'';index" json:"dedup_key,omitempty"`
	Title               string         `gorm:"size:200;not null;default:''" json:"title"`
	MessageText         string         `gorm:"type:text;not null" json:"message_text"`
	BatchCount          int            `gorm:"not null;default:1" json:"batch_count"`
	BatchItems          datatypes.JSON `gorm:"type:jsonb" json:"batch_items,omitempty"`
	Status              string         `gorm:"size:32;not null;default:'queued';index:idx_tg_outbox_status_sched,priority:1;index:idx_tg_outbox_bot_status,priority:2;index:idx_tg_outbox_group_status,priority:2;index:idx_tg_outbox_topic_status,priority:2" json:"status"` // queued | processing | sent | rate_limited | failed | cancelled
	Attempts            int            `gorm:"not null;default:0" json:"attempts"`
	MaxAttempts         int            `gorm:"not null;default:5" json:"max_attempts"`
	HTTPStatus          int            `gorm:"not null;default:0" json:"http_status"`
	TelegramMessageID   int64          `gorm:"not null;default:0" json:"telegram_message_id"`
	RetryAfterSec       int            `gorm:"not null;default:0" json:"retry_after_sec"`
	LastError           string         `gorm:"type:text;not null;default:''" json:"last_error"`
	ScheduledAt         time.Time      `gorm:"not null;index:idx_tg_outbox_status_sched,priority:2" json:"scheduled_at"`
	LockedAt            *time.Time     `json:"locked_at,omitempty"`
	SentAt              *time.Time     `gorm:"index" json:"sent_at,omitempty"`
	CreatedAt           time.Time      `gorm:"not null;index:idx_tg_outbox_created,sort:desc" json:"created_at"`
	UpdatedAt           time.Time      `gorm:"not null" json:"updated_at"`

	Bot   *TelegramBot   `gorm:"foreignKey:BotID;constraint:OnDelete:SET NULL" json:"-"`
	Group *TelegramGroup `gorm:"foreignKey:GroupID;constraint:OnDelete:SET NULL" json:"-"`
	Topic *TelegramTopic `gorm:"foreignKey:TopicID;constraint:OnDelete:SET NULL" json:"-"`
}

func (TelegramOutboxLog) TableName() string {
	return "telegram_outbox_logs"
}

// DatabaseBackupPolicy holds the singleton SLA & alerting rule configuration for
// automated database backups (expected cadence, grace window, and notification switches).
type DatabaseBackupPolicy struct {
	ID                          uint       `gorm:"primaryKey" json:"id"`
	ExpectedIntervalHours       int        `gorm:"not null;default:6" json:"expected_interval_hours"`
	GraceMinutes                int        `gorm:"not null;default:60" json:"grace_minutes"`
	PITRBasebackupIntervalHours int        `gorm:"not null;default:24" json:"pitr_basebackup_interval_hours"`
	NotifyOnSuccess             bool       `gorm:"not null;default:true" json:"notify_on_success"`
	NotifyOnFailure             bool       `gorm:"not null;default:true" json:"notify_on_failure"`
	WatchdogEnabled             bool       `gorm:"not null;default:true" json:"watchdog_enabled"`
	LastReconciledStateTS       string     `gorm:"size:64;not null;default:''" json:"-"`
	LastOverdueAlertAt          *time.Time `json:"last_overdue_alert_at,omitempty"`
	CreatedAt                   time.Time  `gorm:"not null" json:"created_at"`
	UpdatedAt                   time.Time  `gorm:"not null" json:"updated_at"`
}

func (DatabaseBackupPolicy) TableName() string {
	return "database_backup_policies"
}

// DatabaseBackupRun records every database backup execution (success, failed, or SLA overdue)
// so Platform Admins have a durable, queryable audit trail alongside Telegram topic alerts.
type DatabaseBackupRun struct {
	ID             uint64    `gorm:"primaryKey;autoIncrement" json:"id"`
	JobKind        string    `gorm:"size:50;not null;index:idx_db_backup_kind_created,priority:1" json:"job_kind"`
	Status         string    `gorm:"size:24;not null;index:idx_db_backup_status_created,priority:1" json:"status"`
	TriggerSource  string    `gorm:"size:32;not null;default:'cron'" json:"trigger_source"`
	ArtifactName   string    `gorm:"size:255;not null;default:''" json:"artifact_name"`
	SizeBytes      int64     `gorm:"not null;default:0" json:"size_bytes"`
	ChecksumSHA256 string    `gorm:"size:64;not null;default:''" json:"checksum_sha256"`
	DurationMs     int64     `gorm:"not null;default:0" json:"duration_ms"`
	EncryptedGPG   bool      `gorm:"not null;default:false" json:"encrypted_gpg"`
	R2Synced       bool      `gorm:"not null;default:false" json:"r2_synced"`
	ErrorMessage   string    `gorm:"type:text;not null;default:''" json:"error_message"`
	FinishedAt     time.Time `gorm:"not null" json:"finished_at"`
	CreatedAt      time.Time `gorm:"not null;index:idx_db_backup_kind_created,priority:2,sort:desc;index:idx_db_backup_status_created,priority:2,sort:desc" json:"created_at"`
}

func (DatabaseBackupRun) TableName() string {
	return "database_backup_runs"
}
