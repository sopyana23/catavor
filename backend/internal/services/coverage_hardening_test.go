package services

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/models"
	"catavor-backend/internal/storage"

	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func openHardeningServiceDB(t *testing.T, dst ...any) *gorm.DB {
	t.Helper()
	db, err := gorm.Open(sqlite.Open("file::memory:"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("open sqlite: %v", err)
	}
	if err := db.AutoMigrate(dst...); err != nil {
		t.Fatalf("automigrate: %v", err)
	}
	return db
}

func TestResolveRequestHostAndStripHostPortEdgeCases(t *testing.T) {
	// Anti X-Forwarded-Host spoofing: raw Host header always takes precedence over fallback
	if got := ResolveRequestHost("Shop.Example.COM:443.", "attacker.evil.com"); got != "shop.example.com" {
		t.Fatalf("ResolveRequestHost host precedence = %q, want shop.example.com", got)
	}
	// Fallback used only when raw Host is empty
	if got := ResolveRequestHost("   ", "Tenant.MyStore.ID:8080."); got != "tenant.mystore.id" {
		t.Fatalf("ResolveRequestHost fallback = %q, want tenant.mystore.id", got)
	}
	// IPv6 bracketed, scheme, path/query stripping
	cases := map[string]string{
		"https://Toko.Co.ID:443/catalog?a=1#top": "toko.co.id",
		"http://[::1]:8000/":                     "::1",
		"[::1]":                                  "::1",
		"store.local:3000":                       "store.local",
		"example.com.":                           "example.com",
	}
	for raw, want := range cases {
		if got := StripHostPortAndDot(raw); got != want {
			t.Fatalf("StripHostPortAndDot(%q) = %q, want %q", raw, got, want)
		}
	}
}

func TestDefaultDomainDNSResolver_TimeoutAndCancelledContext(t *testing.T) {
	defaultRes := DefaultDomainDNSResolver{}
	if got := defaultRes.resolverTimeout(); got != 5*time.Second {
		t.Fatalf("default resolverTimeout = %v, want 5s", got)
	}
	customRes := DefaultDomainDNSResolver{Timeout: 250 * time.Millisecond}
	if got := customRes.resolverTimeout(); got != 250*time.Millisecond {
		t.Fatalf("custom resolverTimeout = %v, want 250ms", got)
	}

	// Pre-cancelled context exercises all three lookup wrappers deterministically offline
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if _, err := customRes.LookupTXT(ctx, "_catavor-verify.example.invalid"); err == nil {
		t.Fatalf("expected LookupTXT with cancelled ctx to fail")
	}
	if _, err := customRes.LookupCNAME(ctx, "shop.example.invalid"); err == nil {
		t.Fatalf("expected LookupCNAME with cancelled ctx to fail")
	}
	if _, err := customRes.LookupHost(ctx, "shop.example.invalid"); err == nil {
		t.Fatalf("expected LookupHost with cancelled ctx to fail")
	}
}

func TestCustomDomainTXTHostAndActiveStoreResolution(t *testing.T) {
	if got := BuildCustomDomainTXTFullHost("shop.katalogku.id"); got != "_catavor-verify.shop.katalogku.id" {
		t.Fatalf("BuildCustomDomainTXTFullHost(subdomain) = %q", got)
	}
	if got := BuildCustomDomainTXTFullHost("katalogku.co.id"); got != "_catavor-verify.katalogku.co.id" {
		t.Fatalf("BuildCustomDomainTXTFullHost(apex co.id) = %q", got)
	}

	cfg := &config.Config{AppURL: "https://catavor.com"}
	// Nil DB and platform host short-circuit cleanly
	if got, err := ResolveActiveStoreByCustomDomain(nil, cfg, "shop.example.com"); err != nil || got != nil {
		t.Fatalf("nil DB resolve = (%+v, %v), want (nil, nil)", got, err)
	}
	if got, err := ResolveActiveStoreByCustomDomain(openHardeningServiceDB(t, &models.Store{}), cfg, "catavor.com"); err != nil || got != nil {
		t.Fatalf("platform host resolve = (%+v, %v), want (nil, nil)", got, err)
	}

	db := openHardeningServiceDB(t, &models.Store{}, &models.SubscriptionPlan{})
	if err := db.Create(&models.SubscriptionPlan{
		Code:            "pro_business",
		Name:            "Pro Bisnis",
		HasCustomDomain: true,
		IsActive:        true,
	}).Error; err != nil {
		t.Fatalf("seed pro_business plan: %v", err)
	}
	if err := db.Create(&models.SubscriptionPlan{
		Code:            "free",
		Name:            "Gratis",
		HasCustomDomain: false,
		IsActive:        true,
	}).Error; err != nil {
		t.Fatalf("seed free plan: %v", err)
	}
	domActive := "aktif.tokoku.id"
	domPending := "pending.tokoku.id"
	domBanned := "banned.tokoku.id"
	domFree := "free.tokoku.id"
	futureExp := time.Now().UTC().Add(30 * 24 * time.Hour)
	verifiedNow := time.Now().UTC()

	activeStore := models.Store{
		Slug:                   "toko-aktif",
		StoreTitle:             "Toko Aktif",
		Plan:                   "pro_business",
		PlanStatus:             "active",
		PlanExpiresAt:          &futureExp,
		DormancyStatus:         "active",
		CustomDomain:           &domActive,
		CustomDomainStatus:     "active",
		CustomDomainVerifiedAt: &verifiedNow,
	}
	pendingStore := models.Store{
		Slug:               "toko-pending",
		StoreTitle:         "Toko Pending",
		Plan:               "pro_business",
		PlanStatus:         "active",
		PlanExpiresAt:      &futureExp,
		DormancyStatus:     "active",
		CustomDomain:       &domPending,
		CustomDomainStatus: "pending",
	}
	bannedStore := models.Store{
		Slug:                   "toko-banned",
		StoreTitle:             "Toko Banned",
		Plan:                   "pro_business",
		PlanStatus:             "active",
		PlanExpiresAt:          &futureExp,
		DormancyStatus:         "banned",
		IsSuspended:            true,
		CustomDomain:           &domBanned,
		CustomDomainStatus:     "active",
		CustomDomainVerifiedAt: &verifiedNow,
	}
	freeStore := models.Store{
		Slug:                   "toko-free",
		StoreTitle:             "Toko Free",
		Plan:                   "free",
		PlanStatus:             "active",
		DormancyStatus:         "active",
		CustomDomain:           &domFree,
		CustomDomainStatus:     "active",
		CustomDomainVerifiedAt: &verifiedNow,
	}
	for _, st := range []*models.Store{&activeStore, &pendingStore, &bannedStore, &freeStore} {
		if err := db.Create(st).Error; err != nil {
			t.Fatalf("create store %s: %v", st.Slug, err)
		}
	}

	resolved, err := ResolveActiveStoreByCustomDomain(db, cfg, "AKTIF.TOKOKU.ID:443.")
	if err != nil || resolved == nil || resolved.StoreSlug != "toko-aktif" || resolved.StoreID != activeStore.ID {
		t.Fatalf("expected active store resolved, got (%+v, %v)", resolved, err)
	}
	if got, err := ResolveActiveStoreByCustomDomain(db, cfg, domPending); err != nil || got != nil {
		t.Fatalf("pending domain must not resolve: (%+v, %v)", got, err)
	}
	if got, err := ResolveActiveStoreByCustomDomain(db, cfg, domBanned); err != nil || got != nil {
		t.Fatalf("suspended/banned domain must not resolve: (%+v, %v)", got, err)
	}
	if got, err := ResolveActiveStoreByCustomDomain(db, cfg, domFree); err != nil || got != nil {
		t.Fatalf("free plan without HasCustomDomain must not resolve: (%+v, %v)", got, err)
	}
}

func TestGenerateAndSendEmailChangeOTP_CooldownAndPurposeIsolation(t *testing.T) {
	origCfg := config.AppConfig
	config.AppConfig = &config.Config{AppEnv: "local"}
	t.Cleanup(func() { config.AppConfig = origCfg })

	db := openHardeningServiceDB(t, &models.EmailVerificationOTP{}, &models.Setting{})
	svc := InitOTPService(db)
	if GetOTPService() != svc {
		t.Fatalf("GetOTPService did not return initialized instance")
	}

	// 1. Blank email rejected
	if _, err := svc.GenerateAndSendEmailChangeOTP("   ", "Dzik"); err == nil {
		t.Fatalf("expected error for empty email")
	}

	// 2. Generates 6-digit OTP for email_change
	code, err := svc.GenerateAndSendEmailChangeOTP("Baru@Catavor.Test", "<script>alert(1)</script>")
	if err != nil {
		t.Fatalf("GenerateAndSendEmailChangeOTP failed: %v", err)
	}
	if len(code) != 6 {
		t.Fatalf("expected 6-digit OTP, got %q", code)
	}

	// 3. Atomic 60s cooldown blocks immediate retry
	if _, err := svc.GenerateAndSendEmailChangeOTP("baru@catavor.test", "User"); err == nil || !strings.Contains(err.Error(), "mohon tunggu") {
		t.Fatalf("expected 60s cooldown error on immediate retry, got: %v", err)
	}

	// 4. Cross-purpose isolation: email_change OTP cannot verify registration or password_reset
	if _, err := svc.VerifyOTP("baru@catavor.test", code, "registration"); err == nil {
		t.Fatalf("email_change OTP must NOT verify under registration purpose")
	}
	if _, err := svc.VerifyOTP("baru@catavor.test", code, "password_reset"); err == nil {
		t.Fatalf("email_change OTP must NOT verify under password_reset purpose")
	}

	// 5. Correct purpose mints one-time token; consuming once succeeds, replay fails
	token, err := svc.VerifyOTP("baru@catavor.test", code, "email_change")
	if err != nil || !strings.HasPrefix(token, "vt_") {
		t.Fatalf("VerifyOTP(email_change) failed: token=%q err=%v", token, err)
	}
	if svc.ValidateAndConsumeToken("baru@catavor.test", token, "registration") {
		t.Fatalf("token minted for email_change must NOT consume under registration")
	}
	if !svc.ValidateAndConsumeTokenInTx(nil, "baru@catavor.test", token, "email_change") {
		t.Fatalf("expected first ValidateAndConsumeTokenInTx to succeed")
	}
	if svc.ValidateAndConsumeToken("baru@catavor.test", token, "email_change") {
		t.Fatalf("replayed OTP verification token must be rejected")
	}
	if svc.ValidateAndConsumeTokenInTx(db, "", token, "email_change") || svc.ValidateAndConsumeTokenInTx(db, "baru@catavor.test", "", "email_change") {
		t.Fatalf("blank email or blank token must return false")
	}
}

func TestSubscriptionQuotaFreshPaymentFamilyAndHardDeleteLocal(t *testing.T) {
	// 1. resolveOrderPaymentFamily covers all payment families
	for mode, want := range map[string]string{
		"gateway_aulaa": "gateway_aulaa",
		"manual_qris":   "manual",
		"manual_bank":   "manual",
		"combined":      "combined",
		"maintenance":   "maintenance",
		"other":         "unknown",
	} {
		if got := resolveOrderPaymentFamily(mode); got != want {
			t.Fatalf("resolveOrderPaymentFamily(%q) = %q, want %q", mode, got, want)
		}
	}

	// 2. GetStoreQuotaInfoFresh bypasses cache and reads newly added products
	tmpDir := t.TempDir()
	origCfg := config.AppConfig
	cfg := &config.Config{
		AppEnv:             "local",
		StorageDriver:      "local",
		StorageLocalRoot:   filepath.Join(tmpDir, "public"),
		StoragePrivateRoot: filepath.Join(tmpDir, "private"),
		StoragePublicURL:   "https://catavor.com/storage",
	}
	config.AppConfig = cfg
	t.Cleanup(func() { config.AppConfig = origCfg })

	db := openHardeningServiceDB(t, &models.Store{}, &models.Product{}, &models.ProductImage{}, &models.SubscriptionPlan{})
	if err := db.Create(&models.SubscriptionPlan{
		Code:     "free",
		Name:     "Gratis",
		MaxItems: 15,
		IsActive: true,
	}).Error; err != nil {
		t.Fatal(err)
	}
	st := models.Store{Slug: "quota-fresh", StoreTitle: "Quota Fresh", Plan: "free", DormancyStatus: "active"}
	if err := db.Create(&st).Error; err != nil {
		t.Fatal(err)
	}
	localStrg := storage.NewLocalStorageService(cfg)
	q1, err := GetStoreQuotaInfoFresh(db, st.ID, localStrg)
	if err != nil || q1 == nil || q1.ActiveItemsCount != 0 {
		t.Fatalf("initial fresh quota = (%+v, %v), want 0 active items", q1, err)
	}

	if err := db.Create(&models.Product{StoreID: st.ID, Name: "Produk Baru", ProductType: "physical", IsActive: true}).Error; err != nil {
		t.Fatal(err)
	}
	archProd := models.Product{StoreID: st.ID, Name: "Produk Arsip", ProductType: "physical"}
	if err := db.Create(&archProd).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Model(&archProd).Update("is_active", false).Error; err != nil {
		t.Fatal(err)
	}
	lockedProd := models.Product{StoreID: st.ID, Name: "Produk Terkunci", ProductType: "physical", ModerationStatus: "locked"}
	if err := db.Create(&lockedProd).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Model(&lockedProd).Update("is_active", false).Error; err != nil {
		t.Fatal(err)
	}
	q2, err := GetStoreQuotaInfoFresh(db, st.ID, localStrg)
	if err != nil || q2 == nil || q2.ActiveItemsCount != 1 || q2.ArchivedItemsCount != 1 {
		t.Fatalf("after insert fresh quota = (%+v, %v), want active=1 archived=1", q2, err)
	}

	// 3. HardDeleteLocalStorageFile removes local physical file + companion thumb and refuses traversal
	relKey := "stores/1/products/2026/12/sample.webp"
	absPath := filepath.Join(cfg.StorageLocalRoot, filepath.FromSlash(relKey))
	thumbPath := filepath.Join(cfg.StorageLocalRoot, filepath.FromSlash(ProductThumbnailKeyFor(relKey)))
	if err := os.MkdirAll(filepath.Dir(absPath), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(absPath, []byte("webp-payload-bytes"), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(thumbPath, []byte("thumb-payload-bytes"), 0o644); err != nil {
		t.Fatal(err)
	}
	if _, err := HardDeleteLocalStorageFile("/storage/" + relKey); err != nil {
		t.Fatalf("HardDeleteLocalStorageFile failed: %v", err)
	}
	if _, statErr := os.Stat(absPath); !os.IsNotExist(statErr) {
		t.Fatalf("expected physical file removed, statErr=%v", statErr)
	}
	if _, statErr := os.Stat(thumbPath); !os.IsNotExist(statErr) {
		t.Fatalf("expected companion thumbnail removed, statErr=%v", statErr)
	}
	outsideFile := filepath.Join(tmpDir, "outside-secret.txt")
	if err := os.WriteFile(outsideFile, []byte("keep-me"), 0o644); err != nil {
		t.Fatal(err)
	}
	if _, err := HardDeleteLocalStorageFile("/storage/../outside-secret.txt"); err != nil {
		t.Fatalf("traversal call returned unexpected err: %v", err)
	}
	if _, statErr := os.Stat(outsideFile); statErr != nil {
		t.Fatalf("path traversal deleted file outside storage root: %v", statErr)
	}
}

func TestStoreDeletionGuardsAndCrossTenantIsolation(t *testing.T) {
	// 1. DeleteStoreRecords validation guards
	if err := DeleteStoreRecords(nil); err != nil {
		t.Fatalf("empty storeIDs should be nil no-op, got %v", err)
	}
	if err := DeleteStoreRecords(nil, 1); err == nil {
		t.Fatalf("nil tx must return error")
	}
	db := openHardeningServiceDB(t, &models.Store{}, &models.Product{}, &models.AdCampaign{})
	if err := DeleteStoreRecords(db, 1, 0); err == nil || !strings.Contains(err.Error(), "missing store ID") {
		t.Fatalf("store ID 0 must fail guard, got %v", err)
	}

	// 2. Cross-tenant AdCampaign FK guard blocks deleting store 1 if store 2 has campaign targeting store 1
	s1 := models.Store{Slug: "tenant-one", StoreTitle: "Tenant 1", DormancyStatus: "active"}
	s2 := models.Store{Slug: "tenant-two", StoreTitle: "Tenant 2", DormancyStatus: "active"}
	if err := db.Create(&s1).Error; err != nil {
		t.Fatal(err)
	}
	if err := db.Create(&s2).Error; err != nil {
		t.Fatal(err)
	}
	foreignCamp := models.AdCampaign{
		CampaignCode:  "CAMP-CROSS-01",
		StoreID:       s2.ID,
		AdSlotID:      1,
		CampaignName:  "Cross-tenant promo",
		TargetStoreID: &s1.ID,
		TargetID:      uint64(s1.ID),
		StartAt:       time.Now().UTC(),
		EndAt:         time.Now().UTC().Add(24 * time.Hour),
	}
	if err := db.Create(&foreignCamp).Error; err != nil {
		t.Fatal(err)
	}
	if err := DeleteStoreRecords(db, s1.ID); err == nil || !strings.Contains(err.Error(), "outside the deletion scope") {
		t.Fatalf("expected cross-tenant ad campaign guard error, got: %v", err)
	}

	// 3. QueueClosedAccountMedia & RemoveClosedAccountMedia input guards
	if err := QueueClosedAccountMedia(nil, 1, nil); err == nil {
		t.Fatalf("QueueClosedAccountMedia(nil tx) must error")
	}
	if err := QueueClosedAccountMedia(db, 0, nil); err == nil {
		t.Fatalf("QueueClosedAccountMedia(ownerID=0) must error")
	}
	if err := RemoveClosedAccountMedia(context.Background(), nil, nil, nil, 1); err == nil {
		t.Fatalf("RemoveClosedAccountMedia(nil db) must error")
	}
	if err := RemoveClosedAccountMedia(context.Background(), db, nil, nil, 0); err != nil {
		t.Fatalf("RemoveClosedAccountMedia(ownerID=0) should be no-op, got %v", err)
	}

	// 4. StoreScopedPublicMediaKey strict anti-IDOR tenant isolation
	if got := StoreScopedPublicMediaKey("/storage/stores/1/products/item.webp?v=2#top", 1, "products"); got != "stores/1/products/item.webp" {
		t.Fatalf("valid tenant key rejected: %q", got)
	}
	forbidden := []string{
		"/storage/stores/2/products/item.webp",     // foreign tenant IDOR
		"/storage/stores/1/billing/proof.webp",     // private billing subdir
		"/storage/private/stores/1/products/a.png", // private prefix
		"/storage/platform/branding/logo.webp",     // platform namespace
		"/storage/stores/1/products/../2/x.webp",   // traversal
	}
	for _, bad := range forbidden {
		if got := StoreScopedPublicMediaKey(bad, 1, "products", "branding"); got != "" {
			t.Fatalf("forbidden key %q must return empty, got %q", bad, got)
		}
	}
}

func TestMarshalCompactStoreThemeConfigAndDistinctRotatedKeyCollisionFallback(t *testing.T) {
	cfg := DefaultStoreThemeConfig("atelier")
	compact := MarshalCompactStoreThemeConfig(cfg)
	if !strings.Contains(compact, `"palette":"atelier"`) {
		t.Fatalf("MarshalCompactStoreThemeConfig unexpected output: %q", compact)
	}

	// Verify buildDistinctRotatedWebPKey guarantees a distinct 12-hex suffix when 8-hex matches oldKey
	payload := []byte("deterministic-webp-payload")
	first := buildRotatedWebPKey("stores/1/branding/2026/12/logo.webp", payload)
	second := buildDistinctRotatedWebPKey(first, payload)
	if second == first || !strings.HasSuffix(second, ".webp") {
		t.Fatalf("expected 12-hex collision fallback distinct from %q, got %q", first, second)
	}
}
