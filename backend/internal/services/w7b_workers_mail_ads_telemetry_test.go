package services

import (
	"bufio"
	"context"
	"fmt"
	"net"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"catavor-backend/internal/config"
	"catavor-backend/internal/database"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"

	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

var w7bSQLiteSeq atomic.Uint64

func openW7bSQLiteDB(t *testing.T, dst ...interface{}) *gorm.DB {
	t.Helper()
	seq := w7bSQLiteSeq.Add(1)
	name := strings.NewReplacer("/", "_", " ", "_").Replace(t.Name())
	dsn := fmt.Sprintf("file:%s_%d?mode=memory&cache=shared", name, seq)
	db, err := gorm.Open(sqlite.Open(dsn), &gorm.Config{
		Logger:  logger.Default.LogMode(logger.Silent),
		NowFunc: func() time.Time { return time.Now().UTC() },
	})
	if err != nil {
		t.Fatalf("open sqlite %s: %v", name, err)
	}
	if len(dst) > 0 {
		if err := db.AutoMigrate(dst...); err != nil {
			t.Fatalf("automigrate %s: %v", name, err)
		}
	}
	sqlDB, err := db.DB()
	if err == nil {
		sqlDB.SetMaxOpenConns(1)
		t.Cleanup(func() { _ = sqlDB.Close() })
	}
	return db
}

func startW7bFakeSMTP(t *testing.T, mode string) (host, port string) {
	t.Helper()
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatalf("listen fake smtp: %v", err)
	}
	var wg sync.WaitGroup
	wg.Add(1)
	go func() {
		defer wg.Done()
		for {
			conn, err := ln.Accept()
			if err != nil {
				return
			}
			wg.Add(1)
			go func(c net.Conn) {
				defer wg.Done()
				defer c.Close()
				_ = c.SetDeadline(time.Now().Add(5 * time.Second))
				r := bufio.NewReader(c)
				writeLine := func(s string) { _, _ = c.Write([]byte(s + "\r\n")) }
				writeLine("220 127.0.0.1 ESMTP")
				for {
					line, err := r.ReadString('\n')
					if err != nil {
						return
					}
					cmd := strings.TrimSpace(line)
					upper := strings.ToUpper(cmd)
					switch {
					case strings.HasPrefix(upper, "EHLO"), strings.HasPrefix(upper, "HELO"):
						if mode == "starttls_fail" {
							writeLine("250-127.0.0.1")
							writeLine("250 STARTTLS")
						} else {
							writeLine("250-127.0.0.1")
							writeLine("250 AUTH PLAIN")
						}
					case strings.HasPrefix(upper, "STARTTLS"):
						writeLine("454 TLS unavailable")
					case strings.HasPrefix(upper, "AUTH"):
						if mode == "auth_fail" {
							writeLine("535 auth rejected")
						} else {
							writeLine("235 auth ok")
						}
					case strings.HasPrefix(upper, "MAIL FROM:"):
						if mode == "mail_fail" {
							writeLine("550 sender rejected")
						} else {
							writeLine("250 ok")
						}
					case strings.HasPrefix(upper, "RCPT TO:"):
						if mode == "rcpt_fail" {
							writeLine("550 rcpt rejected")
						} else {
							writeLine("250 ok")
						}
					case upper == "DATA":
						if mode == "data_fail" {
							writeLine("554 data rejected")
							continue
						}
						writeLine("354 end with CRLF.CRLF")
						for {
							dataLine, err := r.ReadString('\n')
							if err != nil {
								return
							}
							if strings.TrimRight(dataLine, "\r\n") == "." {
								break
							}
						}
						if mode == "data_close_fail" {
							writeLine("554 body rejected")
						} else {
							writeLine("250 queued")
						}
					case upper == "QUIT":
						writeLine("221 bye")
						return
					default:
						writeLine("250 ok")
					}
				}
			}(conn)
		}
	}()
	t.Cleanup(func() {
		_ = ln.Close()
		wg.Wait()
	})
	h, p, err := net.SplitHostPort(ln.Addr().String())
	if err != nil {
		t.Fatalf("split addr: %v", err)
	}
	return h, p
}

