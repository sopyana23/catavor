package services

import (
	"context"
	"fmt"
	"sync"
	"time"

	"catavor-backend/internal/logutil"
	"catavor-backend/internal/models"

	"github.com/google/uuid"
	"github.com/rs/zerolog/log"
	"gorm.io/gorm"
)

type EmailQueueService struct {
	db *gorm.DB
}

var (
	globalEmailQueue   *EmailQueueService
	emailQueueOnce     sync.Once
	queueTriggerChan   = make(chan struct{}, 100)
	workerShutdownMu   sync.Mutex
	workerShutdownChan = make(chan struct{})
	workerDoneChan     = make(chan struct{})
)

const staleEmailProcessingThreshold = 5 * time.Minute

// InitEmailQueue initializes the singleton EmailQueueService and starts the worker daemon.
func InitEmailQueue(db *gorm.DB) *EmailQueueService {
	emailQueueOnce.Do(func() {
		workerShutdownMu.Lock()
		workerShutdownChan = make(chan struct{})
		workerDoneChan = make(chan struct{})
		workerShutdownMu.Unlock()
		globalEmailQueue = &EmailQueueService{db: db}
		go globalEmailQueue.runWorker()
		log.Info().Msg("Transactional Email Queue & Retry Worker initialized successfully")
	})
	return globalEmailQueue
}

// GetEmailQueue returns the singleton EmailQueueService instance.
func GetEmailQueue() *EmailQueueService {
	return globalEmailQueue
}

// EnqueueEmail persists an email job to the PostgreSQL database and immediately signals the worker.
func EnqueueEmail(recipientEmail, recipientName, fromName, subject, bodyHTML, category, referenceID string) (*models.EmailJob, error) {
	if globalEmailQueue == nil || globalEmailQueue.db == nil {
		log.Warn().Str("to", logutil.MaskEmail(recipientEmail)).Str("subject", subject).Msg("Email queue service is not initialized, falling back to direct send")
		if err := SendHTMLEmail(recipientEmail, subject, fromName, bodyHTML); err != nil {
			observeCycle("email_queue", 0, 0, err)
			return nil, err
		}
		return nil, nil
	}

	now := time.Now().UTC()

	// Deduplication protection: Prevent sending duplicate emails for the same incident/reference within 10 minutes
	if referenceID != "" && category != "" && recipientEmail != "" {
		var duplicateCount int64
		_ = globalEmailQueue.db.Model(&models.EmailJob{}).
			Where("recipient_email = ? AND category = ? AND reference_id = ? AND created_at >= ?", recipientEmail, category, referenceID, now.Add(-10*time.Minute)).
			Count(&duplicateCount).Error
		if duplicateCount > 0 {
			log.Info().
				Str("to", logutil.MaskEmail(recipientEmail)).
				Str("category", category).
				Str("ref", referenceID).
				Msg("Skipping duplicate email enqueue (incident already dispatched within deduplication window)")
			return nil, nil
		}
	}

	jobID := fmt.Sprintf("job_mail_%d_%s", now.UnixNano(), uuid.New().String()[:8])

	job := models.EmailJob{
		ID:             jobID,
		RecipientEmail: recipientEmail,
		RecipientName:  recipientName,
		FromName:       fromName,
		Subject:        subject,
		BodyHTML:       bodyHTML,
		Category:       category,
		ReferenceID:    referenceID,
		Status:         "pending",
		Attempts:       0,
		MaxAttempts:    5,
		NextRetryAt:    &now,
		CreatedAt:      now,
		UpdatedAt:      now,
	}

	if err := globalEmailQueue.db.Create(&job).Error; err != nil {
		log.Error().Err(err).Str("to", logutil.MaskEmail(recipientEmail)).Msg("Failed to enqueue email job to database")
		// Safe fallback: try direct sending if database insert fails, and preserve delivery errors for observability
		if sendErr := SendHTMLEmail(recipientEmail, subject, fromName, bodyHTML); sendErr != nil {
			observeCycle("email_queue", 0, 0, sendErr)
		}
		return nil, err
	}

	log.Info().
		Str("job_id", job.ID).
		Str("to", logutil.MaskEmail(recipientEmail)).
		Str("category", category).
		Str("subject", subject).
		Msg("Email job successfully persisted to queue")

	// Trigger worker immediately for zero-delay delivery
	select {
	case queueTriggerChan <- struct{}{}:
	default:
	}

	return &job, nil
}

