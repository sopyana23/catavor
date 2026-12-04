package handlers

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"testing"

	"catavor-backend/internal/middleware"
	"catavor-backend/internal/models"
	"catavor-backend/internal/services"

	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"
)

type stubHandlerDNSResolver struct {
	txtByHost   map[string][]string
	cnameByHost map[string]string
	ipsByHost   map[string][]string
}

func (s *stubHandlerDNSResolver) LookupTXT(_ context.Context, name string) ([]string, error) {
	if recs, ok := s.txtByHost[strings.ToLower(name)]; ok {
		return recs, nil
	}
	return nil, errors.New("no TXT record")
}

func (s *stubHandlerDNSResolver) LookupCNAME(_ context.Context, host string) (string, error) {
	if cname, ok := s.cnameByHost[strings.ToLower(host)]; ok {
		return cname, nil
	}
	return "", errors.New("no CNAME record")
}

func (s *stubHandlerDNSResolver) LookupHost(_ context.Context, host string) ([]string, error) {
	if ips, ok := s.ipsByHost[strings.ToLower(host)]; ok {
		return ips, nil
	}
	return nil, errors.New("no A record")
}

func seedCustomDomainPlans(t *testing.T, db *gorm.DB) {
	t.Helper()
	plans := []models.SubscriptionPlan{
		{Code: "free", Name: "Gratis", MaxItems: 10, HasCustomDomain: false, SortOrder: 1},
		{Code: "pro_starter", Name: "Pro Starter", MaxItems: 100, HasCustomDomain: false, SortOrder: 2},
		{Code: "pro_business", Name: "Pro Bisnis", MaxItems: 1000, HasCustomDomain: true, SortOrder: 3},
	}
	for _, p := range plans {
		if err := db.Where("code = ?", p.Code).FirstOrCreate(&p).Error; err != nil {
			t.Fatalf("seed plan %s: %v", p.Code, err)
		}
	}
}

func callWithHeaders(t *testing.T, app *fiber.App, method, target string, payload any, headers map[string]string) apiResp {
	t.Helper()
	var bodyReader io.Reader
	if payload != nil {
		b, err := json.Marshal(payload)
		if err != nil {
			t.Fatalf("marshal payload: %v", err)
		}
		bodyReader = strings.NewReader(string(b))
	}
	req := httptest.NewRequest(method, target, bodyReader)
	req.Header.Set("Content-Type", "application/json")
	for k, v := range headers {
		if strings.EqualFold(k, "Host") {
			req.Host = v
		}
		req.Header.Set(k, v)
	}
	resp, err := app.Test(req, -1)
	if err != nil {
		t.Fatalf("app.Test(%s %s, 10000): %v", method, target, err)
	}
	defer resp.Body.Close()
	raw, _ := io.ReadAll(resp.Body)
	out := map[string]any{}
	_ = json.Unmarshal(raw, &out)
	return apiResp{Status: resp.StatusCode, Body: out, Raw: string(raw), Headers: resp.Header}
}

func newCustomDomainTestApp(db *gorm.DB, resolver services.DomainDNSResolver, secret string) (*fiber.App, string) {
	cfg := testCfg()
	cfg.AppURL = "http://localhost:8000"
	cfg.PlatformDomains = []string{"catavor.com"}
	cfg.CustomDomainCNAMETarget = "cname.catavor.com"
	cfg.CustomDomainEdgeIP = "203.0.113.10"
	cfg.CustomDomainTLSAskSecret = secret

	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	subHandler := NewSubscriptionHandler(db, cfg, resolver)

	authStub := func(c *fiber.Ctx) error {
		if sidRaw := strings.TrimSpace(c.Get("X-Test-Store-ID")); sidRaw != "" {
			if sid, err := strconv.ParseUint(sidRaw, 10, 64); err == nil {
				c.Locals("store_id", uint(sid))
			}
		}
		if uidRaw := strings.TrimSpace(c.Get("X-Test-User-ID")); uidRaw != "" {
			if uid, err := strconv.ParseUint(uidRaw, 10, 64); err == nil {
				c.Locals("user_id", uint(uid))
			}
		}
		return c.Next()
	}

	app.Post("/api/subscription/custom-domain", authStub, subHandler.UpdateCustomDomain)
	app.Post("/api/subscription/custom-domain/verify", authStub, subHandler.VerifyCustomDomain)
	app.Delete("/api/subscription/custom-domain", authStub, subHandler.RemoveCustomDomain)
	app.Get("/api/domain/resolve", subHandler.ResolveCustomDomain)
	app.Get("/internal/tls-ask", subHandler.CheckTLSAsk)
	return app, cfg.CustomDomainCNAMETarget
}