func TestW7b_TrendingAndStorageSweeper_WorkersAndErrorPaths(t *testing.T) {
	// 1. Trending calculator error paths
	if err := CalculateRolling7DayTrendingScores(nil); err == nil {
		t.Fatal("expected error for nil db")
	}

	emptyDB := openW7bSQLiteDB(t)
	if err := CalculateRolling7DayTrendingScores(emptyDB); err == nil {
		t.Fatal("expected queryProducts error when product_daily_analytics table is missing")
	}

	partialDB := openW7bSQLiteDB(t, &models.User{}, &models.Store{}, &models.Product{}, &models.ProductDailyAnalytics{})
	if err := CalculateRolling7DayTrendingScores(partialDB); err == nil {
		t.Fatal("expected queryStores error when store_daily_analytics table is missing")
	}

	// 2. Trending worker cancellable lifecycle (pre-canceled delay, negative delay + default interval, active run + ticker + stop)
	preCancelCtx, preCancel := context.WithCancel(context.Background())
	preCancel()

	donePreDelay := make(chan struct{})
	StartTrendingCalculatorWorkerWithContext(preCancelCtx, nil, 5*time.Second, 0, donePreDelay)
	select {
	case <-donePreDelay:
	case <-time.After(2 * time.Second):
		t.Fatal("trending worker did not exit on pre-canceled delay")
	}

	donePreZero := make(chan struct{})
	StartTrendingCalculatorWorkerWithContext(preCancelCtx, nil, -5*time.Millisecond, 0, donePreZero)
	select {
	case <-donePreZero:
	case <-time.After(2 * time.Second):
		t.Fatal("trending worker did not exit on pre-canceled zero delay")
	}

	workerExecCount := func(name string) int64 {
		tr := GetAutomationTracker()
		tr.mu.RLock()
		defer tr.mu.RUnlock()
		if w, ok := tr.workers[name]; ok {
			return w.ExecutionCount
		}
		return 0
	}

	fullTrendingDB := openW7bSQLiteDB(t, &models.User{}, &models.Store{}, &models.Product{}, &models.ProductDailyAnalytics{}, &models.StoreDailyAnalytics{})
	beforeTrend := workerExecCount("trending")
	runCtx, runCancel := context.WithCancel(context.Background())
	doneActive := make(chan struct{})
	StartTrendingCalculatorWorkerWithContext(runCtx, fullTrendingDB, 5*time.Millisecond, 10*time.Millisecond, doneActive)

	deadline := time.Now().Add(2 * time.Second)
	for time.Now().Before(deadline) {
		if workerExecCount("trending") >= beforeTrend+2 {
			break
		}
		time.Sleep(5 * time.Millisecond)
	}
	runCancel()
	select {
	case <-doneActive:
	case <-time.After(2 * time.Second):
		t.Fatal("trending worker did not exit cleanly after cancel")
	}

	// 3. Storage sweeper error paths, local storage service branch, and cancellable worker
	if n, err := RunStorageSweepErr(nil); err != nil || n != 0 {
		t.Fatalf("RunStorageSweepErr(nil) = (%d, %v), want (0, nil)", n, err)
	}

	closedDB := openW7bSQLiteDB(t, &models.Store{})
	if sqlDB, err := closedDB.DB(); err == nil {
		_ = sqlDB.Close()
	}
	if _, err := RunStorageSweepErr(closedDB); err == nil {
		t.Fatal("expected RunStorageSweepErr error on closed DB")
	}

	sweepDB := openW7bSQLiteDB(t, &models.User{}, &models.Store{}, &models.Product{}, &models.ProductImage{})
	if err := sweepDB.Exec(`CREATE TABLE IF NOT EXISTS pending_store_media_deletions (store_id INTEGER PRIMARY KEY, last_attempt_at DATETIME)`).Error; err != nil {
		t.Fatal(err)
	}
	if err := sweepDB.Exec(`CREATE TABLE IF NOT EXISTS pending_owner_media_deletions (owner_id INTEGER PRIMARY KEY, support_keys TEXT, last_attempt_at DATETIME)`).Error; err != nil {
		t.Fatal(err)
	}
	u := models.User{Name: "Sweep Owner", Email: "sweep@example.invalid"}
	if err := sweepDB.Create(&u).Error; err != nil {
		t.Fatal(err)
	}
	st := models.Store{UserID: u.ID, Slug: "sweep-store", StoreTitle: "Sweep Store"}
	if err := sweepDB.Create(&st).Error; err != nil {
		t.Fatal(err)
	}

	prevCfg := config.AppConfig
	localRoot := t.TempDir()
	privRoot := t.TempDir()
	config.AppConfig = &config.Config{
		StorageDriver:      "local",
		StorageDir:         localRoot,
		StorageLocalRoot:   localRoot,
		StoragePrivateRoot: privRoot,
	}
	t.Cleanup(func() { config.AppConfig = prevCfg })

	if audited := RunStorageSweep(sweepDB); audited != 1 {
		t.Fatalf("RunStorageSweep = %d, want 1", audited)
	}

	// Pre-canceled sweeper (delay & zero delay)
	doneSweepPre := make(chan struct{})
	startStorageSweeperWithDelay(preCancelCtx, sweepDB, 5*time.Second, 0, doneSweepPre)
	select {
	case <-doneSweepPre:
	case <-time.After(2 * time.Second):
		t.Fatal("storage sweeper did not exit on pre-canceled delay")
	}

	doneSweepZero := make(chan struct{})
	startStorageSweeperWithDelay(preCancelCtx, sweepDB, -1, 0, doneSweepZero)
	select {
	case <-doneSweepZero:
	case <-time.After(2 * time.Second):
		t.Fatal("storage sweeper did not exit on pre-canceled zero delay")
	}

	// Active sweeper running initial cycle + ticker cycle then graceful cancel
	beforeSweep := workerExecCount("storage_sweeper")
	sweepCtx, sweepCancel := context.WithCancel(context.Background())
	doneSweepRun := make(chan struct{})
	startStorageSweeperWithDelay(sweepCtx, sweepDB, 5*time.Millisecond, 10*time.Millisecond, doneSweepRun)

	// Poll tracker until initial + at least one tick completes
	tickDeadline := time.Now().Add(2 * time.Second)
	for time.Now().Before(tickDeadline) {
		if workerExecCount("storage_sweeper") >= beforeSweep+2 {
			break
		}
		time.Sleep(5 * time.Millisecond)
	}
	sweepCancel()
	select {
	case <-doneSweepRun:
	case <-time.After(2 * time.Second):
		t.Fatal("storage sweeper did not exit after cancel")
	}
}

