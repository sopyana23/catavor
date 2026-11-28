package security

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"sync"
	"time"
)

// SECURITY (M1/SSE): tiket sekali pakai untuk EventSource.
//
// Masalah: EventSource tidak bisa mengirim header kustom, sehingga JWT harus
// ditaruh di query string (?token=...). URL mudah bocor lewat access log,
// header Referer, riwayat browser, dan cache proxy — JWT berumur 12 jam yang
// bocor dari log sama buruknya dengan tidak mengunci apa pun.
//
// Solusi: klien menukar sesinya (cookie HttpOnly) dengan tiket berumur pendek
// lewat POST /api/notifications/ticket. Tiket hanya bisa dipakai SEKALI dan
// hanya hidup 30 detik. Kalau bocor di log, nilainya sudah mati sebelum
// penyerang sempat memakainya.
//
// Paket ini sengaja berdiri sendiri (tanpa import middleware/handlers) agar
// tidak menimbulkan import cycle.

const (
	SSETicketTTL     = 30 * time.Second
	sseTicketMaxLive = 8 // batas tiket aktif per user, cegah penumpukan memori
)

type sseTicket struct {
	userID       uint
	mfaVerified  bool
	tokenVersion int
	tokenID      string
	expiresAt    time.Time
}

// SSETicketMeta membawa konteks keamanan sesi asal saat tiket SSE diterbitkan.
type SSETicketMeta struct {
	UserID       uint
	MFAVerified  bool
	TokenVersion int
	TokenID      string `json:"token_id,omitempty"`
}

// SSETicketStore menyediakan penyimpanan terdistribusi opsional (mis. Redis GETDEL)
// agar tiket SSE sekali pakai bekerja konsisten lintas node di belakang load balancer.
type SSETicketStore interface {
	Save(ticket string, meta SSETicketMeta, ttl time.Duration) error
	Consume(ticket string) (SSETicketMeta, bool)
}

var (
	sseTicketMu    sync.Mutex
	sseTickets     = map[string]sseTicket{}
	sseTicketStore SSETicketStore
)

// SetSSETicketStore memasang backend penyimpanan eksternal (nil = in-memory lokal).
func SetSSETicketStore(store SSETicketStore) {
	sseTicketMu.Lock()
	sseTicketStore = store
	sseTicketMu.Unlock()
}

// IssueSSETicket membuat tiket acak 32 byte untuk user tertentu.
func IssueSSETicket(userID uint) (string, time.Time, error) {
	return IssueSSETicketWithMeta(userID, false, 0)
}

// IssueSSETicketWithMeta membuat tiket sekali pakai yang mengikat status MFA
// dan versi token sesi pemanggil.
func IssueSSETicketWithMeta(userID uint, mfaVerified bool, tokenVersion int) (string, time.Time, error) {
	return IssueSSETicketWithSession(userID, mfaVerified, tokenVersion, "")
}

// IssueSSETicketWithSession membuat tiket sekali pakai yang turut mengikat ID token sesi (JTI)
// agar Stream SSE dapat memvalidasi dan memutus koneksi secara real-time saat sesi dicabut.
func IssueSSETicketWithSession(userID uint, mfaVerified bool, tokenVersion int, tokenID string) (string, time.Time, error) {
	buf := make([]byte, 32)
	if _, err := rand.Read(buf); err != nil {
		return "", time.Time{}, err
	}
	ticket := base64.RawURLEncoding.EncodeToString(buf)
	now := time.Now().UTC()
	exp := now.Add(SSETicketTTL)
	meta := SSETicketMeta{
		UserID:       userID,
		MFAVerified:  mfaVerified,
		TokenVersion: tokenVersion,
		TokenID:      tokenID,
	}

	sseTicketMu.Lock()
	store := sseTicketStore
	sseTicketMu.Unlock()

	if store != nil {
		if err := store.Save(ticket, meta, SSETicketTTL); err == nil {
			return ticket, exp, nil
		}
	}

	sseTicketMu.Lock()
	defer sseTicketMu.Unlock()

	// Bersihkan tiket kedaluwarsa dan hitung tiket hidup milik user ini.
	live := 0
	for k, v := range sseTickets {
		if now.After(v.expiresAt) {
			delete(sseTickets, k)
			continue
		}
		if v.userID == userID {
			live++
		}
	}

	// Kalau user membuka terlalu banyak stream, buang yang paling cepat habis.
	if live >= sseTicketMaxLive {
		var oldestKey string
		var oldest time.Time
		for k, v := range sseTickets {
			if v.userID != userID {
				continue
			}
			if oldestKey == "" || v.expiresAt.Before(oldest) {
				oldestKey, oldest = k, v.expiresAt
			}
		}
		if oldestKey != "" {
			delete(sseTickets, oldestKey)
		}
	}

	sseTickets[ticket] = sseTicket{
		userID:       userID,
		mfaVerified:  mfaVerified,
		tokenVersion: tokenVersion,
		tokenID:      tokenID,
		expiresAt:    exp,
	}
	return ticket, exp, nil
}

// ConsumeSSETicket memvalidasi dan langsung menghapus tiket (single use).
func ConsumeSSETicket(ticket string) (uint, bool) {
	meta, ok := ConsumeSSETicketWithMeta(ticket)
	if !ok {
		return 0, false
	}
	return meta.UserID, true
}

// ConsumeSSETicketWithMeta memvalidasi dan menghapus tiket sekali pakai beserta metadata sesi asal.
func ConsumeSSETicketWithMeta(ticket string) (SSETicketMeta, bool) {
	if ticket == "" {
		return SSETicketMeta{}, false
	}
	sseTicketMu.Lock()
	store := sseTicketStore
	sseTicketMu.Unlock()

	if store != nil {
		if meta, ok := store.Consume(ticket); ok {
			return meta, true
		}
	}

	sseTicketMu.Lock()
	t, ok := sseTickets[ticket]
	if ok {
		delete(sseTickets, ticket)
	}
	sseTicketMu.Unlock()

	if !ok || time.Now().UTC().After(t.expiresAt) {
		return SSETicketMeta{}, false
	}
	return SSETicketMeta{
		UserID:       t.userID,
		MFAVerified:  t.mfaVerified,
		TokenVersion: t.tokenVersion,
		TokenID:      t.tokenID,
	}, true
}

// ResetSSETickets hanya untuk pengujian.
func ResetSSETickets() {
	sseTicketMu.Lock()
	sseTickets = map[string]sseTicket{}
	sseTicketMu.Unlock()
}

// TicketFingerprint dipakai untuk log tanpa membocorkan tiket utuh.
func TicketFingerprint(ticket string) string {
	sum := sha256.Sum256([]byte(ticket))
	return hex.EncodeToString(sum[:8])
}
