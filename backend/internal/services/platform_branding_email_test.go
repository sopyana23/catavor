package services

import (
	"os"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/database"
	"catavor-backend/internal/models"

	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func TestResolveEmailPlatformBranding_PrecedenceAndHTMLHeader(t *testing.T) {
	origDB := database.DB
	t.Cleanup(func() {
		database.DB = origDB
		InvalidateEmailBrandingCache()
	})
	t.Setenv("APP_URL", "https://catavor.com")

	db, err := gorm.Open(sqlite.Open("file::memory:"), &gorm.Config{
		Logger:  logger.Default.LogMode(logger.Silent),
		NowFunc: func() time.Time { return time.Now().UTC() },
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(&models.Setting{}); err != nil {
		t.Fatalf("migrate setting: %v", err)
	}
	database.DB = db

	// Case 1: SVG & data URIs ignored, falls back to primary logo converted to absolute URL.
	db.Create(&models.Setting{Key: "platform_logo_email_url", Value: "/storage/platform/branding/vector.svg"})
	db.Create(&models.Setting{Key: "platform_logo_dark_url", Value: "data:image/png;base64,AAAA"})
	db.Create(&models.Setting{Key: "platform_logo_primary_url", Value: "/storage/platform/branding/primary.png"})
	InvalidateEmailBrandingCache()

	_, resolvedURL := ResolveEmailPlatformBranding()
	if resolvedURL != "https://catavor.com/storage/platform/branding/primary.png" {
		t.Fatalf("expected fallback to absolute primary URL, got %q", resolvedURL)
	}

	// Case 2: Valid raster email logo overrides dark & primary.
	db.Model(&models.Setting{}).Where("key = ?", "platform_logo_email_url").Update("value", "/storage/platform/branding/email-header.png")
	InvalidateEmailBrandingCache()

	_, htmlBody := BuildWarningEmail("Toko Test", "Pelanggaran Uji", "Peringatan", "Lengkapi data", "RPT-99", "Admin Uji")
	wantImg := `<img src="https://catavor.com/storage/platform/branding/email-header.png"`
	if !strings.Contains(htmlBody, wantImg) {
		t.Fatalf("expected email HTML to contain %s, got:\n%s", wantImg, htmlBody)
	}

	// Verify BuildEmailHeaderBrandCell also embeds the email branding header logo (used by OTP & system emails).
	cell := BuildEmailHeaderBrandCell()
	if !strings.Contains(cell, wantImg) {
		t.Fatalf("expected BuildEmailHeaderBrandCell to contain %s, got %s", wantImg, cell)
	}

	// Case 3: When falling back to primary logo (light-bg asset), header cell provides bright contrast plate.
	db.Model(&models.Setting{}).Where("key = ?", "platform_logo_email_url").Update("value", "")
	InvalidateEmailBrandingCache()
	fallbackCell := BuildEmailHeaderBrandCell()
	if !strings.Contains(fallbackCell, "background-color: #ffffff") || !strings.Contains(fallbackCell, "primary.png") {
		t.Fatalf("expected primary logo fallback to render contrast backing, got %s", fallbackCell)
	}
	_ = os.Getenv("APP_URL")
}