func TestW7b_Mailer_LoopbackSMTPAndConfigFallbacks(t *testing.T) {
	prevDial, prevIO := smtpDialTimeout, smtpIOTimeout
	smtpDialTimeout = 500 * time.Millisecond
	smtpIOTimeout = 2 * time.Second
	t.Cleanup(func() {
		smtpDialTimeout = prevDial
		smtpIOTimeout = prevIO
	})

	// 1. MAIL_* env fallback resolution
	t.Setenv("SMTP_HOST", "")
	t.Setenv("SMTP_PORT", "")
	t.Setenv("SMTP_USER", "")
	t.Setenv("SMTP_PASSWORD", "")
	t.Setenv("SMTP_FROM", "")
	t.Setenv("SMTP_FROM_NAME", "")
	t.Setenv("MAIL_HOST", "127.0.0.1")
	t.Setenv("MAIL_PORT", "2525")
	t.Setenv("MAIL_USERNAME", "u1")
	t.Setenv("MAIL_PASSWORD", `"p1"`)
	t.Setenv("MAIL_FROM_ADDRESS", "")
	t.Setenv("MAIL_FROM_NAME", "")

	cfg := GetMailConfig()
	if cfg.Host != "127.0.0.1" || cfg.Port != "2525" || cfg.User != "u1" || cfg.Password != "p1" || cfg.From != "u1" || cfg.FromName != "Catavor" {
		t.Fatalf("unexpected MAIL_* fallback config: %+v", cfg)
	}

	// 2. buildEmailMessage fallback fromName when empty
	rawMsg := string(buildEmailMessage(MailConfig{From: "noreply@catavor.local", FromName: "Catavor System"}, "user@example.invalid", "Subj", "", "<p>ok</p>"))
	if !strings.Contains(rawMsg, "From: Catavor System <noreply@catavor.local>") {
		t.Fatalf("expected fallback FromName in message: %s", rawMsg)
	}

	// 3. Empty recipient returns nil; invalid recipient errors; empty sender errors
	if err := SendHTMLEmail("   ", "Subj", "Catavor", "<p>hi</p>"); err != nil {
		t.Fatalf("empty recipient should return nil, got %v", err)
	}
	if err := SendHTMLEmail("not-an-email", "Subj", "Catavor", "<p>hi</p>"); err == nil {
		t.Fatal("expected error for invalid recipient")
	}

	// 4. Loopback fake SMTP scenarios covering full sendSMTPWithTimeout dialogue & error branches
	modes := []struct {
		mode    string
		wantErr bool
	}{
		{"ok_plain", false},
		{"starttls_fail", true},
		{"auth_fail", true},
		{"mail_fail", true},
		{"rcpt_fail", true},
		{"data_fail", true},
		{"data_close_fail", true},
	}

	for _, tc := range modes {
		h, p := startW7bFakeSMTP(t, tc.mode)
		t.Setenv("SMTP_HOST", h)
		t.Setenv("SMTP_PORT", p)
		t.Setenv("SMTP_USER", "u1")
		t.Setenv("SMTP_PASSWORD", "p1")
		t.Setenv("SMTP_FROM", "noreply@catavor.local")
		t.Setenv("SMTP_FROM_NAME", "Catavor")

		err := SendHTMLEmail("target@example.invalid", "Test "+tc.mode, "Catavor", "<p>body</p>")
		if tc.wantErr && err == nil {
			t.Errorf("mode %q: expected SMTP error, got nil", tc.mode)
		}
		if !tc.wantErr && err != nil {
			t.Errorf("mode %q: unexpected error: %v", tc.mode, err)
		}
	}

	// 5. Dial error on closed loopback port
	closedLn, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	closedHost, closedPort, _ := net.SplitHostPort(closedLn.Addr().String())
	_ = closedLn.Close()

	t.Setenv("SMTP_HOST", closedHost)
	t.Setenv("SMTP_PORT", closedPort)
	t.Setenv("SMTP_FROM", "noreply@catavor.local")
	if err := SendHTMLEmail("target@example.invalid", "Dial Fail", "Catavor", "<p>body</p>"); err == nil {
		t.Fatal("expected dial error on closed loopback port")
	}
}