func TestCustomDomainLifecycle_Handlers(t *testing.T) {
	db := newTestDB(t)
	seedCustomDomainPlans(t, db)

	freeStore := models.Store{Slug: "toko-free", StoreTitle: "Toko Free", Plan: "free", PlanStatus: "active"}
	starterStore := models.Store{Slug: "toko-starter", StoreTitle: "Toko Starter", Plan: "pro_starter", PlanStatus: "active"}
	bizStore := models.Store{Slug: "toko-biz", StoreTitle: "Toko Biz", Plan: "pro_business", PlanStatus: "active"}
	otherBiz := models.Store{Slug: "toko-other", StoreTitle: "Toko Other", Plan: "pro_business", PlanStatus: "active"}
	mustCreate(t, db, &freeStore)
	mustCreate(t, db, &starterStore)
	mustCreate(t, db, &bizStore)
	mustCreate(t, db, &otherBiz)

	resolver := &stubHandlerDNSResolver{
		txtByHost:   map[string][]string{},
		cnameByHost: map[string]string{},
	}
	app, cnameTarget := newCustomDomainTestApp(db, resolver, "qa-tls-secret")

	// 1. Free & Pro Starter receive 403 PLAN_UPGRADE_REQUIRED
	for _, tc := range []struct {
		name    string
		storeID uint
	}{
		{"free", freeStore.ID},
		{"pro_starter", starterStore.ID},
	} {
		resp := callWithHeaders(t, app, "POST", "/api/subscription/custom-domain",
			map[string]string{"custom_domain": "shop.umkmqa.com"},
			map[string]string{"X-Test-Store-ID": strconv.FormatUint(uint64(tc.storeID), 10)},
		)
		if resp.Status != http.StatusForbidden {
			t.Fatalf("%s status = %d, want 403 (%s)", tc.name, resp.Status, resp.Raw)
		}
		if resp.Body["code"] != "PLAN_UPGRADE_REQUIRED" {
			t.Fatalf("%s code = %v, want PLAN_UPGRADE_REQUIRED", tc.name, resp.Body["code"])
		}
	}

	bizHeaders := map[string]string{
		"X-Test-Store-ID": strconv.FormatUint(uint64(bizStore.ID), 10),
		"X-Test-User-ID":  "10",
	}

	// 2. Reject platform & IP domains on Business plan
	for _, bad := range []string{"catavor.com", "shop.catavor.com", "192.168.1.50", "localhost"} {
		resp := callWithHeaders(t, app, "POST", "/api/subscription/custom-domain",
			map[string]string{"custom_domain": bad},
			bizHeaders,
		)
		if resp.Status != http.StatusBadRequest {
			t.Fatalf("bad domain %q status = %d, want 400 (%s)", bad, resp.Status, resp.Raw)
		}
		if resp.Body["code"] != "INVALID_DOMAIN" {
			t.Fatalf("bad domain %q code = %v, want INVALID_DOMAIN", bad, resp.Body["code"])
		}
	}

	// 3. Save valid domain -> pending + TXT token
	saveResp := callWithHeaders(t, app, "POST", "/api/subscription/custom-domain",
		map[string]string{"custom_domain": "HTTPS://Shop.BrandQA.com/"},
		bizHeaders,
	)
	if saveResp.Status != http.StatusOK {
		t.Fatalf("save domain status = %d, want 200 (%s)", saveResp.Status, saveResp.Raw)
	}
	dataMap, _ := saveResp.Body["data"].(map[string]any)
	if dataMap["custom_domain"] != "shop.brandqa.com" || dataMap["custom_domain_status"] != "pending" {
		t.Fatalf("unexpected save payload: %#v", dataMap)
	}
	token, _ := dataMap["verification_token"].(string)
	if !strings.HasPrefix(token, "catavor-verify=") {
		t.Fatalf("expected catavor-verify= token, got %q (payload=%#v)", token, dataMap)
	}

	// 4. Anti-squatting: before bizStore verifies DNS, otherBiz may still stage a pending claim with its own TXT token
	pendingChallengerResp := callWithHeaders(t, app, "POST", "/api/subscription/custom-domain",
		map[string]string{"custom_domain": "shop.brandqa.com"},
		map[string]string{"X-Test-Store-ID": strconv.FormatUint(uint64(otherBiz.ID), 10)},
	)
	if pendingChallengerResp.Status != http.StatusOK {
		t.Fatalf("pending challenger stage status = %d, want 200 (%s)", pendingChallengerResp.Status, pendingChallengerResp.Raw)
	}

	// 5. Verify fails (422) before DNS records exist
	failVerify := callWithHeaders(t, app, "POST", "/api/subscription/custom-domain/verify", nil, bizHeaders)
	if failVerify.Status != http.StatusUnprocessableEntity {
		t.Fatalf("verify without DNS status = %d, want 422 (%s)", failVerify.Status, failVerify.Raw)
	}

	// 6. Seed matching TXT + CNAME -> verify succeeds (200 active)
	resolver.txtByHost["_catavor-verify.shop.brandqa.com"] = []string{token}
	resolver.cnameByHost["shop.brandqa.com"] = cnameTarget
	okVerify := callWithHeaders(t, app, "POST", "/api/subscription/custom-domain/verify", nil, bizHeaders)
	if okVerify.Status != http.StatusOK {
		t.Fatalf("verify with DNS status = %d, want 200 (%s)", okVerify.Status, okVerify.Raw)
	}
	okData, _ := okVerify.Body["data"].(map[string]any)
	if okData["custom_domain_status"] != "active" {
		t.Fatalf("expected custom_domain_status=active, got %v", okData["custom_domain_status"])
	}

	// 6b. Once shop.brandqa.com is active on bizStore, duplicate claim by otherBiz MUST return 409
	dupResp := callWithHeaders(t, app, "POST", "/api/subscription/custom-domain",
		map[string]string{"custom_domain": "shop.brandqa.com"},
		map[string]string{"X-Test-Store-ID": strconv.FormatUint(uint64(otherBiz.ID), 10)},
	)
	if dupResp.Status != http.StatusConflict || dupResp.Body["code"] != "DOMAIN_ALREADY_TAKEN" {
		t.Fatalf("duplicate claim on active domain = %d / %v, want 409 DOMAIN_ALREADY_TAKEN (%s)", dupResp.Status, dupResp.Body["code"], dupResp.Raw)
	}

	// 7. ResolveCustomDomain endpoint
	platRes := callWithHeaders(t, app, "GET", "/api/domain/resolve", nil, map[string]string{"Host": "catavor.com"})
	if platRes.Status != http.StatusOK || platRes.Body["is_custom_domain"] != false {
		t.Fatalf("platform resolve = %d / %#v", platRes.Status, platRes.Body)
	}
	custRes := callWithHeaders(t, app, "GET", "/api/domain/resolve", nil, map[string]string{"Host": "shop.brandqa.com"})
	if custRes.Status != http.StatusOK || custRes.Body["is_custom_domain"] != true {
		t.Fatalf("active custom resolve = %d / %s", custRes.Status, custRes.Raw)
	}
	unkRes := callWithHeaders(t, app, "GET", "/api/domain/resolve", nil, map[string]string{"Host": "unknown.example.com"})
	if unkRes.Status != http.StatusNotFound {
		t.Fatalf("unknown host resolve = %d, want 404", unkRes.Status)
	}

	// 8. CheckTLSAsk blocks spoofed non-loopback app.Test even with X-Forwarded-For
	spoofAsk := callWithHeaders(t, app, "GET", "/internal/tls-ask?domain=shop.brandqa.com", nil, map[string]string{
		"X-Forwarded-For":  "127.0.0.1",
		"X-TLS-Ask-Secret": "qa-tls-secret",
	})
	if spoofAsk.Status != http.StatusForbidden {
		t.Fatalf("spoofed tls-ask status = %d, want 403", spoofAsk.Status)
	}

	// 9. CheckTLSAsk authorizes real loopback TCP peer with valid secret, rejects bad secret & unknown domain
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatalf("net.Listen: %v", err)
	}
	go func() { _ = app.Listener(ln) }()
	defer func() { _ = app.Shutdown() }()

	baseURL := "http://" + ln.Addr().String()
	httpClient := &http.Client{}

	reqOK, _ := http.NewRequest("GET", baseURL+"/internal/tls-ask?domain=shop.brandqa.com", nil)
	reqOK.Header.Set("X-TLS-Ask-Secret", "qa-tls-secret")
	respOK, err := httpClient.Do(reqOK)
	if err != nil {
		t.Fatalf("tls-ask loopback GET: %v", err)
	}
	respOK.Body.Close()
	if respOK.StatusCode != http.StatusOK {
		t.Fatalf("tls-ask active domain status = %d, want 200", respOK.StatusCode)
	}

	reqWrongSec, _ := http.NewRequest("GET", baseURL+"/internal/tls-ask?domain=shop.brandqa.com", nil)
	reqWrongSec.Header.Set("X-TLS-Ask-Secret", "wrong")
	respWrongSec, err := httpClient.Do(reqWrongSec)
	if err != nil {
		t.Fatalf("tls-ask wrong secret GET: %v", err)
	}
	respWrongSec.Body.Close()
	if respWrongSec.StatusCode != http.StatusForbidden {
		t.Fatalf("tls-ask wrong secret status = %d, want 403", respWrongSec.StatusCode)
	}

	reqUnk, _ := http.NewRequest("GET", baseURL+"/internal/tls-ask?domain=rogue.example.com", nil)
	reqUnk.Header.Set("X-TLS-Ask-Secret", "qa-tls-secret")
	respUnk, err := httpClient.Do(reqUnk)
	if err != nil {
		t.Fatalf("tls-ask unknown GET: %v", err)
	}
	respUnk.Body.Close()
	if respUnk.StatusCode != http.StatusForbidden {
		t.Fatalf("tls-ask unknown domain status = %d, want 403", respUnk.StatusCode)
	}

	// 10. RemoveCustomDomain clears active domain
	delResp := callWithHeaders(t, app, "DELETE", "/api/subscription/custom-domain", nil, bizHeaders)
	if delResp.Status != http.StatusOK {
		t.Fatalf("delete custom domain status = %d, want 200 (%s)", delResp.Status, delResp.Raw)
	}
	delData, _ := delResp.Body["data"].(map[string]any)
	if delData["custom_domain_status"] != "none" || delData["custom_domain"] != nil {
		t.Fatalf("expected cleared domain state, got %#v", delData)
	}
}

