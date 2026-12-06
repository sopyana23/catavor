package services

import (
	"context"
	"encoding/json"
	"strings"
	"sync"
	"time"

	"catavor-backend/internal/database"
	"catavor-backend/internal/models"

	"github.com/google/uuid"
	"github.com/rs/zerolog/log"
)

const (
	redisNotificationPubSubChannel = "catavor:sse:notifications"
	DefaultMaxGlobalSSEClients     = 2000
	DefaultMaxSSEClientsPerUser    = 8
)

// SSEClient represents an active Server-Sent Events subscriber connection.
type SSEClient struct {
	ID             string
	UserID         uint
	StoreID        uint
	StorePlan      string
	PlatformRole   string // e.g. "superadmin", "support", "staff", "merchant", "user"
	SessionTokenID string // JTI sesi autentikasi asal agar koneksi putus real-time saat dicabut
	CanReadSupport bool
	Send           chan []byte
	Done           chan struct{}
	seq            uint64
	closeOnce      sync.Once
}

func (c *SSEClient) closeStreams() {
	if c == nil {
		return
	}
	c.closeOnce.Do(func() {
		if c.Done != nil {
			close(c.Done)
		}
		if c.Send != nil {
			close(c.Send)
		}
	})
}

// NotificationHub coordinates realtime notification broadcasts to connected clients.
type NotificationHub struct {
	clients           map[*SSEClient]bool
	mu                sync.RWMutex
	nodeID            string
	bridgeOnce        sync.Once
	bridgeDone        chan struct{}
	maxGlobalClients  int
	maxClientsPerUser int
	nextSeq           uint64
}

var Hub *NotificationHub
var hubOnce sync.Once

// GetNotificationHub returns the singleton NotificationHub instance.
func GetNotificationHub() *NotificationHub {
	hubOnce.Do(func() {
		Hub = &NotificationHub{
			clients:           make(map[*SSEClient]bool),
			nodeID:            uuid.NewString(),
			maxGlobalClients:  DefaultMaxGlobalSSEClients,
			maxClientsPerUser: DefaultMaxSSEClientsPerUser,
		}
	})
	return Hub
}

// SetLimits mengatur batas kapasitas koneksi SSE global dan per-pengguna (nilai <= 0 mengembalikan default).
func (h *NotificationHub) SetLimits(maxGlobal, maxPerUser int) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if maxGlobal <= 0 {
		h.maxGlobalClients = DefaultMaxGlobalSSEClients
	} else {
		h.maxGlobalClients = maxGlobal
	}
	if maxPerUser <= 0 {
		h.maxClientsPerUser = DefaultMaxSSEClientsPerUser
	} else {
		h.maxClientsPerUser = maxPerUser
	}
}

func (h *NotificationHub) effectiveLimitsLocked() (maxGlobal int, maxPerUser int) {
	maxGlobal = h.maxGlobalClients
	if maxGlobal <= 0 {
		maxGlobal = DefaultMaxGlobalSSEClients
	}
	maxPerUser = h.maxClientsPerUser
	if maxPerUser <= 0 {
		maxPerUser = DefaultMaxSSEClientsPerUser
	}
	return maxGlobal, maxPerUser
}

// PlanMatchesTarget membandingkan paket toko dengan target paket siaran secara case-insensitive
// serta mendukung kompatibilitas target legacy 'pro' untuk 'pro_starter' dan 'pro_business'.
func PlanMatchesTarget(clientPlan, targetPlanCode string) bool {
	target := strings.ToLower(strings.TrimSpace(targetPlanCode))
	if target == "" {
		return false
	}
	client := strings.ToLower(strings.TrimSpace(clientPlan))
	if client == "" {
		client = "free"
	}
	if client == target {
		return true
	}
	if target == "pro" && (client == "pro_starter" || client == "pro_business") {
		return true
	}
	return false
}

