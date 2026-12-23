package models

import (
	"testing"
	"time"

	"golang.org/x/crypto/bcrypt"
	"gorm.io/datatypes"
)

func TestStoreHasActiveVerifiedBadge(t *testing.T) {
	for _, tc := range []struct {
		name  string
		store *Store
		want  bool
	}{
		{"missing store", nil, false},
		{"no plan", &Store{}, false},
		{"free", &Store{Plan: " Free "}, false},
		{"active pro", &Store{Plan: "Pro", PlanStatus: "active"}, true},
		{"expired", &Store{Plan: "pro", PlanStatus: " EXPIRED "}, false},
		{"suspended", &Store{Plan: "pro", IsSuspended: true}, false},
		{"blacklisted", &Store{Plan: "pro", IsBlacklisted: true}, false},
		{"banned", &Store{Plan: "pro", DormancyStatus: " Banned "}, false},
		{"inactive", &Store{Plan: "pro", DormancyStatus: "Suspended"}, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			if got := tc.store.HasActiveVerifiedBadge(); got != tc.want {
				t.Fatalf("HasActiveVerifiedBadge() = %t, want %t", got, tc.want)
			}
		})
	}
}

func TestUser_PasswordHashAndVerification(t *testing.T) {
	u := &User{}
	if err := u.SetPassword("Rahasia!2026Catavor"); err != nil {
		t.Fatalf("SetPassword err=%v", err)
	}
	if u.Password == "" || u.Password == "Rahasia!2026Catavor" {
		t.Fatal("expected hashed password")
	}
	if cost, err := bcrypt.Cost([]byte(u.Password)); err != nil || cost < 12 {
		t.Fatalf("SetPassword bcrypt cost = %d, want at least 12 (err=%v)", cost, err)
	}
	if !u.CheckPassword("Rahasia!2026Catavor") {
		t.Fatal("CheckPassword returned false for matching password")
	}
	if u.CheckPassword("WrongPassword!") {
		t.Fatal("CheckPassword returned true for wrong password")
	}

	// Bcrypt rejects passwords exceeding 72 bytes; verify error propagation.
	tooLong := string(make([]byte, 80))
	if err := u.SetPassword(tooLong); err == nil {
		t.Fatal("expected error for >72-byte password")
	}
}

func TestStore_ToPublicView(t *testing.T) {
	var nilStore *Store
	if got := nilStore.ToPublicView(); got != nil {
		t.Fatalf("nil Store.ToPublicView() = %+v, want nil", got)
	}

	pendingDomain := "Pending.Example.COM "
	sPending := &Store{
		ID:                 10,
		Slug:               "toko-uji",
		StoreTitle:         "Toko Uji",
		CustomDomain:       &pendingDomain,
		CustomDomainStatus: "pending",
		AboutCards:         datatypes.JSON(`[{"title":"A"}]`),
		SocialLinks:        datatypes.JSON(`{"instagram":"https://instagram.com/a"}`),
		EnableWADirect:     true,
	}
	vPending := sPending.ToPublicView()
	if vPending.CustomDomain != nil || vPending.CustomDomainStatus != "" {
		t.Fatalf("pending custom domain leaked: %v %q", vPending.CustomDomain, vPending.CustomDomainStatus)
	}
	if vPending.AboutCards == "" || vPending.SocialLinks == "" || !vPending.EnableWADirect {
		t.Fatalf("expected public fields preserved, got %+v", vPending)
	}

	activeDomain := "  Shop.Fauna.ID  "
	sActive := &Store{
		ID:                 11,
		Slug:               "toko-aktif",
		CustomDomain:       &activeDomain,
		CustomDomainStatus: "ACTIVE",
		PrimaryProductType: "fauna",
	}
	vActive := sActive.ToPublicView()
	if vActive.CustomDomain == nil || *vActive.CustomDomain != "shop.fauna.id" || vActive.CustomDomainStatus != "active" {
		t.Fatalf("active custom domain mismatch: domain=%v status=%q", vActive.CustomDomain, vActive.CustomDomainStatus)
	}
}