func TestSPAHandler_CustomDomainMetaAndRedirects(t *testing.T) {
	db := newTestDB(t)
	seedCustomDomainPlans(t, db)

	domain := "toko-spa.example.com"
	mustCreate(t, db, &models.Store{
		Slug:               "spa-store",
		StoreTitle:         "SPA Store",
		Plan:               "pro_business",
		PlanStatus:         "active",
		CustomDomain:       &domain,
		CustomDomainStatus: "active",
	})

	distDir := t.TempDir()
	indexHTML := `<!doctype html><html><head><title>Catavor</title></head><body><div id="root"></div></body></html>`
	if err := os.WriteFile(filepath.Join(distDir, "index.html"), []byte(indexHTML), 0644); err != nil {
		t.Fatalf("write index.html: %v", err)
	}

	cfg := testCfg()
	cfg.AppURL = "https://catavor.com"
	cfg.PlatformDomains = []string{"catavor.com"}
	cfg.DesktopDistDir = distDir
	cfg.MobileDistDir = distDir
	cfg.TabletDistDir = distDir

	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	spa := NewSPAHandler(cfg, db)
	app.Use(spa.ServeSPA)

	// 1. Active custom domain / injects meta tags + canonical link
	rootResp := callWithHeaders(t, app, "GET", "/", nil, map[string]string{"Host": "toko-spa.example.com"})
	if rootResp.Status != http.StatusOK {
		t.Fatalf("custom host / status = %d, want 200", rootResp.Status)
	}
	for _, want := range []string{
		`<meta name="catavor-custom-domain" content="toko-spa.example.com" />`,
		`<meta name="catavor-custom-domain-slug" content="spa-store" />`,
		`<link rel="canonical" href="https://toko-spa.example.com/" />`,
	} {
		if !strings.Contains(rootResp.Raw, want) {
			t.Fatalf("expected HTML to contain %q, got:\n%s", want, rootResp.Raw)
		}
	}

	// 2. /admin on active custom host redirects 302 to canonical /<slug>/admin
	adminResp := callWithHeaders(t, app, "GET", "/admin?tab=settings", nil, map[string]string{"Host": "toko-spa.example.com"})
	if adminResp.Status != http.StatusFound {
		t.Fatalf("custom host /admin status = %d, want 302", adminResp.Status)
	}
	if loc := adminResp.Headers.Get("Location"); loc != "https://catavor.com/spa-store/admin?tab=settings" {
		t.Fatalf("/admin redirect Location = %q, want canonical admin URL", loc)
	}

	// 3. /login on custom host redirects 302 to canonical /login
	loginResp := callWithHeaders(t, app, "GET", "/login", nil, map[string]string{"Host": "toko-spa.example.com"})
	if loginResp.Status != http.StatusFound {
		t.Fatalf("custom host /login status = %d, want 302", loginResp.Status)
	}
	if loc := loginResp.Headers.Get("Location"); loc != "https://catavor.com/login" {
		t.Fatalf("/login redirect Location = %q", loc)
	}

	// 4. Unknown custom host returns 404 HTML page
	unkResp := callWithHeaders(t, app, "GET", "/", nil, map[string]string{"Host": "unregistered.example.com"})
	if unkResp.Status != http.StatusNotFound {
		t.Fatalf("unknown host / status = %d, want 404", unkResp.Status)
	}
}