// Register adds a new SSEClient to the hub with optional platformRole and support permission flag.
func (h *NotificationHub) Register(userID, storeID uint, storePlan, platformRole string, canReadSupport ...bool) *SSEClient {
	return h.RegisterWithSession(userID, storeID, storePlan, platformRole, "", canReadSupport...)
}

// RegisterWithSession mendaftarkan klien SSE baru dan mengikatnya pada SessionTokenID (JTI) asal.
// Jika batas global tercapai pada pemanggil internal, klien global tertua digusur agar memori tetap terbatas.
func (h *NotificationHub) RegisterWithSession(userID, storeID uint, storePlan, platformRole, sessionTokenID string, canReadSupport ...bool) *SSEClient {
	client, ok := h.registerInternal(userID, storeID, storePlan, platformRole, sessionTokenID, true, canReadSupport...)
	if ok {
		return client
	}
	return nil
}

// TryRegisterWithSession mendaftarkan klien SSE baru dengan penegakan batas per-pengguna (eviksi koneksi
// tertua milik pengguna yang sama) dan batas global (mengembalikan false bila hub penuh agar HTTP membalas 429).
func (h *NotificationHub) TryRegisterWithSession(userID, storeID uint, storePlan, platformRole, sessionTokenID string, canReadSupport ...bool) (*SSEClient, bool) {
	return h.registerInternal(userID, storeID, storePlan, platformRole, sessionTokenID, false, canReadSupport...)
}

func (h *NotificationHub) registerInternal(userID, storeID uint, storePlan, platformRole, sessionTokenID string, evictGlobalOnFull bool, canReadSupport ...bool) (*SSEClient, bool) {
	h.mu.Lock()
	defer h.mu.Unlock()

	if h.clients == nil {
		h.clients = make(map[*SSEClient]bool)
	}

	maxGlobal, maxPerUser := h.effectiveLimitsLocked()

	// Eviksi koneksi tertua milik pengguna yang sama bila melebihi batas tab per-pengguna.
	if userID > 0 && maxPerUser > 0 {
		for {
			userCount := 0
			var oldest *SSEClient
			for c := range h.clients {
				if c.UserID == userID {
					userCount++
					if oldest == nil || c.seq < oldest.seq {
						oldest = c
					}
				}
			}
			if userCount < maxPerUser || oldest == nil {
				break
			}
			delete(h.clients, oldest)
			oldest.closeStreams()
			log.Debug().
				Str("evicted_client_id", oldest.ID).
				Uint("user_id", userID).
				Int("max_per_user", maxPerUser).
				Msg("SSE client evicted due to per-user connection cap")
		}
	}

	// Enforce hard global cap to prevent FD/goroutine exhaustion.
	if maxGlobal > 0 && len(h.clients) >= maxGlobal {
		if !evictGlobalOnFull {
			log.Warn().
				Uint("user_id", userID).
				Int("active_clients", len(h.clients)).
				Int("max_global_clients", maxGlobal).
				Msg("SSE connection rejected: global capacity reached")
			return nil, false
		}
		var oldest *SSEClient
		for c := range h.clients {
			if oldest == nil || c.seq < oldest.seq {
				oldest = c
			}
		}
		if oldest != nil {
			delete(h.clients, oldest)
			oldest.closeStreams()
		}
	}

	normalizedPlan := strings.ToLower(strings.TrimSpace(storePlan))
	if normalizedPlan == "" {
		normalizedPlan = "free"
	}
	normRole := strings.ToLower(strings.TrimSpace(platformRole))
	hasSupportRead := normRole == "superadmin" || normRole == "support"
	if len(canReadSupport) > 0 {
		hasSupportRead = canReadSupport[0]
	}

	h.nextSeq++
	client := &SSEClient{
		ID:             uuid.New().String(),
		UserID:         userID,
		StoreID:        storeID,
		StorePlan:      normalizedPlan,
		PlatformRole:   normRole,
		SessionTokenID: strings.TrimSpace(sessionTokenID),
		CanReadSupport: hasSupportRead,
		Send:           make(chan []byte, 64),
		Done:           make(chan struct{}),
		seq:            h.nextSeq,
	}

	h.clients[client] = true
	log.Debug().
		Str("client_id", client.ID).
		Uint("user_id", userID).
		Uint("store_id", storeID).
		Str("plan", client.StorePlan).
		Str("role", client.PlatformRole).
		Int("active_clients", len(h.clients)).
		Msg("SSE Notification client connected")

	return client, true
}