// EnqueueLifecycleEmailOnce menyimpan job email siklus hidup (mis. H-3 renewal,
// grace period, transisi paket) dengan deduplikasi PERMANEN terhadap pasangan
// (recipient_email, category, reference_id) tanpa batas jendela 10 menit.
// Mencegah pengiriman berulang oleh background worker periodik setiap jam.
func EnqueueLifecycleEmailOnce(db *gorm.DB, recipientEmail, recipientName, fromName, subject, bodyHTML, category, referenceID string) (*models.EmailJob, error) {
	targetDB := db
	if targetDB == nil && globalEmailQueue != nil {
		targetDB = globalEmailQueue.db
	}
	if targetDB == nil || !targetDB.Migrator().HasTable(&models.EmailJob{}) {
		return EnqueueEmail(recipientEmail, recipientName, fromName, subject, bodyHTML, category, referenceID)
	}
	if recipientEmail == "" || category == "" || referenceID == "" {
		return EnqueueEmail(recipientEmail, recipientName, fromName, subject, bodyHTML, category, referenceID)
	}

	now := time.Now().UTC()
	var existingCount int64
	if err := targetDB.Model(&models.EmailJob{}).
		Where("recipient_email = ? AND category = ? AND reference_id = ?", recipientEmail, category, referenceID).
		Count(&existingCount).Error; err == nil && existingCount > 0 {
		return nil, nil
	}

	job := models.EmailJob{
		ID:             fmt.Sprintf("job_mail_%d_%s", now.UnixNano(), uuid.New().String()[:8]),
		RecipientEmail: recipientEmail,
		RecipientName:  recipientName,
		FromName:       fromName,
		Subject:        subject,
		BodyHTML:       bodyHTML,
		Category:       category,
		ReferenceID:    referenceID,
		Status:         "pending",
		Attempts:       0,
		MaxAttempts:    5,
		NextRetryAt:    &now,
		CreatedAt:      now,
		UpdatedAt:      now,
	}

	if err := targetDB.Create(&job).Error; err != nil {
		log.Error().Err(err).Str("to", logutil.MaskEmail(recipientEmail)).Str("ref", referenceID).Msg("Failed to enqueue lifecycle email job")
		return nil, err
	}

	if globalEmailQueue != nil && globalEmailQueue.db != nil {
		select {
		case queueTriggerChan <- struct{}{}:
		default:
		}
	}

	return &job, nil
}

// runWorker is the daemon goroutine that continuously monitors and processes email jobs with backoff retry.
func (s *EmailQueueService) runWorker() {
	workerShutdownMu.Lock()
	stopCh := workerShutdownChan
	doneCh := workerDoneChan
	workerShutdownMu.Unlock()

	restarted := false
	defer func() {
		if r := recover(); r != nil {
			log.Error().Interface("panic", r).Msg("Recovered from panic in EmailQueueService worker")
			select {
			case <-stopCh:
			default:
				restarted = true
				go s.runWorker()
			}
		}
		if !restarted {
			select {
			case <-doneCh:
			default:
				close(doneCh)
			}
		}
	}()

	ticker := time.NewTicker(5 * time.Second)
	defer ticker.Stop()

	// Recover any orphaned 'processing' jobs left behind after a crash/restart
	s.recoverStaleProcessingJobs()

	for {
		select {
		case <-stopCh:
			log.Info().Msg("Email queue worker received shutdown signal")
			return
		case <-ticker.C:
			s.recoverStaleProcessingJobs()
			s.processPendingJobs()
		case <-queueTriggerChan:
			s.processPendingJobs()
		}
	}
}

// recoverStaleProcessingJobs resets orphaned 'processing' rows back to 'pending' (or 'failed' once exhausted)
// when an instance crashes or shuts down mid-SMTP dispatch.
func (s *EmailQueueService) recoverStaleProcessingJobs() {
	if s == nil || s.db == nil {
		return
	}
	now := time.Now().UTC()
	cutoff := now.Add(-staleEmailProcessingThreshold)
	_ = s.db.Model(&models.EmailJob{}).
		Where("status = ? AND updated_at <= ? AND attempts < max_attempts", "processing", cutoff).
		Updates(map[string]interface{}{
			"status":        "pending",
			"next_retry_at": &now,
			"updated_at":    now,
		}).Error
	_ = s.db.Model(&models.EmailJob{}).
		Where("status = ? AND updated_at <= ? AND attempts >= max_attempts", "processing", cutoff).
		Updates(map[string]interface{}{
			"status":     "failed",
			"updated_at": now,
		}).Error
}