func TestCustomDomain_CrossAccountIDORIsolation(t *testing.T) {
	db := newTestDB(t)
	seedCustomDomainPlans(t, db)

	ownerA := models.User{Name: "Owner A", Email: "idor_a@example.invalid", Password: "x", PlatformRole: "merchant"}
	ownerB := models.User{Name: "Owner B", Email: "idor_b@example.invalid", Password: "x", PlatformRole: "merchant"}
	mustCreate(t, db, &ownerA)
	mustCreate(t, db, &ownerB)

	initialDomain := "toko-idor-a.example.com"
	storeA := models.Store{
		UserID:             ownerA.ID,
		Slug:               "idor-store-a",
		StoreTitle:         "IDOR Store A",
		Plan:               "pro_business",
		PlanStatus:         "active",
		CustomDomain:       &initialDomain,
		CustomDomainStatus: "active",
	}
	storeB := models.Store{
		UserID:             ownerB.ID,
		Slug:               "idor-store-b",
		StoreTitle:         "IDOR Store B",
		Plan:               "pro_business",
		PlanStatus:         "active",
		CustomDomainStatus: "none",
	}
	mustCreate(t, db, &storeA)
	mustCreate(t, db, &storeB)

	cfg := testCfg()
	cfg.AppURL = "https://catavor.com"
	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	subHandler := NewSubscriptionHandler(db, cfg, &stubHandlerDNSResolver{})

	injectUser := func(c *fiber.Ctx) error {
		var u models.User
		if strings.EqualFold(c.Get("X-Test-Actor"), "ownerA") {
			_ = db.Preload("Stores").First(&u, ownerA.ID).Error
		} else {
			_ = db.Preload("Stores").First(&u, ownerB.ID).Error
		}
		c.Locals("user", &u)
		c.Locals("user_id", u.ID)
		return c.Next()
	}

	app.Post("/api/subscription/custom-domain", injectUser, middleware.StoreOwnerRequired(), subHandler.UpdateCustomDomain)
	app.Post("/api/subscription/custom-domain/verify", injectUser, middleware.StoreOwnerRequired(), subHandler.VerifyCustomDomain)
	app.Delete("/api/subscription/custom-domain", injectUser, middleware.StoreOwnerRequired(), subHandler.RemoveCustomDomain)

	// Owner B spoofing X-Store-Slug: idor-store-a must be rejected (403) across update, verify, delete
	for _, tc := range []struct {
		method string
		path   string
		body   any
	}{
		{"POST", "/api/subscription/custom-domain", map[string]string{"custom_domain": "evil.example.com"}},
		{"POST", "/api/subscription/custom-domain/verify", nil},
		{"DELETE", "/api/subscription/custom-domain", nil},
	} {
		r := callWithHeaders(t, app, tc.method, tc.path, tc.body, map[string]string{
			"X-Test-Actor": "ownerB",
			"X-Store-Slug": storeA.Slug,
		})
		if r.Status != http.StatusForbidden {
			t.Fatalf("IDOR %s %s with X-Store-Slug=%s status = %d, want 403 (%s)", tc.method, tc.path, storeA.Slug, r.Status, r.Raw)
		}
	}

	var refreshedA models.Store
	if err := db.First(&refreshedA, storeA.ID).Error; err != nil {
		t.Fatalf("reload storeA: %v", err)
	}
	if refreshedA.CustomDomain == nil || *refreshedA.CustomDomain != initialDomain || refreshedA.CustomDomainStatus != "active" {
		t.Fatalf("storeA custom domain mutated by IDOR attempt: domain=%v status=%s", refreshedA.CustomDomain, refreshedA.CustomDomainStatus)
	}
}