// Unregister removes an SSEClient from the hub.
func (h *NotificationHub) Unregister(client *SSEClient) {
	if client == nil {
		return
	}
	h.mu.Lock()
	defer h.mu.Unlock()

	if _, ok := h.clients[client]; ok {
		delete(h.clients, client)
		client.closeStreams()
		log.Debug().
			Str("client_id", client.ID).
			Int("active_clients", len(h.clients)).
			Msg("SSE Notification client disconnected")
	}
}

// UpdateClientSessionToken memperbarui SessionTokenID pada SSEClient aktif saat sliding token rotation
// sehingga pencabutan token baru tetap memutus koneksi SSE yang dibuka sebelum rotasi.
func (h *NotificationHub) UpdateClientSessionToken(oldTokenID, newTokenID string) int {
	oldTok := strings.TrimSpace(oldTokenID)
	newTok := strings.TrimSpace(newTokenID)
	if oldTok == "" || newTok == "" || oldTok == newTok {
		return 0
	}
	h.mu.Lock()
	defer h.mu.Unlock()
	updated := 0
	for client := range h.clients {
		if client.SessionTokenID == oldTok {
			client.SessionTokenID = newTok
			updated++
		}
	}
	return updated
}

func (h *NotificationHub) disconnectMatchingLocked(match func(*SSEClient) bool) int {
	if len(h.clients) == 0 {
		return 0
	}
	payload, _ := json.Marshal(map[string]interface{}{
		"event":     "session_revoked",
		"reason":    "session_revoked",
		"timestamp": time.Now().UTC().Format(time.RFC3339),
	})
	disconnected := 0
	for client := range h.clients {
		if match(client) {
			if len(payload) > 0 {
				select {
				case client.Send <- payload:
				default:
				}
			}
			delete(h.clients, client)
			client.closeStreams()
			disconnected++
		}
	}
	return disconnected
}

// DisconnectSession memutus seluruh stream SSE aktif yang memakai SessionTokenID tertentu (lokal + Redis Pub/Sub).
func (h *NotificationHub) DisconnectSession(tokenID string) int {
	tok := strings.TrimSpace(tokenID)
	if tok == "" {
		return 0
	}
	h.mu.Lock()
	count := h.disconnectMatchingLocked(func(c *SSEClient) bool {
		return c.SessionTokenID == tok
	})
	h.mu.Unlock()

	if database.IsRedisAvailable() {
		env := hubPubSubEnvelope{
			OriginNode:     h.nodeID,
			Kind:           "session_revoked",
			SessionTokenID: tok,
		}
		if b, err := json.Marshal(env); err == nil {
			_ = database.PublishEvent(context.Background(), redisNotificationPubSubChannel, string(b))
		}
	}
	return count
}

// DisconnectOtherSessions memutus seluruh stream SSE milik userID kecuali keepTokenID (lokal + Redis Pub/Sub).
func (h *NotificationHub) DisconnectOtherSessions(userID uint, keepTokenID string) int {
	if userID == 0 {
		return 0
	}
	keep := strings.TrimSpace(keepTokenID)
	h.mu.Lock()
	count := h.disconnectMatchingLocked(func(c *SSEClient) bool {
		return c.UserID == userID && (keep == "" || c.SessionTokenID != keep)
	})
	h.mu.Unlock()

	if database.IsRedisAvailable() {
		env := hubPubSubEnvelope{
			OriginNode:     h.nodeID,
			Kind:           "sessions_revoked_others",
			TargetUserID:   userID,
			SessionTokenID: keep,
		}
		if b, err := json.Marshal(env); err == nil {
			_ = database.PublishEvent(context.Background(), redisNotificationPubSubChannel, string(b))
		}
	}
	return count
}