func TestNotification_SanitizedForRecipient(t *testing.T) {
	var nilNotif *Notification
	if got := nilNotif.SanitizedForRecipient(); got != nil {
		t.Fatalf("nil Notification.SanitizedForRecipient() = %+v, want nil", got)
	}

	revoked := time.Now().UTC()
	orig := &Notification{
		ID:                  "notif-1",
		TargetType:          "specific",
		TargetName:          "Toko A, Toko B",
		TargetRecipients:    `[{"id":1},{"id":2}]`,
		CreatedBy:           99,
		RevokedBy:           88,
		RevokedAt:           &revoked,
		TargetAudienceCount: 250,
		IdempotencyKey:      "idem-secret",
		Title:               "Info",
		Message:             "Halo",
	}
	san := orig.SanitizedForRecipient()
	if san.TargetRecipients != "" || san.CreatedBy != 0 || san.RevokedBy != 0 || san.RevokedAt != nil || san.TargetAudienceCount != 0 || san.IdempotencyKey != "" || san.TargetName != "" {
		t.Fatalf("sensitive broadcast metadata not stripped: %+v", san)
	}
	if orig.TargetRecipients == "" || orig.TargetName == "" {
		t.Fatal("SanitizedForRecipient mutated original struct")
	}

	planNotif := &Notification{
		ID:         "notif-2",
		TargetType: "plan",
		TargetName: "Pro Business",
	}
	if got := planNotif.SanitizedForRecipient(); got.TargetName != "Pro Business" {
		t.Fatalf("plan notification stripped TargetName unexpectedly: %q", got.TargetName)
	}
}

func TestProduct_GetEffectiveCategory(t *testing.T) {
	cases := []struct {
		name    string
		product Product
		want    string
	}{
		{
			name:    "relation_priority",
			product: Product{Category: &Category{Name: " Burung Kicau "}, Attributes: datatypes.JSON(`{"category":"Attr"}`), Class: "ColClass", ProductType: "fauna"},
			want:    "Burung Kicau",
		},
		{
			name:    "attr_category",
			product: Product{Attributes: datatypes.JSON(`{"category":"Aquascape"}`), Class: "ColClass", ProductType: "plant"},
			want:    "Aquascape",
		},
		{
			name:    "attr_class",
			product: Product{Attributes: datatypes.JSON(`{"class":"Reptil"}`), Class: "ColClass", ProductType: "fauna"},
			want:    "Reptil",
		},
		{
			name:    "column_class",
			product: Product{Class: " Koleksi Antik ", ProductType: "physical"},
			want:    "Koleksi Antik",
		},
		{name: "type_food", product: Product{ProductType: "food"}, want: "Kuliner & F&B"},
		{name: "type_service", product: Product{ProductType: "service"}, want: "Jasa Profesional"},
		{name: "type_digital", product: Product{ProductType: "digital"}, want: "Produk Digital"},
		{name: "type_property", product: Product{ProductType: "property"}, want: "Properti"},
		{name: "type_physical", product: Product{ProductType: "physical"}, want: "Produk Fisik"},
		{name: "type_plant", product: Product{ProductType: "plant"}, want: "Tanaman & Flora"},
		{name: "type_fauna", product: Product{ProductType: "fauna"}, want: "Satwa & Fauna"},
		{name: "type_automotive", product: Product{ProductType: "automotive"}, want: "Otomotif & Kendaraan"},
		{name: "type_custom", product: Product{ProductType: "collectible"}, want: "Collectible"},
		{name: "default_umum", product: Product{}, want: "Umum"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			if got := tc.product.GetEffectiveCategory(); got != tc.want {
				t.Fatalf("GetEffectiveCategory() = %q, want %q", got, tc.want)
			}
		})
	}
}

func TestReport_GetTargetProductID(t *testing.T) {
	pid := uint(42)
	fid := uint(7)
	if got := (&Report{ProductID: &pid, FaunaID: &fid}).GetTargetProductID(); got == nil || *got != 42 {
		t.Fatalf("expected ProductID 42, got %v", got)
	}
	if got := (&Report{FaunaID: &fid}).GetTargetProductID(); got == nil || *got != 7 {
		t.Fatalf("expected fallback FaunaID 7, got %v", got)
	}
	if got := (&Report{}).GetTargetProductID(); got != nil {
		t.Fatalf("expected nil, got %v", got)
	}
}