func TestServeSPA_CustomDomainAboutPreservesStorefrontRoute(t *testing.T) {
	db := newTestDB(t)
	seedCustomDomainPlans(t, db)
	tmpDir := t.TempDir()
	mustWrite := func(rel, content string) {
		full := filepath.Join(tmpDir, rel)
		if err := os.MkdirAll(filepath.Dir(full), 0755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(full, []byte(content), 0644); err != nil {
			t.Fatal(err)
		}
	}
	mustWrite("desktop/index.html", "<!doctype html><html><head><title>Catavor</title></head><body>OK</body></html>")

	cfg := testCfg()
	cfg.AppURL = "https://catavor.com"
	cfg.PlatformDomains = []string{"catavor.com", "www.catavor.com"}
	cfg.CustomDomainCNAMETarget = "cname.catavor.com"
	cfg.DesktopDistDir = filepath.Join(tmpDir, "desktop")
	cfg.TabletDistDir = filepath.Join(tmpDir, "desktop")
	cfg.MobileDistDir = filepath.Join(tmpDir, "desktop")

	spa := NewSPAHandler(cfg, db)
	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	app.Use(spa.ServeSPA)

	owner := models.User{Name: "Tokren Owner", Email: "tokren@test.local", Password: "hash", PlatformRole: "merchant"}
	if err := db.Create(&owner).Error; err != nil {
		t.Fatal(err)
	}
	dom := "tokren.web.id"
	store := models.Store{
		UserID:             owner.ID,
		Slug:               "yuok",
		StoreTitle:         "Yuok Store",
		Plan:               "pro_business",
		PlanStatus:         "active",
		PaymentStatus:      "paid",
		CustomDomain:       &dom,
		CustomDomainStatus: "active",
	}
	if err := db.Create(&store).Error; err != nil {
		t.Fatal(err)
	}

	// Custom domain /about must serve storefront SPA (200) rather than 301 redirecting to /tentang-kami
	req := httptest.NewRequest(http.MethodGet, "/about", nil)
	req.Host = "tokren.web.id"
	res, err := app.Test(req, -1)
	if err != nil {
		t.Fatalf("custom domain /about test failed: %v", err)
	}
	if res.StatusCode != http.StatusOK {
		t.Fatalf("custom domain /about status = %d, want 200", res.StatusCode)
	}

	// Canonical platform host /about must still 301 redirect to /tentang-kami
	platReq := httptest.NewRequest(http.MethodGet, "/about", nil)
	platReq.Host = "catavor.com"
	platRes, err := app.Test(platReq, -1)
	if err != nil {
		t.Fatalf("platform /about test failed: %v", err)
	}
	if platRes.StatusCode != http.StatusMovedPermanently || platRes.Header.Get("Location") != "/tentang-kami" {
		t.Fatalf("platform /about = (%d, %q), want (301, /tentang-kami)", platRes.StatusCode, platRes.Header.Get("Location"))
	}
}

func TestResolveCustomDomainRejectsSpoofedXForwardedHost(t *testing.T) {
	db := newTestDB(t)
	seedCustomDomainPlans(t, db)
	owner := models.User{Name: "Owner", Email: "xfh-owner@test.local", Password: "hash", PlatformRole: "merchant"}
	mustCreate(t, db, &owner)
	dom := "tokren.web.id"
	store := models.Store{
		UserID:             owner.ID,
		Slug:               "yuok",
		StoreTitle:         "Yuok Store",
		Plan:               "pro_business",
		PlanStatus:         "active",
		PaymentStatus:      "paid",
		CustomDomain:       &dom,
		CustomDomainStatus: "active",
	}
	mustCreate(t, db, &store)

	cfg := testCfg()
	cfg.AppURL = "https://catavor.com"
	cfg.PlatformDomains = []string{"catavor.com"}
	cfg.TrustedProxies = []string{"127.0.0.1", "0.0.0.0/0"}

	app := fiber.New(fiber.Config{
		DisableStartupMessage:   true,
		EnableTrustedProxyCheck: true,
		TrustedProxies:          cfg.TrustedProxies,
	})
	subHandler := NewSubscriptionHandler(db, cfg, &stubHandlerDNSResolver{})
	app.Get("/api/domain/resolve", subHandler.ResolveCustomDomain)

	// Spoofed X-Forwarded-Host must NOT override canonical HTTP Host: catavor.com
	spoofRes := callWithHeaders(t, app, "GET", "/api/domain/resolve", nil, map[string]string{
		"Host":             "catavor.com",
		"X-Forwarded-Host": "tokren.web.id",
	})
	if spoofRes.Status != http.StatusOK || spoofRes.Body["is_custom_domain"] != false {
		t.Fatalf("spoofed X-Forwarded-Host leaked custom domain: status=%d body=%s", spoofRes.Status, spoofRes.Raw)
	}
}

func TestCheckTLSAskRejectsForwardedHeaders(t *testing.T) {
	db := newTestDB(t)
	seedCustomDomainPlans(t, db)
	owner := models.User{Name: "Owner", Email: "tls-owner@test.local", Password: "hash", PlatformRole: "merchant"}
	mustCreate(t, db, &owner)
	dom := "tokren.web.id"
	store := models.Store{
		UserID:             owner.ID,
		Slug:               "yuok",
		StoreTitle:         "Yuok Store",
		Plan:               "pro_business",
		PlanStatus:         "active",
		PaymentStatus:      "paid",
		CustomDomain:       &dom,
		CustomDomainStatus: "active",
	}
	mustCreate(t, db, &store)

	now := db.NowFunc()
	db.Model(&store).Update("custom_domain_verified_at", &now)

	app, _ := newCustomDomainTestApp(db, &stubHandlerDNSResolver{}, "")
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatalf("net.Listen: %v", err)
	}
	go func() { _ = app.Listener(ln) }()
	defer func() { _ = app.Shutdown() }()

	// Loopback request WITH X-Forwarded-For (simulating reverse-proxied public traffic) must be rejected 403
	reqProxy, _ := http.NewRequest("GET", "http://"+ln.Addr().String()+"/internal/tls-ask?domain=tokren.web.id", nil)
	reqProxy.Header.Set("X-Forwarded-For", "198.51.100.99")
	resProxy, err := http.DefaultClient.Do(reqProxy)
	if err != nil {
		t.Fatalf("loopback forwarded request failed: %v", err)
	}
	resProxy.Body.Close()
	if resProxy.StatusCode != http.StatusForbidden {
		t.Fatalf("forwarded loopback tls-ask status = %d, want 403", resProxy.StatusCode)
	}

	// Direct internal loopback WITHOUT proxy forwarding headers succeeds 200
	reqDirect, _ := http.NewRequest("GET", "http://"+ln.Addr().String()+"/internal/tls-ask?domain=tokren.web.id", nil)
	resDirect, err := http.DefaultClient.Do(reqDirect)
	if err != nil {
		t.Fatalf("direct loopback request failed: %v", err)
	}
	resDirect.Body.Close()
	if resDirect.StatusCode != http.StatusOK {
		t.Fatalf("direct loopback tls-ask status = %d, want 200", resDirect.StatusCode)
	}
}