// DisconnectAllUserSessions memutus seluruh stream SSE milik userID saat seluruh sesi dicabut.
func (h *NotificationHub) DisconnectAllUserSessions(userID uint) int {
	return h.DisconnectOtherSessions(userID, "")
}

// UpdateStorePlan memperbarui StorePlan seluruh koneksi SSE aktif milik storeID saat paket toko berubah.
func (h *NotificationHub) UpdateStorePlan(storeID uint, newPlan string) int {
	if storeID == 0 {
		return 0
	}
	normalized := strings.ToLower(strings.TrimSpace(newPlan))
	if normalized == "" {
		normalized = "free"
	}

	h.mu.Lock()
	defer h.mu.Unlock()

	updated := 0
	for client := range h.clients {
		if client.StoreID == storeID {
			client.StorePlan = normalized
			updated++
		}
	}
	return updated
}

// GetActiveClientsCount returns the number of currently connected SSE clients.
func (h *NotificationHub) GetActiveClientsCount() int {
	h.mu.RLock()
	defer h.mu.RUnlock()
	return len(h.clients)
}

type hubPubSubEnvelope struct {
	OriginNode       string               `json:"origin_node"`
	Kind             string               `json:"kind"` // "notification" | "notification_deleted" | "ticket_event" | "store_event" | "quota_event" | "session_revoked" | "sessions_revoked_others"
	NotificationID   string               `json:"notification_id,omitempty"`
	Notification     *models.Notification `json:"notification,omitempty"`
	TargetRecipients string               `json:"target_recipients,omitempty"`
	EventType        string               `json:"event_type,omitempty"`
	TicketData       interface{}          `json:"ticket_data,omitempty"`
	StoreData        interface{}          `json:"store_data,omitempty"`
	QuotaData        interface{}          `json:"quota_data,omitempty"`
	TargetUserID     uint                 `json:"target_user_id,omitempty"`
	TargetStoreID    uint                 `json:"target_store_id,omitempty"`
	TargetRole       string               `json:"target_role,omitempty"`
	SessionTokenID   string               `json:"session_token_id,omitempty"`
}

