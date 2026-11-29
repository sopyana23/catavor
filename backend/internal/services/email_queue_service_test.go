package services

import (
	"context"
	"sync"
	"testing"
	"time"

	"catavor-backend/internal/models"

	"github.com/glebarez/sqlite"
	"gorm.io/gorm"
)

func setupEmailQueueTestDB(t *testing.T) *gorm.DB {
	t.Helper()
	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{})
	if err != nil {
		t.Fatalf("sqlite open: %v", err)
	}
	if err := db.AutoMigrate(&models.EmailJob{}); err != nil {
		t.Fatalf("automigrate EmailJob: %v", err)
	}
	return db
}

func TestEmailQueue_EnqueueAndDedup_A12(t *testing.T) {
	db := setupEmailQueueTestDB(t)
	prev := globalEmailQueue
	globalEmailQueue = &EmailQueueService{db: db}
	t.Cleanup(func() { globalEmailQueue = prev })

	// 1. Standard 10-minute dedup window
	j1, err := EnqueueEmail("user@example.com", "Budi", "Catavor", "Subjek 1", "<p>hi</p>", "auth.test", "ref-1")
	if err != nil || j1 == nil {
		t.Fatalf("EnqueueEmail failed: job=%v err=%v", j1, err)
	}
	j2, err := EnqueueEmail("user@example.com", "Budi", "Catavor", "Subjek 1", "<p>hi</p>", "auth.test", "ref-1")
	if err != nil || j2 != nil {
		t.Fatalf("expected duplicate job within 10m to be skipped, got job=%v err=%v", j2, err)
	}

	// Drain trigger token left by j1
	select {
	case <-queueTriggerChan:
	default:
	}

	// 2. Permanent lifecycle dedup (EnqueueLifecycleEmailOnce)
	l1, err := EnqueueLifecycleEmailOnce(db, "user@example.com", "Budi", "Catavor", "H-3", "<p>h3</p>", "sub.h3", "order-99")
	if err != nil || l1 == nil {
		t.Fatalf("EnqueueLifecycleEmailOnce failed: job=%v err=%v", l1, err)
	}
	l2, err := EnqueueLifecycleEmailOnce(db, "user@example.com", "Budi", "Catavor", "H-3", "<p>h3</p>", "sub.h3", "order-99")
	if err != nil || l2 != nil {
		t.Fatalf("expected duplicate lifecycle job to be skipped permanently, got job=%v err=%v", l2, err)
	}
}

func TestEmailQueue_StaleProcessingRecoveryAndAtomicClaim_A12(t *testing.T) {
	db := setupEmailQueueTestDB(t)
	t.Setenv("SMTP_HOST", "") // dry-run delivery without network SMTP

	svc := &EmailQueueService{db: db}
	staleAt := time.Now().UTC().Add(-10 * time.Minute)

	staleRetryable := models.EmailJob{
		ID:             "job_stale_retry",
		RecipientEmail: "retry@example.com",
		Subject:        "Stale Retry",
		BodyHTML:       "<p>retry</p>",
		Status:         "processing",
		Attempts:       1,
		MaxAttempts:    5,
		UpdatedAt:      staleAt,
		CreatedAt:      staleAt,
	}
	staleExhausted := models.EmailJob{
		ID:             "job_stale_exhausted",
		RecipientEmail: "dead@example.com",
		Subject:        "Stale Exhausted",
		BodyHTML:       "<p>dead</p>",
		Status:         "processing",
		Attempts:       5,
		MaxAttempts:    5,
		UpdatedAt:      staleAt,
		CreatedAt:      staleAt,
	}
	freshProcessing := models.EmailJob{
		ID:             "job_fresh_processing",
		RecipientEmail: "active@example.com",
		Subject:        "Fresh Processing",
		BodyHTML:       "<p>fresh</p>",
		Status:         "processing",
		Attempts:       0,
		MaxAttempts:    5,
		UpdatedAt:      time.Now().UTC(),
		CreatedAt:      time.Now().UTC(),
	}
	for _, row := range []models.EmailJob{staleRetryable, staleExhausted, freshProcessing} {
		if err := db.Create(&row).Error; err != nil {
			t.Fatalf("create %s: %v", row.ID, err)
		}
	}

	svc.recoverStaleProcessingJobs()

	var gotRetryable, gotExhausted, gotFresh models.EmailJob
	db.First(&gotRetryable, "id = ?", staleRetryable.ID)
	db.First(&gotExhausted, "id = ?", staleExhausted.ID)
	db.First(&gotFresh, "id = ?", freshProcessing.ID)

	if gotRetryable.Status != "pending" {
		t.Fatalf("expected stale retryable job reset to pending, got %q", gotRetryable.Status)
	}
	if gotExhausted.Status != "failed" {
		t.Fatalf("expected stale exhausted job marked failed, got %q", gotExhausted.Status)
	}
	if gotFresh.Status != "processing" {
		t.Fatalf("expected fresh processing job untouched, got %q", gotFresh.Status)
	}

	// Process pending -> transitions staleRetryable to 'sent'
	svc.processPendingJobs()
	db.First(&gotRetryable, "id = ?", staleRetryable.ID)
	if gotRetryable.Status != "sent" || gotRetryable.SentAt == nil {
		t.Fatalf("expected recovered job to be sent, got status=%q sent_at=%v", gotRetryable.Status, gotRetryable.SentAt)
	}

	// Calling dispatchJob again on already 'sent' job is blocked by atomic claim guard
	prevUpdated := gotRetryable.UpdatedAt
	svc.dispatchJob(gotRetryable)
	db.First(&gotRetryable, "id = ?", staleRetryable.ID)
	if !gotRetryable.UpdatedAt.Equal(prevUpdated) {
		t.Fatalf("atomic claim should skip already-sent job")
	}
}

func TestEmailQueue_BackoffAndGracefulShutdown_A12(t *testing.T) {
	if calculateBackoff(1) != 15*time.Second ||
		calculateBackoff(2) != 1*time.Minute ||
		calculateBackoff(3) != 5*time.Minute ||
		calculateBackoff(4) != 15*time.Minute ||
		calculateBackoff(5) != 1*time.Hour {
		t.Fatalf("unexpected backoff durations")
	}

	db := setupEmailQueueTestDB(t)
	prevQueue := globalEmailQueue
	workerShutdownMu.Lock()
	prevStop := workerShutdownChan
	prevDone := workerDoneChan
	workerShutdownChan = make(chan struct{})
	workerDoneChan = make(chan struct{})
	workerShutdownMu.Unlock()
	emailQueueOnce = sync.Once{}

	t.Cleanup(func() {
		globalEmailQueue = prevQueue
		workerShutdownMu.Lock()
		workerShutdownChan = prevStop
		workerDoneChan = prevDone
		workerShutdownMu.Unlock()
		emailQueueOnce = sync.Once{}
	})

	InitEmailQueue(db)
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()

	start := time.Now()
	ShutdownEmailWorker(ctx)
	if elapsed := time.Since(start); elapsed >= 1500*time.Millisecond {
		t.Fatalf("ShutdownEmailWorker took too long (%v)", elapsed)
	}
	select {
	case <-workerDoneChan:
	default:
		t.Fatalf("expected workerDoneChan to be closed after ShutdownEmailWorker")
	}
}