func TestCheckTLSAskQuerySecretValidation(t *testing.T) {
	db := newTestDB(t)
	seedCustomDomainPlans(t, db)
	owner := models.User{Name: "Owner", Email: "tls-sec@test.local", Password: "hash", PlatformRole: "merchant"}
	mustCreate(t, db, &owner)
	dom := "sec.brand.id"
	now := db.NowFunc()
	store := models.Store{
		UserID:                 owner.ID,
		Slug:                   "secstore",
		StoreTitle:             "Sec Store",
		Plan:                   "pro_business",
		PlanStatus:             "active",
		PaymentStatus:          "paid",
		CustomDomain:           &dom,
		CustomDomainStatus:     "active",
		CustomDomainVerifiedAt: &now,
	}
	mustCreate(t, db, &store)

	app, _ := newCustomDomainTestApp(db, &stubHandlerDNSResolver{}, "top-secret-tls-ask")
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatalf("net.Listen: %v", err)
	}
	go func() { _ = app.Listener(ln) }()
	defer func() { _ = app.Shutdown() }()

	// Missing/wrong secret -> 403
	resBad, err := http.Get("http://" + ln.Addr().String() + "/internal/tls-ask?domain=sec.brand.id&secret=wrong")
	if err != nil {
		t.Fatal(err)
	}
	resBad.Body.Close()
	if resBad.StatusCode != http.StatusForbidden {
		t.Fatalf("bad query secret status = %d, want 403", resBad.StatusCode)
	}

	// Matching Caddy query secret -> 200
	resOK, err := http.Get("http://" + ln.Addr().String() + "/internal/tls-ask?domain=sec.brand.id&secret=top-secret-tls-ask")
	if err != nil {
		t.Fatal(err)
	}
	resOK.Body.Close()
	if resOK.StatusCode != http.StatusOK {
		t.Fatalf("valid query secret status = %d, want 200", resOK.StatusCode)
	}
}