// StartRedisPubSubBridge mendengarkan channel Redis Pub/Sub agar siaran/pencabutan SSE tetap tersampaikan
// ke seluruh instance saat horizontal scaling, dengan auto-reconnect backoff eksponensial saat Redis terputus.
func (h *NotificationHub) StartRedisPubSubBridge(ctx context.Context) {
	if !database.IsRedisAvailable() {
		return
	}
	h.bridgeOnce.Do(func() {
		done := make(chan struct{})
		h.mu.Lock()
		h.bridgeDone = done
		h.mu.Unlock()
		SafeGo("redis_sse_pubsub_bridge", func() {
			defer close(done)
			const (
				initialBackoff = 1 * time.Second
				maxBackoff     = 5 * time.Second
			)
			backoff := initialBackoff
			for {
				if ctx.Err() != nil {
					log.Info().Msg("SSE NotificationHub Redis Pub/Sub bridge stopped gracefully")
					return
				}

				msgCh, closeFn, err := database.SubscribeEvents(ctx, redisNotificationPubSubChannel)
				if err != nil {
					log.Warn().Err(err).Dur("retry_in", backoff).Msg("Failed to subscribe Redis SSE Pub/Sub bridge; retrying with backoff")
					NotifyTelegramSystemError("redis_sse_pubsub", err.Error())
					select {
					case <-ctx.Done():
						return
					case <-time.After(backoff):
					}
					backoff *= 2
					if backoff > maxBackoff {
						backoff = maxBackoff
					}
					continue
				}

				connectedAt := time.Now()
				log.Info().Str("channel", redisNotificationPubSubChannel).Msg("SSE NotificationHub Redis Pub/Sub bridge connected")
				for raw := range msgCh {
					var env hubPubSubEnvelope
					if err := json.Unmarshal([]byte(raw), &env); err != nil {
						continue
					}
					if env.OriginNode == h.nodeID {
						continue
					}
					if env.Notification != nil && env.TargetRecipients != "" {
						env.Notification.TargetRecipients = env.TargetRecipients
					}
					switch env.Kind {
					case "notification":
						if env.Notification != nil {
							h.dispatchLocalBroadcast(env.Notification)
						}
					case "notification_deleted":
						if env.NotificationID != "" {
							h.dispatchLocalRemoval(env.NotificationID, env.Notification)
						}
					case "ticket_event":
						if env.EventType != "" {
							h.dispatchLocalTicketEvent(env.EventType, env.TicketData, env.TargetUserID, env.TargetStoreID, env.TargetRole)
						}
					case "store_event":
						if env.EventType != "" {
							h.dispatchLocalStoreEvent(env.EventType, env.StoreData, env.TargetStoreID, env.TargetUserID)
						}
					case "quota_event":
						if env.TargetStoreID > 0 {
							h.dispatchLocalQuotaEvent(env.TargetStoreID, env.QuotaData, env.TargetUserID)
						}
					case "session_revoked":
						if env.SessionTokenID != "" {
							h.mu.Lock()
							h.disconnectMatchingLocked(func(c *SSEClient) bool {
								return c.SessionTokenID == env.SessionTokenID
							})
							h.mu.Unlock()
						}
					case "sessions_revoked_others":
						if env.TargetUserID > 0 {
							h.mu.Lock()
							h.disconnectMatchingLocked(func(c *SSEClient) bool {
								return c.UserID == env.TargetUserID && (env.SessionTokenID == "" || c.SessionTokenID != env.SessionTokenID)
							})
							h.mu.Unlock()
						}
					}
				}
				closeFn()

				if ctx.Err() != nil {
					log.Info().Msg("SSE NotificationHub Redis Pub/Sub bridge stopped gracefully")
					return
				}

				if time.Since(connectedAt) >= 10*time.Second {
					backoff = initialBackoff
				}
				log.Warn().Dur("retry_in", backoff).Msg("Redis SSE Pub/Sub stream closed unexpectedly; reconnecting")
				select {
				case <-ctx.Done():
					return
				case <-time.After(backoff):
				}
				backoff *= 2
				if backoff > maxBackoff {
					backoff = maxBackoff
				}
			}
		})
	})
}

// Broadcast sends a general notification to all matching clients in real-time (and publishes to Redis if active).
func (h *NotificationHub) Broadcast(notif *models.Notification) {
	if notif == nil {
		return
	}
	sentCount := h.dispatchLocalBroadcast(notif)

	if database.IsRedisAvailable() {
		env := hubPubSubEnvelope{
			OriginNode:       h.nodeID,
			Kind:             "notification",
			NotificationID:   notif.ID,
			Notification:     notif,
			TargetRecipients: notif.TargetRecipients,
		}
		if b, err := json.Marshal(env); err == nil {
			_ = database.PublishEvent(context.Background(), redisNotificationPubSubChannel, string(b))
		}
	}

	observeCycle("sse_hub", 0, int64(sentCount), nil)
	log.Info().
		Str("notif_id", notif.ID).
		Str("target_type", notif.TargetType).
		Str("target_plan", notif.TargetPlanCode).
		Int("sent_count", sentCount).
		Msg("Realtime notification broadcast delivered")
}

func (h *NotificationHub) dispatchLocalBroadcast(notif *models.Notification) int {
	h.mu.RLock()
	defer h.mu.RUnlock()

	if len(h.clients) == 0 || notif == nil {
		return 0
	}

	payload, err := json.Marshal(map[string]interface{}{
		"event":        "notification",
		"notification": notif.SanitizedForRecipient(),
		"timestamp":    time.Now().UTC().Format(time.RFC3339),
	})
	if err != nil {
		log.Error().Err(err).Msg("Failed to serialize notification SSE broadcast")
		return 0
	}

	sentCount := 0
	for client := range h.clients {
		if h.isClientTargetMatch(client, notif) {
			select {
			case client.Send <- payload:
				sentCount++
			default:
				log.Warn().Str("client_id", client.ID).Msg("SSE client buffer full, skipping frame")
			}
		}
	}
	return sentCount
}