func TestUserSession_BeforeSave_NormalizesUTC(t *testing.T) {
	wib := time.FixedZone("WIB", 7*3600)
	localTime := time.Date(2026, 11, 30, 10, 0, 0, 0, wib)
	rev := localTime
	grace := localTime
	sess := &UserSession{
		LastActiveAt:        localTime,
		ExpiresAt:           localTime,
		CreatedAt:           localTime,
		UpdatedAt:           localTime,
		RevokedAt:           &rev,
		PrevTokenGraceUntil: &grace,
	}
	if err := sess.BeforeSave(nil); err != nil {
		t.Fatalf("BeforeSave err=%v", err)
	}
	for _, ts := range []time.Time{sess.LastActiveAt, sess.ExpiresAt, sess.CreatedAt, sess.UpdatedAt, *sess.RevokedAt, *sess.PrevTokenGraceUntil} {
		if ts.Location() != time.UTC {
			t.Fatalf("timestamp not normalized to UTC: %v (%s)", ts, ts.Location())
		}
	}
}

func TestRegisterCustomStaffRoleChecker_Delegates(t *testing.T) {
	customStaffRoleMu.RLock()
	prev := customStaffRoleChecker
	customStaffRoleMu.RUnlock()
	t.Cleanup(func() { RegisterCustomStaffRoleChecker(prev) })

	RegisterCustomStaffRoleChecker(func(slug string) bool {
		return slug == "auditor_custom"
	})
	if !IsPlatformStaffRole("  Auditor_Custom ") {
		t.Fatal("expected registered custom staff role to pass")
	}
	if IsPlatformStaffRole("unregistered_role") {
		t.Fatal("expected unregistered custom role to fail closed")
	}
}

func TestModel_TableNames(t *testing.T) {
	cases := []struct {
		got  string
		want string
	}{
		{(ArchivedActivityLog{}).TableName(), "archived_activity_logs"},
		{(AdSlot{}).TableName(), "ad_slots"},
		{(AdCampaign{}).TableName(), "ad_campaigns"},
		{(AdOrder{}).TableName(), "ad_orders"},
		{(AdDailyMetric{}).TableName(), "ad_daily_metrics"},
		{(StoreDailyAudienceMetric{}).TableName(), "store_daily_audience_metrics"},
		{(RecentVisitorEvent{}).TableName(), "recent_visitor_events"},
		{(AutomationLog{}).TableName(), "automation_logs"},
		{(Coupon{}).TableName(), "coupons"},
		{(CouponRedemption{}).TableName(), "coupon_redemptions"},
		{(EmailJob{}).TableName(), "email_jobs"},
		{(MasterCategory{}).TableName(), "master_categories"},
		{(MasterPreset{}).TableName(), "master_presets"},
		{(Notification{}).TableName(), "notifications"},
		{(NotificationRecipient{}).TableName(), "notification_recipients"},
		{(NotificationRead{}).TableName(), "notification_reads"},
		{(Product{}).TableName(), "products"},
		{(ProductImage{}).TableName(), "product_images"},
		{(ProductVariant{}).TableName(), "product_variants"},
		{(SearchAnalytics{}).TableName(), "search_analytics"},
		{(SearchDailyRollup{}).TableName(), "search_daily_rollups"},
		{(MarketDailyRollup{}).TableName(), "market_daily_rollups"},
		{(CategoryPriceBenchmark{}).TableName(), "category_price_benchmarks"},
		{(B2BAPIKey{}).TableName(), "b2b_api_keys"},
		{(SubscriptionPlan{}).TableName(), "subscription_plans"},
		{(SubscriptionOrder{}).TableName(), "subscription_orders"},
		{(SupportTicket{}).TableName(), "support_tickets"},
		{(SupportMessage{}).TableName(), "support_messages"},
		{(SupportAttachment{}).TableName(), "support_attachments"},
		{(HelpArticle{}).TableName(), "help_articles"},
		{(SupportCannedResponse{}).TableName(), "support_canned_responses"},
	}
	for _, tc := range cases {
		if tc.got != tc.want {
			t.Errorf("TableName() = %q, want %q", tc.got, tc.want)
		}
	}
}