func TestCustomDomainAntiSquattingTakeoverBeforeVerify(t *testing.T) {
	db := newTestDB(t)
	seedCustomDomainPlans(t, db)
	squatter := models.Store{Slug: "squatter", StoreTitle: "Squatter Store", Plan: "pro_business", PlanStatus: "active"}
	realOwner := models.Store{Slug: "real-owner", StoreTitle: "Real Owner Store", Plan: "pro_business", PlanStatus: "active"}
	mustCreate(t, db, &squatter)
	mustCreate(t, db, &realOwner)

	resolver := &stubHandlerDNSResolver{
		txtByHost:   map[string][]string{},
		cnameByHost: map[string]string{},
	}
	app, cnameTarget := newCustomDomainTestApp(db, resolver, "sec")

	// Squatter types victim.id first without owning DNS
	sqSave := callWithHeaders(t, app, "POST", "/api/subscription/custom-domain",
		map[string]string{"custom_domain": "victim.id"},
		map[string]string{"X-Test-Store-ID": strconv.FormatUint(uint64(squatter.ID), 10)},
	)
	if sqSave.Status != http.StatusOK {
		t.Fatalf("squatter save = %d (%s)", sqSave.Status, sqSave.Raw)
	}

	// Real owner still able to register victim.id and obtain their own verification token
	roSave := callWithHeaders(t, app, "POST", "/api/subscription/custom-domain",
		map[string]string{"custom_domain": "victim.id"},
		map[string]string{"X-Test-Store-ID": strconv.FormatUint(uint64(realOwner.ID), 10)},
	)
	if roSave.Status != http.StatusOK {
		t.Fatalf("real owner blocked by unverified squatter: status=%d body=%s", roSave.Status, roSave.Raw)
	}
	roData, _ := roSave.Body["data"].(map[string]any)
	roToken, _ := roData["verification_token"].(string)

	resolver.txtByHost["_catavor-verify.victim.id"] = []string{roToken}
	resolver.cnameByHost["victim.id"] = cnameTarget
	roVerify := callWithHeaders(t, app, "POST", "/api/subscription/custom-domain/verify", nil,
		map[string]string{"X-Test-Store-ID": strconv.FormatUint(uint64(realOwner.ID), 10)},
	)
	if roVerify.Status != http.StatusOK {
		t.Fatalf("real owner verify failed: %d (%s)", roVerify.Status, roVerify.Raw)
	}

	// Squatter's pending claim must now be marked failed with token cleared
	var reloadedSquatter models.Store
	if err := db.First(&reloadedSquatter, squatter.ID).Error; err != nil {
		t.Fatal(err)
	}
	if reloadedSquatter.CustomDomainStatus != "failed" || reloadedSquatter.CustomDomainVerificationToken != "" {
		t.Fatalf("expected squatter status=failed & empty token, got status=%q token=%q", reloadedSquatter.CustomDomainStatus, reloadedSquatter.CustomDomainVerificationToken)
	}
}