// BroadcastRemoval mengirimkan event real-time notification_deleted saat admin mencabut atau menghapus siaran.
func (h *NotificationHub) BroadcastRemoval(notifID string, notif *models.Notification) {
	if strings.TrimSpace(notifID) == "" {
		return
	}
	sentCount := h.dispatchLocalRemoval(notifID, notif)

	if database.IsRedisAvailable() {
		var recipients string
		if notif != nil {
			recipients = notif.TargetRecipients
		}
		env := hubPubSubEnvelope{
			OriginNode:       h.nodeID,
			Kind:             "notification_deleted",
			NotificationID:   notifID,
			Notification:     notif,
			TargetRecipients: recipients,
		}
		if b, err := json.Marshal(env); err == nil {
			_ = database.PublishEvent(context.Background(), redisNotificationPubSubChannel, string(b))
		}
	}

	log.Info().
		Str("notif_id", notifID).
		Int("sent_count", sentCount).
		Msg("Realtime notification revocation delivered")
}

func (h *NotificationHub) dispatchLocalRemoval(notifID string, notif *models.Notification) int {
	h.mu.RLock()
	defer h.mu.RUnlock()

	if len(h.clients) == 0 {
		return 0
	}

	payload, err := json.Marshal(map[string]interface{}{
		"event":           "notification_deleted",
		"notification_id": notifID,
		"timestamp":       time.Now().UTC().Format(time.RFC3339),
	})
	if err != nil {
		return 0
	}

	sentCount := 0
	for client := range h.clients {
		if notif != nil && !h.isClientTargetMatch(client, notif) {
			continue
		}
		select {
		case client.Send <- payload:
			sentCount++
		default:
			log.Warn().Str("client_id", client.ID).Msg("SSE client buffer full, skipping revocation frame")
		}
	}
	return sentCount
}

// BroadcastTicketEvent sends a real-time ticket event (created, replied, status change)
// to either a specific user and store, or support-authorized platform staff, and bridges via Redis Pub/Sub.
func (h *NotificationHub) BroadcastTicketEvent(eventType string, ticketData interface{}, targetUserID uint, targetStoreID uint, targetRole string) {
	sentCount := h.dispatchLocalTicketEvent(eventType, ticketData, targetUserID, targetStoreID, targetRole)

	if database.IsRedisAvailable() {
		env := hubPubSubEnvelope{
			OriginNode:    h.nodeID,
			Kind:          "ticket_event",
			EventType:     eventType,
			TicketData:    ticketData,
			TargetUserID:  targetUserID,
			TargetStoreID: targetStoreID,
			TargetRole:    strings.ToLower(strings.TrimSpace(targetRole)),
		}
		if b, err := json.Marshal(env); err == nil {
			_ = database.PublishEvent(context.Background(), redisNotificationPubSubChannel, string(b))
		}
	}

	log.Info().
		Str("event", eventType).
		Uint("target_user", targetUserID).
		Uint("target_store", targetStoreID).
		Str("target_role", strings.ToLower(strings.TrimSpace(targetRole))).
		Int("sent_count", sentCount).
		Msg("Realtime ticket broadcast delivered")
}