func TestW7b_EmailQueue_DeduplicationWorkerBackoffAndShutdown(t *testing.T) {
	prevDial := smtpDialTimeout
	smtpDialTimeout = 250 * time.Millisecond
	t.Cleanup(func() { smtpDialTimeout = prevDial })

	prevQueue := globalEmailQueue
	workerShutdownMu.Lock()
	prevStop := workerShutdownChan
	prevDone := workerDoneChan
	workerShutdownMu.Unlock()

	t.Cleanup(func() {
		globalEmailQueue = prevQueue
		workerShutdownMu.Lock()
		workerShutdownChan = prevStop
		workerDoneChan = prevDone
		workerShutdownMu.Unlock()
		emailQueueOnce = sync.Once{}
	})

	// 1. Uninitialized queue fallback + invalid recipient error + ShutdownEmailWorker guards
	globalEmailQueue = nil
	if GetEmailQueue() != nil {
		t.Fatal("expected nil GetEmailQueue before init")
	}
	if _, err := EnqueueEmail("invalid-recipient", "User", "Catavor", "Subj", "<p>x</p>", "cat", "ref"); err == nil {
		t.Fatal("expected direct fallback error for invalid recipient")
	}
	workerShutdownMu.Lock()
	workerShutdownChan = make(chan struct{})
	workerDoneChan = make(chan struct{})
	workerShutdownMu.Unlock()
	ShutdownEmailWorker(context.Background())

	// 2. Nil receiver & empty DB guards on recoverStaleProcessingJobs / processPendingJobs
	var nilSvc *EmailQueueService
	nilSvc.recoverStaleProcessingJobs()
	nilSvc.processPendingJobs()

	db := openW7bSQLiteDB(t, &models.EmailJob{})
	svc := &EmailQueueService{db: db}
	svc.processPendingJobs() // 0 pending rows path

	// 3. EnqueueEmail DB create error + fallback send error
	noTableDB := openW7bSQLiteDB(t)
	globalEmailQueue = &EmailQueueService{db: noTableDB}
	if _, err := EnqueueEmail("invalid-fallback", "User", "Catavor", "Subj", "<p>x</p>", "cat", "ref-err"); err == nil {
		t.Fatal("expected DB create error when email_jobs table missing")
	}

	// 4. EnqueueLifecycleEmailOnce fallbacks (db==nil uses globalEmailQueue.db, missing table, empty ref, DB create error)
	globalEmailQueue = svc
	if GetEmailQueue() != svc {
		t.Fatal("expected GetEmailQueue to return active service")
	}
	if job, err := EnqueueLifecycleEmailOnce(nil, "a@example.invalid", "A", "Catavor", "S1", "<p>1</p>", "life", "ref-nil-db"); err != nil || job == nil {
		t.Fatalf("EnqueueLifecycleEmailOnce(nil db) failed: job=%v err=%v", job, err)
	}
	// Missing table fallback -> delegates to EnqueueEmail (which uses globalEmailQueue.db)
	if job, err := EnqueueLifecycleEmailOnce(noTableDB, "b@example.invalid", "B", "Catavor", "S2", "<p>2</p>", "life", "ref-missing-tbl"); err != nil || job == nil {
		t.Fatalf("EnqueueLifecycleEmailOnce(missing table) failed: job=%v err=%v", job, err)
	}
	// Empty referenceID fallback -> delegates to EnqueueEmail
	if job, err := EnqueueLifecycleEmailOnce(db, "c@example.invalid", "C", "Catavor", "S3", "<p>3</p>", "life", ""); err != nil || job == nil {
		t.Fatalf("EnqueueLifecycleEmailOnce(empty ref) failed: job=%v err=%v", job, err)
	}
	// DB create failure inside EnqueueLifecycleEmailOnce via SQLite trigger
	trigDB := openW7bSQLiteDB(t, &models.EmailJob{})
	if err := trigDB.Exec(`CREATE TRIGGER block_email_insert BEFORE INSERT ON email_jobs BEGIN SELECT RAISE(ABORT, 'forced insert err'); END;`).Error; err != nil {
		t.Fatal(err)
	}
	if _, err := EnqueueLifecycleEmailOnce(trigDB, "d@example.invalid", "D", "Catavor", "S4", "<p>4</p>", "life", "ref-trig"); err == nil {
		t.Fatal("expected insert error from trigger")
	}

	// 5. dispatchJob failure path -> backoff retry (attempts 1..4) and permanent failure (attempt 5)
	closedLn, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	closedHost, closedPort, _ := net.SplitHostPort(closedLn.Addr().String())
	_ = closedLn.Close()

	t.Setenv("SMTP_HOST", closedHost)
	t.Setenv("SMTP_PORT", closedPort)
	t.Setenv("SMTP_FROM", "noreply@catavor.local")
	t.Setenv("TELEGRAM_BOT_TOKEN", "")
	t.Setenv("TELEGRAM_CHAT_ID", "")

	now := time.Now().UTC()
	retryJob := models.EmailJob{
		ID: "job_w7b_retry", RecipientEmail: "retry@example.invalid", Subject: "Retry",
		BodyHTML: "<p>r</p>", Status: "pending", Attempts: 0, MaxAttempts: 5, NextRetryAt: &now,
	}
	finalJob := models.EmailJob{
		ID: "job_w7b_final", RecipientEmail: "final@example.invalid", Subject: "Final",
		BodyHTML: "<p>f</p>", Status: "pending", Attempts: 4, MaxAttempts: 5, NextRetryAt: &now,
	}
	db.Create(&retryJob)
	db.Create(&finalJob)

	svc.dispatchJob(retryJob)
	svc.dispatchJob(finalJob)

	var gotRetry, gotFinal models.EmailJob
	db.First(&gotRetry, "id = ?", retryJob.ID)
	db.First(&gotFinal, "id = ?", finalJob.ID)
	if gotRetry.Status != "pending" || gotRetry.Attempts != 1 || gotRetry.LastError == "" {
		t.Fatalf("unexpected retryJob after 1st failure: %+v", gotRetry)
	}
	if gotFinal.Status != "failed" || gotFinal.Attempts != 5 {
		t.Fatalf("unexpected finalJob after 5th failure: %+v", gotFinal)
	}

	// 6. runWorker trigger delivery + ShutdownEmailWorker(nil) and clean exit on doneCh
	t.Setenv("SMTP_HOST", "")
	t.Setenv("MAIL_HOST", "")

	workerDB := openW7bSQLiteDB(t, &models.EmailJob{})
	emailQueueOnce = sync.Once{}
	workerShutdownMu.Lock()
	workerShutdownChan = make(chan struct{})
	workerDoneChan = make(chan struct{})
	workerShutdownMu.Unlock()

	InitEmailQueue(workerDB)
	enq, err := EnqueueEmail("worker@example.invalid", "Worker", "Catavor", "Triggered", "<p>ok</p>", "w7b", "ref-w1")
	if err != nil || enq == nil {
		t.Fatalf("EnqueueEmail for worker failed: job=%v err=%v", enq, err)
	}

	waitDeadline := time.Now().Add(2 * time.Second)
	for time.Now().Before(waitDeadline) {
		var cur models.EmailJob
		if err := workerDB.First(&cur, "id = ?", enq.ID).Error; err == nil && cur.Status == "sent" {
			break
		}
		time.Sleep(10 * time.Millisecond)
	}

	var delivered models.EmailJob
	workerDB.First(&delivered, "id = ?", enq.ID)
	if delivered.Status != "sent" {
		t.Fatalf("expected worker to deliver triggered job, status=%q", delivered.Status)
	}

	// Cover nil ctx early return branch, then wait properly with bounded ctx
	ShutdownEmailWorker(nil)
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	ShutdownEmailWorker(ctx)
	select {
	case <-workerDoneChan:
	case <-time.After(2 * time.Second):
		t.Fatal("expected workerDoneChan closed after ShutdownEmailWorker")
	}
}