func TestCustomDomainTenantIsolationMiddlewareAndSPARedirect(t *testing.T) {
	db := newTestDB(t)
	seedCustomDomainPlans(t, db)
	tmpDir := t.TempDir()
	for _, dir := range []string{"desktop", "tablet", "mobile"} {
		d := filepath.Join(tmpDir, dir)
		if err := os.MkdirAll(d, 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(d, "index.html"), []byte("<!doctype html><html><head><title>Catavor</title></head><body>ok</body></html>"), 0o644); err != nil {
			t.Fatal(err)
		}
	}

	origWD, _ := os.Getwd()
	if err := os.Chdir(tmpDir); err != nil {
		t.Fatal(err)
	}
	defer func() { _ = os.Chdir(origWD) }()

	owner := models.User{Name: "Tokren Owner", Email: "iso@test.local", Password: "hash", PlatformRole: "merchant"}
	mustCreate(t, db, &owner)
	dom := "tokren.web.id"
	store := models.Store{
		UserID:             owner.ID,
		Slug:               "yuok",
		StoreTitle:         "Yuok Store",
		Plan:               "pro_business",
		PlanStatus:         "active",
		PaymentStatus:      "paid",
		CustomDomain:       &dom,
		CustomDomainStatus: "active",
	}
	mustCreate(t, db, &store)

	cfg := testCfg()
	cfg.AppURL = "https://catavor.com"
	cfg.PlatformDomains = []string{"catavor.com"}

	app := fiber.New(fiber.Config{DisableStartupMessage: true})
	api := app.Group("/api", middleware.CustomDomainTenantIsolation(db, cfg))
	api.Post("/login", func(c *fiber.Ctx) error { return c.JSON(fiber.Map{"ok": true}) })
	api.Get("/stores/featured", func(c *fiber.Ctx) error { return c.JSON(fiber.Map{"ok": true}) })
	api.Get("/u/:slug/products", func(c *fiber.Ctx) error { return c.JSON(fiber.Map{"slug": c.Params("slug")}) })
	api.Get("/products", func(c *fiber.Ctx) error { return c.JSON(fiber.Map{"ok": true}) })
	api.Get("/domain/resolve", func(c *fiber.Ctx) error { return c.JSON(fiber.Map{"ok": true}) })

	spa := NewSPAHandler(cfg, db)
	app.Get("/*", spa.ServeSPA)

	// 1. Admin / platform / auth routes on custom domain redirect to canonical APP_URL
	for _, path := range []string{"/yuok/admin", "/dashboard", "/superadmin", "/forgot-password"} {
		r := callWithHeaders(t, app, "GET", path, nil, map[string]string{"Host": "tokren.web.id"})
		loc := r.Headers.Get("Location")
		if r.Status != http.StatusFound || !strings.HasPrefix(loc, "https://catavor.com/") {
			t.Fatalf("custom domain %s = (%d, %q), want 302 -> https://catavor.com/...", path, r.Status, loc)
		}
	}

	// 2. /u/<other_slug> on custom domain returns 404
	otherU := callWithHeaders(t, app, "GET", "/u/pesaing", nil, map[string]string{"Host": "tokren.web.id"})
	if otherU.Status != http.StatusNotFound {
		t.Fatalf("custom domain /u/pesaing = %d, want 404", otherU.Status)
	}

	// 3. Restricted API endpoints rejected 403 on custom domain
	for _, tc := range []struct {
		method string
		path   string
	}{
		{http.MethodPost, "/api/login"},
		{http.MethodGet, "/api/stores/featured"},
		{http.MethodGet, "/api/u/pesaing/products"},
		{http.MethodGet, "/api/products?slug=pesaing"},
	} {
		r := callWithHeaders(t, app, tc.method, tc.path, nil, map[string]string{"Host": "tokren.web.id"})
		if r.Status != http.StatusForbidden {
			t.Fatalf("custom domain %s %s = %d, want 403 (%s)", tc.method, tc.path, r.Status, r.Raw)
		}
	}

	// 4. Own storefront API endpoints remain allowed on custom domain
	for _, path := range []string{"/api/domain/resolve", "/api/u/yuok/products", "/api/products"} {
		r := callWithHeaders(t, app, http.MethodGet, path, nil, map[string]string{"Host": "tokren.web.id"})
		if r.Status != http.StatusOK {
			t.Fatalf("custom domain own storefront GET %s = %d, want 200 (%s)", path, r.Status, r.Raw)
		}
	}
}