func (h *NotificationHub) dispatchLocalTicketEvent(eventType string, ticketData interface{}, targetUserID uint, targetStoreID uint, targetRole string) int {
	h.mu.RLock()
	defer h.mu.RUnlock()

	if len(h.clients) == 0 {
		return 0
	}

	targetRoleClean := strings.ToLower(strings.TrimSpace(targetRole))

	payload, err := json.Marshal(map[string]interface{}{
		"event":     eventType,
		"ticket":    ticketData,
		"timestamp": time.Now().Format(time.RFC3339),
	})
	if err != nil {
		log.Error().Err(err).Msg("Failed to serialize ticket SSE broadcast")
		return 0
	}

	sentCount := 0
	for client := range h.clients {
		shouldSend := false

		// 1. Target by User ID & Store ID (Store-Scoped Isolation for Merchants)
		if targetUserID > 0 && client.UserID == targetUserID {
			if targetStoreID > 0 {
				// If merchant client is scoped to a store, it MUST match targetStoreID, or client.StoreID == 0 (account level)
				if client.StoreID == 0 || client.StoreID == targetStoreID {
					shouldSend = true
				}
			} else {
				shouldSend = true
			}
		}

		// 2. Target by Role (granular RBAC: hanya staf dengan izin support:tickets:read)
		if targetRoleClean != "" {
			if targetRoleClean == "superadmin" || targetRoleClean == "support" {
				if client.CanReadSupport {
					shouldSend = true
				}
			} else if client.PlatformRole == targetRoleClean {
				shouldSend = true
			}
		}

		// 3. Broadcast to all if no target specified
		if targetUserID == 0 && targetRoleClean == "" {
			shouldSend = true
		}

		if shouldSend {
			select {
			case client.Send <- payload:
				sentCount++
			default:
				log.Warn().Str("client_id", client.ID).Msg("SSE client buffer full, skipping ticket event")
			}
		}
	}

	return sentCount
}

// BroadcastStoreEvent sends a real-time store lifecycle event (such as store_status_updated)
// to connected clients for that store, specific user, or platform administrators (bridged via Redis Pub/Sub).
func (h *NotificationHub) BroadcastStoreEvent(eventType string, storeData interface{}, targetStoreID uint, targetUserID ...uint) {
	var uID uint
	if len(targetUserID) > 0 {
		uID = targetUserID[0]
	}

	sentCount := h.dispatchLocalStoreEvent(eventType, storeData, targetStoreID, uID)

	if database.IsRedisAvailable() {
		env := hubPubSubEnvelope{
			OriginNode:    h.nodeID,
			Kind:          "store_event",
			EventType:     eventType,
			StoreData:     storeData,
			TargetStoreID: targetStoreID,
			TargetUserID:  uID,
		}
		if b, err := json.Marshal(env); err == nil {
			_ = database.PublishEvent(context.Background(), redisNotificationPubSubChannel, string(b))
		}
	}

	log.Info().
		Str("event", eventType).
		Uint("target_store", targetStoreID).
		Uint("target_user", uID).
		Int("sent_count", sentCount).
		Msg("Realtime store broadcast delivered")
}

func (h *NotificationHub) dispatchLocalStoreEvent(eventType string, storeData interface{}, targetStoreID uint, targetUserID uint) int {
	h.mu.RLock()
	defer h.mu.RUnlock()

	if len(h.clients) == 0 {
		return 0
	}

	payload, err := json.Marshal(map[string]interface{}{
		"event":     eventType,
		"store":     storeData,
		"timestamp": time.Now().Format(time.RFC3339),
	})
	if err != nil {
		log.Error().Err(err).Msg("Failed to serialize store SSE broadcast")
		return 0
	}

	sentCount := 0
	for client := range h.clients {
		shouldSend := false
		if targetStoreID == 0 {
			shouldSend = true
		} else if client.StoreID == targetStoreID {
			shouldSend = true
		} else if models.IsPlatformStaffRole(client.PlatformRole) {
			shouldSend = true
		} else if targetUserID > 0 && client.UserID == targetUserID {
			shouldSend = true
		}

		if shouldSend {
			select {
			case client.Send <- payload:
				sentCount++
			default:
				log.Warn().Str("client_id", client.ID).Msg("SSE client buffer full, skipping store event")
			}
		}
	}
	return sentCount
}