func TestW7b_AdRotator_WeightedSponsoredCapAndOrganicFallbacks(t *testing.T) {
	if _, err := GetRotatedShowcase(nil, "home_store", "all", 4, "s1", "sec-1"); err == nil {
		t.Fatal("expected error for nil db")
	}

	db := openW7bSQLiteDB(t,
		&models.User{},
		&models.Store{},
		&models.Category{},
		&models.Product{},
		&models.AdSlot{},
		&models.AdCampaign{},
		&models.AdDailyMetric{},
	)

	now := time.Now().UTC()
	todayUTC := now.Format("2006-01-02")

	owner := models.User{Name: "Ad Owner", Email: "ad-owner@example.invalid"}
	db.Create(&owner)

	mkStore := func(slug, title, pType string, score int64, suspended bool) models.Store {
		s := models.Store{
			UserID:             owner.ID,
			Slug:               slug,
			StoreTitle:         title,
			PrimaryProductType: pType,
			DormancyStatus:     "active",
			TrendingScore7D:    score,
			IsSuspended:        suspended,
		}
		db.Create(&s)
		return s
	}

	stSusp := mkStore("ad-susp", "Suspended Store", "physical", 500, true)
	stCapped := mkStore("ad-cap", "Capped Store", "physical", 400, false)
	stA := mkStore("ad-a", "Store A", "physical", 300, false)
	stB := mkStore("ad-b", "Store B", "physical", 250, false)
	stC := mkStore("ad-c", "Store C", "physical", 200, false)
	stD := mkStore("ad-d", "Store D", "physical", 150, false)
	stE := mkStore("ad-e", "Store E", "physical", 100, false)

	cat := models.Category{StoreID: stA.ID, Name: "Peralatan", Slug: "peralatan", ProductType: "physical"}
	db.Create(&cat)

	mkProd := func(storeID uint, name string, score int64) models.Product {
		p := models.Product{
			StoreID:         storeID,
			CategoryID:      &cat.ID,
			Name:            name,
			ProductType:     "physical",
			Price:           security.MoneyFromRupiah(150000),
			IsActive:        true,
			TrendingScore7D: score,
		}
		db.Create(&p)
		return p
	}

	pA1 := mkProd(stA.ID, "Produk A1", 80)
	pA2 := mkProd(stA.ID, "Produk A2", 75)
	pB1 := mkProd(stB.ID, "Produk B1", 70)
	_ = mkProd(stC.ID, "Produk C1", 65)
	_ = mkProd(stD.ID, "Produk D1", 95)
	_ = mkProd(stE.ID, "Produk E1", 92)

	// 1. Unconfigured slots fallback: product vs store + limit clamp (>24 and <=0)
	resUnconfProd, err := GetRotatedShowcase(db, "missing_product_slot", "physical", 50, "sess-1", "sec-1")
	if err != nil {
		t.Fatalf("unconfigured product slot error: %v", err)
	}
	if resUnconfProd.TargetEntity != "product" || resUnconfProd.OrganicCount == 0 {
		t.Fatalf("expected organic product fallback, got %+v", resUnconfProd)
	}

	resUnconfStore, err := GetRotatedShowcase(db, "missing_store_slot", "physical", 2, "sess-1", "sec-1")
	if err != nil {
		t.Fatalf("unconfigured store slot error: %v", err)
	}
	if resUnconfStore.TargetEntity != "store" || resUnconfStore.TotalReturned != 2 {
		t.Fatalf("expected 2 organic stores, got %+v", resUnconfStore)
	}

	// 2. Active product slot with MaxItemsDisplayed clamp, suspended skip, DailyImpressionCap skip,
	//    PriorityWeight<=0 default, duplicate store dedup, sponsored product cards, and organic fill
	prodSlot := models.AdSlot{
		SlotCode:          "home_featured_products",
		Name:              "Etalase Produk Unggulan",
		TargetEntity:      "product",
		MaxItemsDisplayed: 4,
		DefaultRatePerDay: security.MoneyFromRupiah(25000),
		IsActive:          true,
	}
	db.Create(&prodSlot)

	campaigns := []models.AdCampaign{
		{
			CampaignCode: "CMP-SUSP", StoreID: stSusp.ID, AdSlotID: prodSlot.ID,
			TargetType: "product", TargetProductID: &pA1.ID, TargetID: uint64(pA1.ID),
			TargetProductType: "physical", CampaignName: "Suspended", Status: "active",
			PriorityWeight: 100, StartAt: now.Add(-time.Hour), EndAt: now.Add(time.Hour),
			BudgetAmount: security.MoneyFromRupiah(10000),
		},
		{
			CampaignCode: "CMP-CAP", StoreID: stCapped.ID, AdSlotID: prodSlot.ID,
			TargetType: "product", TargetProductID: &pA1.ID, TargetID: uint64(pA1.ID),
			TargetProductType: "physical", CampaignName: "Capped", Status: "active",
			PriorityWeight: 100, DailyImpressionCap: 5, StartAt: now.Add(-time.Hour), EndAt: now.Add(time.Hour),
			BudgetAmount: security.MoneyFromRupiah(10000),
		},
		{
			CampaignCode: "CMP-A1", StoreID: stA.ID, AdSlotID: prodSlot.ID,
			TargetType: "product", TargetProductID: &pA1.ID, TargetID: uint64(pA1.ID),
			TargetProductType: "physical", CampaignName: "A1 Zero Weight", CustomBadgeText: "Disponsori",
			Status: "active", PriorityWeight: 0, StartAt: now.Add(-time.Hour), EndAt: now.Add(time.Hour),
			BudgetAmount: security.MoneyFromRupiah(10000),
		},
		{
			CampaignCode: "CMP-A2", StoreID: stA.ID, AdSlotID: prodSlot.ID,
			TargetType: "product", TargetProductID: &pA2.ID, TargetID: uint64(pA2.ID),
			TargetProductType: "physical", CampaignName: "A2 Dup Store", CustomBadgeText: "Disponsori",
			Status: "active", PriorityWeight: 50, StartAt: now.Add(-time.Hour), EndAt: now.Add(time.Hour),
			BudgetAmount: security.MoneyFromRupiah(10000),
		},
		{
			CampaignCode: "CMP-B1", StoreID: stB.ID, AdSlotID: prodSlot.ID,
			TargetType: "product", TargetProductID: &pB1.ID, TargetID: uint64(pB1.ID),
			TargetProductType: "physical", CampaignName: "B1 Prod", CustomBadgeText: "Unggulan",
			Status: "active", PriorityWeight: 30, StartAt: now.Add(-time.Hour), EndAt: now.Add(time.Hour),
			BudgetAmount: security.MoneyFromRupiah(10000),
		},
		{
			CampaignCode: "CMP-C1", StoreID: stC.ID, AdSlotID: prodSlot.ID,
			TargetType: "store", TargetStoreID: &stC.ID, TargetID: uint64(stC.ID),
			TargetProductType: "all", CampaignName: "C1 Store Card", CustomBadgeText: "Mitra",
			Status: "active", PriorityWeight: 20, StartAt: now.Add(-time.Hour), EndAt: now.Add(time.Hour),
			BudgetAmount: security.MoneyFromRupiah(10000),
		},
	}
	for i := range campaigns {
		if err := db.Create(&campaigns[i]).Error; err != nil {
			t.Fatalf("create campaign %d: %v", i, err)
		}
	}
	// Mark CMP-CAP as already at its daily impression cap
	db.Create(&models.AdDailyMetric{
		CampaignID: campaigns[1].ID, AdSlotID: prodSlot.ID, StoreID: stCapped.ID,
		Date: todayUTC, ImpressionsCount: 5,
	})

	// Request limit=10 -> clamped to prodSlot.MaxItemsDisplayed=4 (maxSponsored=2, organic=2)
	resProd, err := GetRotatedShowcase(db, prodSlot.SlotCode, "physical", 10, "sess-prod", "sec-1")
	if err != nil {
		t.Fatalf("GetRotatedShowcase prodSlot error: %v", err)
	}
	if resProd.TotalReturned != 4 || resProd.SponsoredCount != 2 || resProd.OrganicCount != 2 {
		t.Fatalf("expected 4 items (2 sponsored + 2 organic), got %+v", resProd)
	}
	seenStores := map[uint]bool{}
	for _, it := range resProd.Items {
		if seenStores[it.StoreID] {
			t.Fatalf("duplicate store %d in rotated showcase", it.StoreID)
		}
		seenStores[it.StoreID] = true
		if it.StoreID == stSusp.ID || it.StoreID == stCapped.ID {
			t.Fatalf("suspended or capped store %d should not appear", it.StoreID)
		}
	}

	// Request limit=1 -> exercises maxSponsored < 1 clamp to 1 + early break
	resOne, err := GetRotatedShowcase(db, prodSlot.SlotCode, "physical", 1, "sess-one", "sec-1")
	if err != nil || resOne.TotalReturned != 1 || resOne.SponsoredCount != 1 {
		t.Fatalf("expected 1 sponsored item for limit=1, got res=%+v err=%v", resOne, err)
	}
}