// processPendingJobs queries and dispatches pending or eligible retry email jobs.
func (s *EmailQueueService) processPendingJobs() {
	if s == nil || s.db == nil {
		return
	}

	now := time.Now().UTC()
	var jobs []models.EmailJob

	// Fetch up to 10 jobs that are pending or failed-retryable whose retry time has arrived
	err := s.db.Where(
		"(status = 'pending' OR (status = 'failed' AND attempts < max_attempts)) AND (next_retry_at IS NULL OR next_retry_at <= ?)",
		now,
	).Order("created_at ASC").Limit(10).Find(&jobs).Error

	if err != nil || len(jobs) == 0 {
		return
	}

	for _, job := range jobs {
		s.dispatchJob(job)
	}
}

// dispatchJob atomically claims a pending/retryable job and delivers it via SMTP.
func (s *EmailQueueService) dispatchJob(job models.EmailJob) {
	now := time.Now().UTC()

	// 1. Atomic claim guard to prevent duplicate delivery across concurrent workers/replicas
	claimRes := s.db.Model(&models.EmailJob{}).
		Where("id = ? AND (status = 'pending' OR (status = 'failed' AND attempts < max_attempts))", job.ID).
		Updates(map[string]interface{}{
			"status":     "processing",
			"updated_at": now,
		})
	if claimRes.Error != nil || claimRes.RowsAffected == 0 {
		return
	}

	// 2. Execute SMTP delivery
	err := SendHTMLEmail(job.RecipientEmail, job.Subject, job.FromName, job.BodyHTML)
	observeCycle("email_queue", 0, 0, err)

	if err == nil {
		// Delivery Successful
		s.db.Model(&models.EmailJob{}).Where("id = ?", job.ID).Updates(map[string]interface{}{
			"status":     "sent",
			"sent_at":    &now,
			"last_error": "",
			"updated_at": now,
		})
		log.Info().
			Str("job_id", job.ID).
			Str("to", logutil.MaskEmail(job.RecipientEmail)).
			Str("subject", job.Subject).
			Msg("Email job successfully delivered via queue")
	} else {
		// Delivery Failed: apply exponential backoff
		newAttempts := job.Attempts + 1
		backoffDuration := calculateBackoff(newAttempts)
		nextRetry := now.Add(backoffDuration)

		newStatus := "pending"
		if newAttempts >= job.MaxAttempts {
			newStatus = "failed"
		}

		s.db.Model(&models.EmailJob{}).Where("id = ?", job.ID).Updates(map[string]interface{}{
			"status":        newStatus,
			"attempts":      newAttempts,
			"last_error":    err.Error(),
			"next_retry_at": &nextRetry,
			"updated_at":    now,
		})

		if newStatus == "failed" {
			NotifyTelegramSystemError(
				"email_queue_failed",
				fmt.Sprintf("Email job %s ke %s gagal permanen (%d/%d percobaan): %s", job.ID, maskEmailForAlert(job.RecipientEmail), newAttempts, job.MaxAttempts, truncateTextForAlert(err.Error(), 180)),
			)
		}

		log.Warn().
			Err(err).
			Str("job_id", job.ID).
			Int("attempt", newAttempts).
			Str("status", newStatus).
			Time("next_retry_at", nextRetry).
			Msg("Email job delivery failed, scheduled for retry")
	}
}

// calculateBackoff implements industry-standard exponential backoff:
// Attempt 1: 15s | Attempt 2: 1m | Attempt 3: 5m | Attempt 4: 15m | Attempt 5: 1h
func calculateBackoff(attempt int) time.Duration {
	switch attempt {
	case 1:
		return 15 * time.Second
	case 2:
		return 1 * time.Minute
	case 3:
		return 5 * time.Minute
	case 4:
		return 15 * time.Minute
	default:
		return 1 * time.Hour
	}
}

// ShutdownEmailWorker cleanly stops the email worker and waits for in-flight dispatch up to ctx deadline.
func ShutdownEmailWorker(ctx context.Context) {
	workerShutdownMu.Lock()
	stopCh := workerShutdownChan
	doneCh := workerDoneChan
	initialized := globalEmailQueue != nil
	workerShutdownMu.Unlock()

	if stopCh != nil {
		select {
		case <-stopCh:
		default:
			close(stopCh)
		}
	}
	if !initialized || doneCh == nil {
		return
	}
	if ctx == nil {
		return
	}
	select {
	case <-doneCh:
	case <-ctx.Done():
	}
}