// BroadcastQuotaEvent sends a real-time store quota & storage synchronization event
// to connected clients for that store, account-level portal sessions of targetUserID,
// and platform administrators (bridged via Redis Pub/Sub).
func (h *NotificationHub) BroadcastQuotaEvent(targetStoreID uint, quotaData interface{}, targetUserID ...uint) {
	if targetStoreID == 0 {
		return
	}

	var uID uint
	if len(targetUserID) > 0 {
		uID = targetUserID[0]
	}

	sentCount := h.dispatchLocalQuotaEvent(targetStoreID, quotaData, uID)

	if database.IsRedisAvailable() {
		env := hubPubSubEnvelope{
			OriginNode:    h.nodeID,
			Kind:          "quota_event",
			TargetStoreID: targetStoreID,
			TargetUserID:  uID,
			QuotaData:     quotaData,
		}
		if b, err := json.Marshal(env); err == nil {
			_ = database.PublishEvent(context.Background(), redisNotificationPubSubChannel, string(b))
		}
	}

	log.Info().
		Uint("target_store", targetStoreID).
		Uint("target_user", uID).
		Int("sent_count", sentCount).
		Msg("Realtime quota broadcast delivered")
}

func (h *NotificationHub) dispatchLocalQuotaEvent(targetStoreID uint, quotaData interface{}, targetUserID ...uint) int {
	h.mu.RLock()
	defer h.mu.RUnlock()

	if len(h.clients) == 0 || targetStoreID == 0 {
		return 0
	}

	var uID uint
	if len(targetUserID) > 0 {
		uID = targetUserID[0]
	}

	payload, err := json.Marshal(map[string]interface{}{
		"event":     "quota_updated",
		"store_id":  targetStoreID,
		"quota":     quotaData,
		"timestamp": time.Now().Format(time.RFC3339),
	})
	if err != nil {
		log.Error().Err(err).Msg("Failed to serialize quota SSE broadcast")
		return 0
	}

	sentCount := 0
	for client := range h.clients {
		shouldSend := false
		if client.StoreID == targetStoreID {
			shouldSend = true
		} else if uID > 0 && client.UserID == uID && client.StoreID == 0 {
			// Deliver quota updates to authenticated merchant sessions currently on account/public routes without a scoped slug.
			shouldSend = true
		} else if models.IsPlatformStaffRole(client.PlatformRole) {
			shouldSend = true
		}

		if shouldSend {
			select {
			case client.Send <- payload:
				sentCount++
			default:
				log.Warn().Str("client_id", client.ID).Msg("SSE client buffer full, skipping quota event")
			}
		}
	}
	return sentCount
}

// isClientTargetMatch checks if a connected client satisfies the notification target constraints.
func (h *NotificationHub) isClientTargetMatch(client *SSEClient, notif *models.Notification) bool {
	if client == nil || notif == nil {
		return false
	}
	switch strings.ToLower(strings.TrimSpace(notif.TargetType)) {
	case "all":
		return true
	case "plan":
		return PlanMatchesTarget(client.StorePlan, notif.TargetPlanCode)
	case "single_store":
		return notif.TargetID > 0 && client.StoreID == notif.TargetID
	case "single_user":
		return notif.TargetID > 0 && client.UserID == notif.TargetID
	case "role", "platform_role", "superadmin":
		return models.IsPlatformStaffRole(client.PlatformRole)
	case "specific":
		if notif.TargetRecipients == "" {
			return false
		}
		type RecipientItem struct {
			Type string `json:"type"`
			ID   uint   `json:"id"`
		}
		var items []RecipientItem
		if err := json.Unmarshal([]byte(notif.TargetRecipients), &items); err == nil && len(items) > 0 {
			for _, item := range items {
				if item.Type == "store" && client.StoreID > 0 && item.ID == client.StoreID {
					return true
				}
				if item.Type == "user" && client.UserID > 0 && item.ID == client.UserID {
					return true
				}
			}
		}
		return false
	default:
		return false
	}
}

// IsClientTargetMatchForTest exposes target match checking for security regression tests.
func (h *NotificationHub) IsClientTargetMatchForTest(client *SSEClient, notif *models.Notification) bool {
	return h.isClientTargetMatch(client, notif)
}