func TestW7b_StoreTelemetry_EventsPriceBracketsRingBuffersAndCaches(t *testing.T) {
	if AnalyticsLocation() == nil {
		t.Fatal("AnalyticsLocation returned nil")
	}

	// 1. Nil receiver defensive checks
	var nilSvc *StoreTelemetryService
	nilSvc.FlushNow()
	nilSvc.flushBatch()
	nilSvc.warmupRecentVisitors()
	if err := nilSvc.PruneRecentVisitors(time.Now().UTC()); err != nil {
		t.Fatalf("nil PruneRecentVisitors error: %v", err)
	}
	nilSvc.Stop()
	nilSvc.InvalidateStoreTimezone(1)
	if len(nilSvc.GetRecentVisitors(1, 10)) != 0 || len(nilSvc.GetGlobalRecentVisitors(10)) != 0 {
		t.Fatal("nil receiver recent visitors should be empty")
	}
	nilSvc.EnqueueSupplySignal("physical", "restock", "item-1")

	// 2. InitStoreTelemetryService & GetStoreTelemetryService singleton check (nil DB -> instant safe stop)
	prevTele := globalStoreTelemetry
	telemetryInitOnce = sync.Once{}
	t.Cleanup(func() {
		if globalStoreTelemetry != nil && globalStoreTelemetry != prevTele {
			globalStoreTelemetry.Stop()
		}
		globalStoreTelemetry = prevTele
		telemetryInitOnce = sync.Once{}
	})
	initSvc := InitStoreTelemetryService(nil)
	if initSvc == nil || GetStoreTelemetryService() != initSvc {
		t.Fatal("InitStoreTelemetryService / GetStoreTelemetryService mismatch")
	}
	initSvc.Stop()

	// 3. Isolated service on SQLite covering caches, Redis salt fallback, all sources, price brackets,
	//    campaign cardinality cap, micro-events, bounce->unbounce, ring trims, and worker loops
	db := openStoreTelemetryTestDB(t)
	u := models.User{Name: "Tele W7b", Email: "tele-w7b@example.invalid"}
	db.Create(&u)
	st := models.Store{UserID: u.ID, Slug: "toko-w7b", StoreTitle: "Toko W7b", PrimaryProductType: "fauna", Timezone: "Asia/Makassar"}
	db.Create(&st)
	prodNoType := models.Product{StoreID: st.ID, Name: "Produk Tanpa Tipe", ProductType: "", Price: security.MoneyFromRupiah(75000), IsActive: true}
	db.Create(&prodNoType)

	svc := newIsolatedStoreTelemetry(db)
	svc.storeTzCache = nil // exercise lazy map init in resolveStoreLocation

	// Salt resolution with miniredis then closed miniredis fallback while saltDate matches
	mr, _, cleanupRedis := setupW7MiniRedis(t)
	salt1 := svc.resolveDailySaltKey("2026-12-06")
	if len(salt1) != 32 {
		t.Fatalf("expected 32-byte redis salt, got %d", len(salt1))
	}
	mr.Close()
	svc.saltFromRedis = false
	salt2 := svc.resolveDailySaltKey("2026-12-06")
	if len(salt2) != 32 {
		t.Fatalf("expected 32-byte cached fallback salt, got %d", len(salt2))
	}
	// Restore Redis immediately so subsequent events do not dial the closed miniredis socket
	cleanupRedis()
	restoreNoRedis := database.SetRedisClientForTesting(nil, false)
	t.Cleanup(restoreNoRedis)

	// Exercise cache eviction caps (>5000 prodMetaCache, >2000 storeTypeCache, >2000 storeTzCache)
	for i := uint(10000); i < 15002; i++ {
		svc.prodMetaCache[i] = productMetaEntry{Name: "x", CachedAt: 1}
	}
	for i := uint(10000); i < 12002; i++ {
		svc.storeTypeCache[i] = "physical"
	}

	// Metadata & timezone cache lookups + misses + invalidation
	if meta := svc.resolveProductMeta(999999); meta.Name != "" {
		t.Fatalf("expected empty meta for missing product, got %+v", meta)
	}
	if meta := svc.resolveProductMeta(prodNoType.ID); meta.ProductType != "physical" {
		t.Fatalf("expected default product_type 'physical', got %+v", meta)
	}
	if pt := svc.resolveStorePrimaryType(0); pt != "" {
		t.Fatalf("expected empty type for store 0, got %q", pt)
	}
	if pt := svc.resolveStorePrimaryType(999999); pt != "" {
		t.Fatalf("expected empty type for missing store, got %q", pt)
	}
	if pt := svc.resolveStorePrimaryType(st.ID); pt != "fauna" {
		t.Fatalf("expected 'fauna', got %q", pt)
	}
	_ = svc.resolveStoreLocation(999999)
	_ = svc.resolveStoreLocation(st.ID)
	_ = svc.resolveStoreLocation(st.ID) // cache hit
	svc.InvalidateStoreTimezone(st.ID)
	for i := uint(10000); i < 12002; i++ {
		svc.storeTzCache[i] = "Asia/Jakarta"
	}
	_ = svc.resolveStoreLocation(st.ID) // triggers >2000 cache reset

	// Queue-full drop guard on capacity-1 channel
	fullSvc := newIsolatedStoreTelemetry(db)
	fullSvc.eventChan = make(chan StoreTelemetryEvent, 1)
	if !fullSvc.EnqueueEvent(StoreTelemetryEvent{StoreID: st.ID, Event: "store_view"}) {
		t.Fatal("first enqueue on cap-1 channel should succeed")
	}
	if fullSvc.EnqueueEvent(StoreTelemetryEvent{StoreID: st.ID, Event: "store_view"}) {
		t.Fatal("second enqueue on full cap-1 channel should drop safely")
	}
	fullSvc.FlushNow() // drains queued event from channel before flushBatch

	now := time.Now().UTC()

	// StoreID == 0 ignored
	svc.processEvent(StoreTelemetryEvent{StoreID: 0, Event: "store_view", Timestamp: now})

	// All traffic sources + long campaign (>60 chars) + deep-link new visitor product_view + SearchKeyword
	sources := []string{"instagram", "tiktok", "wa.me", "facebook", "google", "shopee", "partner.example.org", "direct"}
	prices := []float64{25000, 100000, 500000, 2000000, 10000000, 75000000}
	for i, src := range sources {
		pr := prices[i%len(prices)]
		svc.processEvent(StoreTelemetryEvent{
			StoreID:       st.ID,
			StoreSlug:     st.Slug,
			Event:         "product_view",
			ProductID:     prodNoType.ID,
			ProductName:   strings.Repeat("N", 260),
			ProductType:   "fauna",
			Price:         pr,
			SearchKeyword: "koi",
			ClientIP:      fmt.Sprintf("198.51.100.%d", i+1),
			SessionID:     fmt.Sprintf("deep-sess-%d", i),
			UserAgent:     "Mozilla/5.0 (Linux; Android 13) Chrome/120.0",
			Source:        src,
			Campaign:      strings.Repeat("camp!@#", 12),
			City:          strings.Repeat("Bandung ", 12),
			Country:       "!!!",
			Timestamp:     now,
		})
	}

	// Bounce -> FlushNow -> Un-bounce in next batch (produces negative Bounces delta clamped to 0 on initStore)
	svc.processEvent(StoreTelemetryEvent{
		StoreID: st.ID, StoreSlug: st.Slug, Event: "store_view",
		ClientIP: "203.0.113.10", SessionID: "bouncer-1", Timestamp: now,
	})
	svc.FlushNow()
	// Second immediate FlushNow hits 3-second cooldown
	svc.FlushNow()
	svc.processEvent(StoreTelemetryEvent{
		StoreID: st.ID, StoreSlug: st.Slug, Event: "direct_wa_click",
		ProductID: prodNoType.ID, ProductType: "", SearchKeyword: "promo",
		ClientIP: "203.0.113.10", SessionID: "bouncer-1", Timestamp: now,
	})
	svc.flushBatch()

	// Micro-events (filter_intent, search_click with empty type, share_action, gallery_swipe)
	for _, mev := range []StoreTelemetryEvent{
		{StoreID: st.ID, Event: "filter_intent", Source: "google", Timestamp: now},
		{StoreID: st.ID, Event: "search_click", ProductType: "", Timestamp: now},
		{StoreID: st.ID, Event: "share_action", Source: "whatsapp", Timestamp: now},
		{StoreID: st.ID, Event: "gallery_swipe", Timestamp: now},
	} {
		svc.processEvent(mev)
	}

	// Campaign cardinality cap (>50 distinct campaigns overflow to "other") + ring buffer trims (>50 store, >100 global)
	for i := 0; i < 105; i++ {
		svc.processEvent(StoreTelemetryEvent{
			StoreID:   st.ID,
			StoreSlug: st.Slug,
			Event:     "store_view",
			ClientIP:  "203.0.113.20",
			SessionID: fmt.Sprintf("ring-%d", i),
			Campaign:  fmt.Sprintf("cmp_%03d", i),
			Timestamp: now,
		})
	}

	// Ring buffer getters (default/clamped limits & missing store)
	if len(svc.GetRecentVisitors(999999, 10)) != 0 {
		t.Fatal("expected empty recent visitors for unknown store")
	}
	if got := svc.GetRecentVisitors(st.ID, 0); len(got) != 30 {
		t.Fatalf("GetRecentVisitors(limit=0) len = %d, want 30", len(got))
	}
	if got := svc.GetGlobalRecentVisitors(0); len(got) != 50 {
		t.Fatalf("GetGlobalRecentVisitors(limit=0) len = %d, want 50", len(got))
	}

	// formatRelativeTime >= 24h branch & sanitizeGeoLabel edge cases
	if rel := formatRelativeTime(now, now.Add(-48*time.Hour)); rel == "" {
		t.Fatal("expected formatted date for >= 24h")
	}
	if got := sanitizeGeoLabel("@@@", "Indonesia"); got != "Indonesia" {
		t.Fatalf("sanitizeGeoLabel symbol-only = %q, want Indonesia", got)
	}

	// EnqueueSupplySignal edge cases (blank value ignored, blank productType/signalType defaults, >95 char trim)
	svc.EnqueueSupplySignal("", "", "")
	svc.EnqueueSupplySignal("", "", strings.Repeat("s", 110))
	svc.flushBatch()

	// Warmup from DB into fresh ring buffers
	svcWarm := newIsolatedStoreTelemetry(db)
	svcWarm.warmupRecentVisitors()
	if len(svcWarm.GetGlobalRecentVisitors(10)) == 0 {
		t.Fatal("expected warmupRecentVisitors to load persisted events")
	}

	// Run startWorker, startFlusher, startPeriodicCleaner on isolated instance and shut down cleanly
	svcLoop := newIsolatedStoreTelemetry(db)
	var wg sync.WaitGroup
	wg.Add(3)
	go func() { defer wg.Done(); svcLoop.startWorker() }()
	go func() { defer wg.Done(); svcLoop.startFlusher() }()
	go func() { defer wg.Done(); svcLoop.startPeriodicCleaner() }()

	if !svcLoop.EnqueueEvent(StoreTelemetryEvent{
		StoreID: st.ID, StoreSlug: st.Slug, Event: "video_view",
		ProductID: prodNoType.ID, Timestamp: now,
	}) {
		t.Fatal("EnqueueEvent returned false")
	}

	loopDeadline := time.Now().Add(2 * time.Second)
	for time.Now().Before(loopDeadline) {
		if len(svcLoop.GetRecentVisitors(st.ID, 5)) > 0 {
			break
		}
		time.Sleep(5 * time.Millisecond)
	}
	svcLoop.Stop()
	wg.Wait()
}
