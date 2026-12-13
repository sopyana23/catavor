package database

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"os"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"catavor-backend/internal/logutil"

	"github.com/redis/go-redis/v9"
	"github.com/rs/zerolog/log"
)

var (
	RedisClient       *redis.Client
	redisOnce         sync.Once
	isRedisUp         bool
	redisMu           sync.RWMutex
	redisKeyPrefix    string
	localStoreVerMap  sync.Map // fallback store epoch version when Redis is unavailable
	localSlugVerMap   sync.Map // fallback slug epoch version when Redis is unavailable
)

func resolveRedisChannel(channel string) string {
	if channel == "" {
		return ""
	}
	redisMu.RLock()
	prefix := redisKeyPrefix
	redisMu.RUnlock()
	if prefix == "" {
		prefix = strings.TrimSpace(os.Getenv("REDIS_KEY_PREFIX"))
	}
	if prefix == "" || strings.HasPrefix(channel, prefix) {
		return channel
	}
	return prefix + channel
}

func bumpLocalEpoch(m *sync.Map, key any) uint64 {
	actual, _ := m.LoadOrStore(key, &atomic.Uint64{})
	counter := actual.(*atomic.Uint64)
	next := counter.Add(1)
	if next < 2 {
		next = counter.Add(1)
	}
	return next
}

func readLocalEpoch(m *sync.Map, key any) uint64 {
	if val, ok := m.Load(key); ok {
		if v := val.(*atomic.Uint64).Load(); v > 0 {
			return v
		}
	}
	return 1
}

// GetStoreCacheVersion returns the monotonic O(1) epoch version for a store's public catalog caches.
// Every store/product/category mutation calls BumpStoreCacheVersion so all derived cache keys and ETags
// become stale immediately without expensive Redis SCAN calls.
func GetStoreCacheVersion(ctx context.Context, storeID uint) uint64 {
	if storeID == 0 {
		return 1
	}
	client := activeRedisClient()
	if client == nil {
		return readLocalEpoch(&localStoreVerMap, storeID)
	}
	if ctx == nil {
		ctx = context.Background()
	}
	key := fmt.Sprintf("catavor:store:%d:ver", storeID)
	val, err := client.Get(ctx, key).Uint64()
	if err != nil || val == 0 {
		return readLocalEpoch(&localStoreVerMap, storeID)
	}
	return val
}

// BumpStoreCacheVersion atomically increments a store's cache epoch in O(1).
func BumpStoreCacheVersion(ctx context.Context, storeID uint) uint64 {
	if storeID == 0 {
		return 1
	}
	localNext := bumpLocalEpoch(&localStoreVerMap, storeID)
	client := activeRedisClient()
	if client == nil {
		return localNext
	}
	if ctx == nil {
		ctx = context.Background()
	}
	key := fmt.Sprintf("catavor:store:%d:ver", storeID)
	val, err := client.Incr(ctx, key).Result()
	if err != nil || val <= 0 {
		return localNext
	}
	if val < 2 {
		if val2, err2 := client.Incr(ctx, key).Result(); err2 == nil && val2 >= 2 {
			val = val2
		}
	}
	return uint64(val)
}

// GetStoreSlugCacheVersion returns the monotonic O(1) epoch version for a store slug's profile cache/ETag.
func GetStoreSlugCacheVersion(ctx context.Context, slug string) uint64 {
	clean := strings.ToLower(strings.TrimSpace(slug))
	if clean == "" {
		return 1
	}
	client := activeRedisClient()
	if client == nil {
		return readLocalEpoch(&localSlugVerMap, clean)
	}
	if ctx == nil {
		ctx = context.Background()
	}
	key := fmt.Sprintf("catavor:store_slug:%s:ver", clean)
	val, err := client.Get(ctx, key).Uint64()
	if err != nil || val == 0 {
		return readLocalEpoch(&localSlugVerMap, clean)
	}
	return val
}

// BumpStoreSlugCacheVersion atomically increments a store slug's profile epoch in O(1).
func BumpStoreSlugCacheVersion(ctx context.Context, slug string) uint64 {
	clean := strings.ToLower(strings.TrimSpace(slug))
	if clean == "" {
		return 1
	}
	localNext := bumpLocalEpoch(&localSlugVerMap, clean)
	client := activeRedisClient()
	if client == nil {
		return localNext
	}
	if ctx == nil {
		ctx = context.Background()
	}
	key := fmt.Sprintf("catavor:store_slug:%s:ver", clean)
	val, err := client.Incr(ctx, key).Result()
	if err != nil || val <= 0 {
		return localNext
	}
	if val < 2 {
		if val2, err2 := client.Incr(ctx, key).Result(); err2 == nil && val2 >= 2 {
			val = val2
		}
	}
	return uint64(val)
}

// InitRedis initializes the connection to the Redis server with graceful fallback.
func InitRedis() {
	redisOnce.Do(func() {
		addr := os.Getenv("REDIS_ADDR")
		if addr == "" {
			addr = "127.0.0.1:6379"
		}
		password := os.Getenv("REDIS_PASSWORD")
		prefix := strings.TrimSpace(os.Getenv("REDIS_KEY_PREFIX"))
		dbIndex := 0
		if dbStr := os.Getenv("REDIS_DB"); dbStr != "" {
			if parsed, err := strconv.Atoi(dbStr); err == nil {
				dbIndex = parsed
			}
		}

		redisMu.Lock()
		redisKeyPrefix = prefix
		redisMu.Unlock()

		client := redis.NewClient(&redis.Options{
			Addr:         addr,
			Password:     password,
			DB:           dbIndex,
			DialTimeout:  800 * time.Millisecond,
			ReadTimeout:  500 * time.Millisecond,
			WriteTimeout: 500 * time.Millisecond,
			PoolSize:     20,
		})

		ctx, cancel := context.WithTimeout(context.Background(), 1*time.Second)
		defer cancel()

		if err := client.Ping(ctx).Err(); err != nil {
			log.Warn().Err(err).Str("addr", addr).Msg("Redis connection not available; continuing in direct DB fallback mode")
			redisMu.Lock()
			isRedisUp = false
			redisMu.Unlock()

			// SECURITY (M3): fail closed di production. State keamanan (blacklist JWT,
			// lockout login, rate limit) hilang saat restart bila jatuh ke memori,
			// sehingga token logout bisa hidup lagi & brute-force tak terkunci.
			// Di local/dev, fallback memori tetap diizinkan agar pengembangan lancar.
			if isProductionEnv() {
				log.Fatal().
					Str("addr", addr).
					Msg("REDIS WAJIB di production: tanpa Redis, blacklist token & lockout login " +
						"tidak persisten (token logout bisa valid lagi setelah restart). " +
						"Set APP_ENV=local untuk mode pengembangan, atau sediakan Redis.")
			}
			log.Warn().Msg("APP_ENV bukan production: memakai fallback in-memory. JANGAN dipakai di production.")
			return
		}

		redisMu.Lock()
		RedisClient = client
		isRedisUp = true
		redisMu.Unlock()
		log.Info().Str("addr", addr).Int("db", dbIndex).Msg("Redis client connected successfully")
	})
}

// IsRedisAvailable reports whether Redis is connected and operational.
func IsRedisAvailable() bool {
	return activeRedisClient() != nil
}

// activeRedisClient returns the active Redis client snapshot under redisMu read lock,
// preventing TOCTOU races between IsRedisAvailable() and RedisClient access or CloseRedis().
func activeRedisClient() *redis.Client {
	redisMu.RLock()
	defer redisMu.RUnlock()
	if !isRedisUp {
		return nil
	}
	return RedisClient
}

// SetRedisClientForTesting sets the redis client and availability for integration testing across packages.
// Returns a cleanup function that restores the prior client and availability state.
func SetRedisClientForTesting(client *redis.Client, isUp bool) func() {
	redisMu.Lock()
	prevClient, prevUp := RedisClient, isRedisUp
	RedisClient, isRedisUp = client, isUp
	redisMu.Unlock()

	return func() {
		redisMu.Lock()
		RedisClient, isRedisUp = prevClient, prevUp
		redisMu.Unlock()
	}
}

// GetTicketCache fetches cached serialized ticket thread data.
func GetTicketCache(ctx context.Context, ticketID uint) (string, bool) {
	client := activeRedisClient()
	if client == nil || ticketID == 0 {
		return "", false
	}
	if ctx == nil {
		ctx = context.Background()
	}
	key := fmt.Sprintf("support:ticket:%d", ticketID)
	val, err := client.Get(ctx, key).Result()
	if err != nil {
		return "", false
	}
	return val, true
}

// SetTicketCache caches serialized ticket thread data with a default 1-hour TTL.
func SetTicketCache(ctx context.Context, ticketID uint, data string, ttl time.Duration) {
	client := activeRedisClient()
	if client == nil || ticketID == 0 {
		return
	}
	if ctx == nil {
		ctx = context.Background()
	}
	key := fmt.Sprintf("support:ticket:%d", ticketID)
	if ttl <= 0 {
		ttl = 1 * time.Hour
	}
	_ = client.Set(ctx, key, data, ttl).Err()
}

// InvalidateTicketCache immediately purges ticket thread cache on write events (Zero-Stale Architecture).
func InvalidateTicketCache(ctx context.Context, ticketID uint) {
	client := activeRedisClient()
	if client == nil || ticketID == 0 {
		return
	}
	if ctx == nil {
		ctx = context.Background()
	}
	key := fmt.Sprintf("support:ticket:%d", ticketID)
	_ = client.Del(ctx, key).Err()
}

// SetTicketPresence saves an admin's typing/presence state in Redis with an auto-expiring TTL.
func SetTicketPresence(ctx context.Context, ticketID uint, adminID uint, payload string, ttl time.Duration) {
	client := activeRedisClient()
	if client == nil || ticketID == 0 || adminID == 0 {
		return
	}
	if ctx == nil {
		ctx = context.Background()
	}
	key := fmt.Sprintf("support:presence:%d:%d", ticketID, adminID)
	if ttl <= 0 {
		ttl = 10 * time.Second
	}
	_ = client.Set(ctx, key, payload, ttl).Err()
}

// HashCachePart menghasilkan fragmen key Redis hex 24-karakter yang aman dan terukur panjangnya,
// mencegah key explosion maupun injeksi delimiter ":" atau wildcard "*" dari input query pengguna.
func HashCachePart(raw string) string {
	if raw == "" {
		return ""
	}
	sum := sha256.Sum256([]byte(raw))
	return hex.EncodeToString(sum[:12])
}

// ScanKeysByPattern mengumpulkan key Redis menggunakan SCAN non-blocking (COUNT 100), bukan KEYS O(N).
func ScanKeysByPattern(ctx context.Context, pattern string) ([]string, error) {
	client := activeRedisClient()
	if client == nil || pattern == "" {
		return nil, nil
	}
	if ctx == nil {
		ctx = context.Background()
	}
	var cursor uint64
	var collected []string
	for {
		keys, nextCursor, err := client.Scan(ctx, cursor, pattern, 100).Result()
		if err != nil {
			return collected, err
		}
		if len(keys) > 0 {
			collected = append(collected, keys...)
		}
		cursor = nextCursor
		if cursor == 0 {
			break
		}
	}
	return collected, nil
}

// DeleteKeysByPattern menghapus key Redis berdasar pola secara bertahap dengan SCAN non-blocking dan batch DEL.
func DeleteKeysByPattern(ctx context.Context, pattern string) {
	client := activeRedisClient()
	if client == nil || pattern == "" {
		return
	}
	if ctx == nil {
		ctx = context.Background()
	}
	var cursor uint64
	for {
		keys, nextCursor, err := client.Scan(ctx, cursor, pattern, 100).Result()
		if err != nil {
			break
		}
		if len(keys) > 0 {
			_ = client.Del(ctx, keys...).Err()
		}
		cursor = nextCursor
		if cursor == 0 {
			break
		}
	}
}

// GetTicketPresences retrieves all active presences for a ticket using non-blocking SCAN + MGET.
func GetTicketPresences(ctx context.Context, ticketID uint) map[uint]string {
	client := activeRedisClient()
	if client == nil || ticketID == 0 {
		return nil
	}
	if ctx == nil {
		ctx = context.Background()
	}
	pattern := fmt.Sprintf("support:presence:%d:*", ticketID)
	keys, err := ScanKeysByPattern(ctx, pattern)
	if err != nil || len(keys) == 0 {
		return nil
	}

	vals, err := client.MGet(ctx, keys...).Result()
	if err != nil {
		return nil
	}

	result := make(map[uint]string, len(keys))
	for i, k := range keys {
		parts := strings.Split(k, ":")
		if len(parts) != 4 {
			continue
		}
		adminID, err := strconv.ParseUint(parts[3], 10, 64)
		if err != nil {
			continue
		}
		if s, ok := vals[i].(string); ok && s != "" {
			result[uint(adminID)] = s
		}
	}
	if len(result) == 0 {
		return nil
	}
	return result
}

// GetBroadcastListCache fetches cached serialized broadcast list data.
func GetBroadcastListCache(ctx context.Context, cacheKey string) (string, bool) {
	client := activeRedisClient()
	if client == nil || cacheKey == "" {
		return "", false
	}
	if ctx == nil {
		ctx = context.Background()
	}
	val, err := client.Get(ctx, "broadcast:list:"+cacheKey).Result()
	if err != nil {
		return "", false
	}
	return val, true
}

// SetBroadcastListCache caches serialized broadcast list data with a default TTL.
func SetBroadcastListCache(ctx context.Context, cacheKey string, data string, ttl time.Duration) {
	client := activeRedisClient()
	if client == nil || cacheKey == "" {
		return
	}
	if ctx == nil {
		ctx = context.Background()
	}
	if ttl <= 0 {
		ttl = 60 * time.Second
	}
	_ = client.Set(ctx, "broadcast:list:"+cacheKey, data, ttl).Err()
}

// InvalidateBroadcastCache immediately purges all cached broadcast lists on write events using non-blocking SCAN.
func InvalidateBroadcastCache(ctx context.Context) {
	DeleteKeysByPattern(ctx, "broadcast:list:*")
}

// GetSafeDomainsCache fetches cached serialized safe domains data.
func GetSafeDomainsCache(ctx context.Context, key string) (string, bool) {
	client := activeRedisClient()
	if client == nil || key == "" {
		return "", false
	}
	if ctx == nil {
		ctx = context.Background()
	}
	val, err := client.Get(ctx, "safe_domains:"+key).Result()
	if err != nil {
		return "", false
	}
	return val, true
}

// SetSafeDomainsCache caches serialized safe domains data with TTL.
func SetSafeDomainsCache(ctx context.Context, key string, data string, ttl time.Duration) {
	client := activeRedisClient()
	if client == nil || key == "" {
		return
	}
	if ctx == nil {
		ctx = context.Background()
	}
	if ttl <= 0 {
		ttl = 15 * time.Minute
	}
	_ = client.Set(ctx, "safe_domains:"+key, data, ttl).Err()
}

// InvalidateSafeDomainsCache purges all cached safe domains entries using non-blocking SCAN.
func InvalidateSafeDomainsCache(ctx context.Context) {
	DeleteKeysByPattern(ctx, "safe_domains:*")
}

// GetSupportTemplatesCache fetches cached canned responses data.
func GetSupportTemplatesCache(ctx context.Context, key string) (string, bool) {
	client := activeRedisClient()
	if client == nil || key == "" {
		return "", false
	}
	if ctx == nil {
		ctx = context.Background()
	}
	val, err := client.Get(ctx, "support_templates:"+key).Result()
	if err != nil {
		return "", false
	}
	return val, true
}

// SetSupportTemplatesCache caches canned responses data with TTL.
func SetSupportTemplatesCache(ctx context.Context, key string, data string, ttl time.Duration) {
	client := activeRedisClient()
	if client == nil || key == "" {
		return
	}
	if ctx == nil {
		ctx = context.Background()
	}
	if ttl <= 0 {
		ttl = 15 * time.Minute
	}
	_ = client.Set(ctx, "support_templates:"+key, data, ttl).Err()
}

// InvalidateSupportTemplatesCache purges all cached canned responses entries using non-blocking SCAN.
func InvalidateSupportTemplatesCache(ctx context.Context) {
	DeleteKeysByPattern(ctx, "support_templates:*")
}

// GetStoreQuotaCache fetches cached serialized store quota info.
func GetStoreQuotaCache(ctx context.Context, storeID uint) (string, bool) {
	client := activeRedisClient()
	if client == nil || storeID == 0 {
		return "", false
	}
	if ctx == nil {
		ctx = context.Background()
	}
	key := fmt.Sprintf("store:quota:%d", storeID)
	val, err := client.Get(ctx, key).Result()
	if err != nil {
		return "", false
	}
	return val, true
}

// SetStoreQuotaCache stores serialized store quota info with a safety TTL (default 10 minutes).
func SetStoreQuotaCache(ctx context.Context, storeID uint, data string, ttl time.Duration) {
	client := activeRedisClient()
	if client == nil || storeID == 0 {
		return
	}
	if ctx == nil {
		ctx = context.Background()
	}
	key := fmt.Sprintf("store:quota:%d", storeID)
	if ttl <= 0 {
		ttl = 10 * time.Minute
	}
	_ = client.Set(ctx, key, data, ttl).Err()
}

// InvalidateStoreQuotaCache purges store quota cache when items, media, or plan change (Zero-Stale Quota Architecture).
func InvalidateStoreQuotaCache(ctx context.Context, storeID uint) {
	client := activeRedisClient()
	if client == nil || storeID == 0 {
		return
	}
	if ctx == nil {
		ctx = context.Background()
	}
	key := fmt.Sprintf("store:quota:%d", storeID)
	_ = client.Del(ctx, key).Err()
}

// InvalidateStoreProfileCache purges cached storefront profile metadata for a store slug in O(1).
func InvalidateStoreProfileCache(ctx context.Context, slug string) {
	clean := strings.ToLower(strings.TrimSpace(slug))
	if clean == "" {
		return
	}
	if ctx == nil {
		ctx = context.Background()
	}
	BumpStoreSlugCacheVersion(ctx, clean)
	client := activeRedisClient()
	if client != nil {
		_ = client.Del(ctx, fmt.Sprintf("catavor:store:%s:profile", clean)).Err()
	}
}

// GetCachedSlugMeta resolves cached (storeID, storeStatus) for a slug under the current slug version
// so public endpoints can hit ETag 304 / Redis product cache without querying PostgreSQL first.
func GetCachedSlugMeta(ctx context.Context, slug string, slugVer uint64) (uint, string, bool) {
	client := activeRedisClient()
	clean := strings.ToLower(strings.TrimSpace(slug))
	if client == nil || clean == "" || slugVer <= 0 {
		return 0, "", false
	}
	if ctx == nil {
		ctx = context.Background()
	}
	key := fmt.Sprintf("catavor:slugmeta:%s:v%d", clean, slugVer)
	val, err := client.Get(ctx, key).Result()
	if err != nil || val == "" {
		return 0, "", false
	}
	parts := strings.SplitN(val, "|", 2)
	if len(parts) != 2 {
		return 0, "", false
	}
	var storeID uint64
	if _, err := fmt.Sscanf(parts[0], "%d", &storeID); err != nil || storeID == 0 {
		return 0, "", false
	}
	return uint(storeID), parts[1], true
}

// SetCachedSlugMeta stores resolved (storeID, storeStatus) keyed by slug version (instant invalidation on status/slug change).
func SetCachedSlugMeta(ctx context.Context, slug string, slugVer uint64, storeID uint, status string) {
	client := activeRedisClient()
	clean := strings.ToLower(strings.TrimSpace(slug))
	if client == nil || clean == "" || slugVer <= 0 || storeID == 0 {
		return
	}
	if ctx == nil {
		ctx = context.Background()
	}
	key := fmt.Sprintf("catavor:slugmeta:%s:v%d", clean, slugVer)
	_ = client.Set(ctx, key, fmt.Sprintf("%d|%s", storeID, status), 15*time.Minute).Err()
}

// InvalidateStoreProductsCache invalidates all cached product lists, detail views, recommendations,
// and catalog metrics for a store in O(1) via atomic epoch bump (zero per-store SCAN).
func InvalidateStoreProductsCache(ctx context.Context, storeID uint) {
	if storeID == 0 {
		return
	}
	if ctx == nil {
		ctx = context.Background()
	}
	BumpStoreCacheVersion(ctx, storeID)
	DeleteKeysByPattern(ctx, "catavor:public:products:*")
}

// InvalidateStoreCategoriesCache purges cached category queries for a store.
func InvalidateStoreCategoriesCache(ctx context.Context, storeID uint) {
	if storeID == 0 {
		return
	}
	DeleteKeysByPattern(ctx, fmt.Sprintf("catavor:store:%d:categories:*", storeID))
}

// InvalidateReportMetricsCache purges cached moderation report summary counts.
func InvalidateReportMetricsCache(ctx context.Context) {
	client := activeRedisClient()
	if client == nil {
		return
	}
	if ctx == nil {
		ctx = context.Background()
	}
	_ = client.Del(ctx, "catavor:reports:metrics").Err()
}

// GetCustomDomainCache fetches cached serialized store metadata for a resolved custom domain host.
func GetCustomDomainCache(ctx context.Context, domain string) (string, bool) {
	client := activeRedisClient()
	normalized := strings.ToLower(strings.TrimSpace(domain))
	if client == nil || normalized == "" {
		return "", false
	}
	if ctx == nil {
		ctx = context.Background()
	}
	key := "catavor:domain:" + normalized
	val, err := client.Get(ctx, key).Result()
	if err != nil {
		return "", false
	}
	return val, true
}

// SetCustomDomainCache stores resolved custom domain metadata with a short safety TTL.
func SetCustomDomainCache(ctx context.Context, domain string, data string, ttl time.Duration) {
	client := activeRedisClient()
	normalized := strings.ToLower(strings.TrimSpace(domain))
	if client == nil || normalized == "" {
		return
	}
	if ctx == nil {
		ctx = context.Background()
	}
	if ttl <= 0 {
		ttl = 2 * time.Minute
	}
	key := "catavor:domain:" + normalized
	_ = client.Set(ctx, key, data, ttl).Err()
}

func getStringKey(ctx context.Context, key string) (string, bool) {
	client := activeRedisClient()
	if client == nil || key == "" {
		return "", false
	}
	if ctx == nil {
		ctx = context.Background()
	}
	val, err := client.Get(ctx, key).Result()
	if err != nil {
		return "", false
	}
	return val, true
}

func setStringKey(ctx context.Context, key, data string, ttl time.Duration) {
	client := activeRedisClient()
	if client == nil || key == "" {
		return
	}
	if ctx == nil {
		ctx = context.Background()
	}
	_ = client.Set(ctx, key, data, ttl).Err()
}

// GetPublicFAQsCache fetches cached serialized active public FAQs.
func GetPublicFAQsCache(ctx context.Context) (string, bool) {
	return getStringKey(ctx, "catavor:public:faqs")
}

// SetPublicFAQsCache stores serialized active public FAQs (default 10m TTL).
func SetPublicFAQsCache(ctx context.Context, data string, ttl time.Duration) {
	if ttl <= 0 {
		ttl = 10 * time.Minute
	}
	setStringKey(ctx, "catavor:public:faqs", data, ttl)
}

// InvalidatePublicFAQsCache deletes cached public FAQs on admin CRUD/reorder/reset.
func InvalidatePublicFAQsCache(ctx context.Context) {
	client := activeRedisClient()
	if client == nil {
		return
	}
	if ctx == nil {
		ctx = context.Background()
	}
	_ = client.Del(ctx, "catavor:public:faqs").Err()
}

// GetPublicSettingsCache fetches cached allowlisted public platform settings JSON.
func GetPublicSettingsCache(ctx context.Context) (string, bool) {
	return getStringKey(ctx, "catavor:public:settings")
}

// SetPublicSettingsCache stores allowlisted public platform settings JSON (default 5m TTL).
func SetPublicSettingsCache(ctx context.Context, data string, ttl time.Duration) {
	if ttl <= 0 {
		ttl = 5 * time.Minute
	}
	setStringKey(ctx, "catavor:public:settings", data, ttl)
}

// InvalidatePublicSettingsCache deletes cached public platform settings on admin updates/resets.
func InvalidatePublicSettingsCache(ctx context.Context) {
	client := activeRedisClient()
	if client == nil {
		return
	}
	if ctx == nil {
		ctx = context.Background()
	}
	_ = client.Del(ctx, "catavor:public:settings").Err()
}

// GetFeaturedStoresCache fetches cached serialized featured store cards for a normalized query key.
func GetFeaturedStoresCache(ctx context.Context, suffix string) (string, bool) {
	if suffix == "" {
		return "", false
	}
	return getStringKey(ctx, "catavor:public:stores:featured:"+suffix)
}

// SetFeaturedStoresCache stores serialized featured store cards (default 2m TTL).
func SetFeaturedStoresCache(ctx context.Context, suffix, data string, ttl time.Duration) {
	if suffix == "" {
		return
	}
	if ttl <= 0 {
		ttl = 2 * time.Minute
	}
	setStringKey(ctx, "catavor:public:stores:featured:"+suffix, data, ttl)
}

// InvalidateFeaturedStoresCache purges featured store directory caches using non-blocking SCAN.
func InvalidateFeaturedStoresCache(ctx context.Context) {
	DeleteKeysByPattern(ctx, "catavor:public:stores:featured:*")
}

// GetCustomDomainTLSAskCache fetches cached TLS Ask authorization ("1" / "0") for a normalized domain host.
func GetCustomDomainTLSAskCache(ctx context.Context, domain string) (allowed bool, hit bool) {
	normalized := strings.ToLower(strings.TrimSpace(domain))
	if normalized == "" {
		return false, false
	}
	val, ok := getStringKey(ctx, "catavor:tls_ask:"+normalized)
	if !ok {
		return false, false
	}
	if val == "1" {
		return true, true
	}
	if val == "0" {
		return false, true
	}
	return false, false
}

// SetCustomDomainTLSAskCache caches TLS Ask authorization for a normalized domain host.
func SetCustomDomainTLSAskCache(ctx context.Context, domain string, allowed bool, ttl time.Duration) {
	normalized := strings.ToLower(strings.TrimSpace(domain))
	if normalized == "" {
		return
	}
	val := "0"
	if allowed {
		val = "1"
		if ttl <= 0 {
			ttl = 2 * time.Minute
		}
	} else if ttl <= 0 {
		ttl = 15 * time.Second
	}
	setStringKey(ctx, "catavor:tls_ask:"+normalized, val, ttl)
}

// InvalidateCustomDomainCache deletes cached resolution metadata and TLS Ask decision for a custom domain host.
func InvalidateCustomDomainCache(ctx context.Context, domain string) {
	client := activeRedisClient()
	normalized := strings.ToLower(strings.TrimSpace(domain))
	if client == nil || normalized == "" {
		return
	}
	if ctx == nil {
		ctx = context.Background()
	}
	_ = client.Del(ctx, "catavor:domain:"+normalized, "catavor:tls_ask:"+normalized).Err()
}

const maxMemoryLoginFailures = 10000

var (
	memoryTokenBlacklist   sync.Map
	memoryLoginFailures    sync.Map
	memoryLoginFailureMu   sync.Mutex
	memoryLoginFailureSeq  atomic.Uint64
	blacklistStoreSequence atomic.Uint64
)

func storeMemoryLoginFailure(email string, record loginFailureRecord, now time.Time) {
	memoryLoginFailures.Store(email, record)
	if memoryLoginFailureSeq.Add(1)%128 != 0 {
		return
	}
	memoryLoginFailureMu.Lock()
	defer memoryLoginFailureMu.Unlock()

	active := 0
	memoryLoginFailures.Range(func(k, v interface{}) bool {
		rec, ok := v.(loginFailureRecord)
		if !ok || !now.Before(rec.ExpiresAt) {
			memoryLoginFailures.Delete(k)
			return true
		}
		active++
		return true
	})
	if active <= maxMemoryLoginFailures {
		return
	}
	// Eviksi entri dengan ExpiresAt paling awal bila melebihi batas keras.
	excess := active - maxMemoryLoginFailures
	for excess > 0 {
		var oldestKey interface{}
		var oldestExp time.Time
		found := false
		memoryLoginFailures.Range(func(k, v interface{}) bool {
			rec, ok := v.(loginFailureRecord)
			if !ok {
				memoryLoginFailures.Delete(k)
				return true
			}
			if !found || rec.ExpiresAt.Before(oldestExp) {
				oldestKey = k
				oldestExp = rec.ExpiresAt
				found = true
			}
			return true
		})
		if !found {
			break
		}
		memoryLoginFailures.Delete(oldestKey)
		excess--
	}
}

func storeMemoryBlacklistEntry(jti string, entry tokenBlacklistEntry, now time.Time) {
	memoryTokenBlacklist.Store(jti, entry)
	// Sweep entri kedaluwarsa secara berkala agar map fallback memori tidak membengkak di memori.
	if blacklistStoreSequence.Add(1)%128 == 0 {
		memoryTokenBlacklist.Range(func(k, v interface{}) bool {
			switch rec := v.(type) {
			case tokenBlacklistEntry:
				if !now.Before(rec.expiresAt) {
					memoryTokenBlacklist.Delete(k)
				}
			case time.Time:
				if !now.Before(rec) {
					memoryTokenBlacklist.Delete(k)
				}
			}
			return true
		})
	}
}

// isProductionEnv melaporkan apakah aplikasi berjalan di environment production.
//
// Di production, state keamanan WAJIB persisten (Redis): blacklist JWT dan lockout
// login tidak boleh hilang saat restart. Di local/dev, fallback in-memory diizinkan.
func isProductionEnv() bool {
	env := strings.ToLower(strings.TrimSpace(os.Getenv("APP_ENV")))
	return env == "production" || env == "prod" || env == "staging"
}

// securityStateUnavailable menandakan state keamanan tidak tersedia (Redis down di
// production). Pemanggil harus memperlakukan ini sebagai GAGAL (fail closed),
// bukan sebagai "tidak ada di blacklist" atau "tidak terkunci".
func securityStateUnavailable() bool {
	return isProductionEnv() && !IsRedisAvailable()
}

type loginFailureRecord struct {
	Count     int
	ExpiresAt time.Time
}

type tokenBlacklistEntry struct {
	effectiveAt time.Time // Sebelum effectiveAt, token masih diterima (grace period)
	expiresAt   time.Time // Batas hidup entri di memori
}

// BlacklistToken adds a JWT ID (jti) to the revocation blacklist immediately with a specified TTL.
func BlacklistToken(jti string, ttl time.Duration) {
	if jti == "" || ttl <= 0 {
		return
	}
	now := time.Now()

	if client := activeRedisClient(); client != nil {
		ctx, cancel := context.WithTimeout(context.Background(), 1*time.Second)
		err := client.Set(ctx, "jwt:blacklist:"+jti, "1", ttl).Err()
		cancel()
		if err == nil {
			return
		}
		log.Warn().Err(err).Str("jti", jti).Msg("BlacklistToken: tulis ke Redis gagal, jatuh ke fallback memori")
	}

	storeMemoryBlacklistEntry(jti, tokenBlacklistEntry{
		effectiveAt: now,
		expiresAt:   now.Add(ttl),
	}, now)
}

// BlacklistTokenWithGracePeriod memasukkan jti ke daftar hitam dengan masa tenggang gracePeriod (POLISH-R3-04).
// Selama gracePeriod (mis. 30 detik), IsTokenBlacklisted tetap false agar request in-flight tidak terputus.
// Setelah gracePeriod lewat, token ditolak hingga ttl habis tanpa membocorkan goroutine sleep.
func BlacklistTokenWithGracePeriod(jti string, gracePeriod time.Duration, ttl time.Duration) {
	if jti == "" || ttl <= 0 {
		return
	}
	if gracePeriod <= 0 {
		BlacklistToken(jti, ttl)
		return
	}
	now := time.Now()
	effectiveAt := now.Add(gracePeriod)
	expiresAt := effectiveAt.Add(ttl)

	if client := activeRedisClient(); client != nil {
		ctx, cancel := context.WithTimeout(context.Background(), 1*time.Second)
		val := fmt.Sprintf("after_ms:%d", effectiveAt.UnixMilli())
		err := client.Set(ctx, "jwt:blacklist:"+jti, val, gracePeriod+ttl).Err()
		cancel()
		if err == nil {
			return
		}
		log.Warn().Err(err).Str("jti", jti).Msg("BlacklistTokenWithGracePeriod: tulis ke Redis gagal, jatuh ke fallback memori")
	}

	storeMemoryBlacklistEntry(jti, tokenBlacklistEntry{
		effectiveAt: effectiveAt,
		expiresAt:   expiresAt,
	}, now)
}

// IsTokenBlacklisted checks whether a JWT ID (jti) has been revoked.
func IsTokenBlacklisted(jti string) bool {
	if jti == "" {
		return false
	}
	now := time.Now()

	// 1. Check in-memory fallback store (entries written when Redis was down or failing)
	if val, ok := memoryTokenBlacklist.Load(jti); ok {
		if entry, ok := val.(tokenBlacklistEntry); ok {
			if now.Before(entry.expiresAt) {
				if now.Before(entry.effectiveAt) {
					return false // Masih dalam masa toleransi grace period
				}
				return true // Grace period sudah lewat -> diblacklist
			}
			memoryTokenBlacklist.Delete(jti)
		} else if expireTime, ok := val.(time.Time); ok {
			if now.Before(expireTime) {
				return true
			}
			memoryTokenBlacklist.Delete(jti)
		}
	}

	// 2. Check Redis if available
	if client := activeRedisClient(); client != nil {
		ctx, cancel := context.WithTimeout(context.Background(), 1*time.Second)
		val, err := client.Get(ctx, "jwt:blacklist:"+jti).Result()
		cancel()
		if err == nil && val != "" {
			if val == "1" {
				return true
			}
			if strings.HasPrefix(val, "after_ms:") {
				if effectiveMs, parseErr := strconv.ParseInt(strings.TrimPrefix(val, "after_ms:"), 10, 64); parseErr == nil {
					return now.UnixMilli() >= effectiveMs
				}
				return true
			}
			if strings.HasPrefix(val, "after:") {
				if effectiveUnix, parseErr := strconv.ParseInt(strings.TrimPrefix(val, "after:"), 10, 64); parseErr == nil {
					if now.Unix() < effectiveUnix {
						return false // Masih dalam masa toleransi grace period
					}
					return true // Grace period habis -> diblacklist
				}
				return true
			}
			return true
		}
		if err != nil && !errors.Is(err, redis.Nil) && isProductionEnv() {
			// SECURITY (AUDIT-CRIT-03 / M3): gangguan runtime Redis (timeout/disconnect/OOM)
			// pasca-boot WAJIB fail closed di production agar token yang sudah dicabut tidak lolos.
			log.Error().Err(err).Str("jti", jti).Msg("M3: gangguan runtime Redis saat cek blacklist token di production — menolak token (fail closed)")
			return true
		}
	} else if isProductionEnv() {
		// SECURITY (M3): fail closed. Di production tanpa Redis kita TIDAK bisa
		// memastikan token sudah di-revoke atau belum. Perlakukan sebagai revoked
		// agar token yang sudah logout tidak diam-diam diterima kembali.
		log.Error().Str("jti", jti).Msg("M3: Redis tidak tersedia di production — menolak token (fail closed)")
		return true
	}

	return false
}

// RecordLoginFailure increments failed login attempts for an email and returns (attempts, isLocked).
// Max 5 attempts within a 15-minute window triggers temporary lockout.
func RecordLoginFailure(email string) (int, bool) {
	cleaned := strings.ToLower(strings.TrimSpace(email))
	if cleaned == "" {
		return 0, false
	}

	lockWindow := 15 * time.Minute
	maxAttempts := 5

	if client := activeRedisClient(); client != nil {
		ctx, cancel := context.WithTimeout(context.Background(), 1*time.Second)
		defer cancel()
		key := "auth:fail:" + cleaned
		count, err := client.Incr(ctx, key).Result()
		if err == nil {
			if count == 1 {
				_ = client.Expire(ctx, key, lockWindow).Err()
			}
			return int(count), count >= int64(maxAttempts)
		}
	}

	now := time.Now()
	val, ok := memoryLoginFailures.Load(cleaned)
	record := loginFailureRecord{Count: 0, ExpiresAt: now.Add(lockWindow)}
	if ok {
		if prev, ok := val.(loginFailureRecord); ok && now.Before(prev.ExpiresAt) {
			record = prev
		}
	}
	record.Count++
	record.ExpiresAt = now.Add(lockWindow)
	storeMemoryLoginFailure(cleaned, record, now)
	return record.Count, record.Count >= maxAttempts
}

// IsAccountLoginLocked checks if an email is temporarily locked due to excessive failed attempts.
func IsAccountLoginLocked(email string) (bool, time.Duration) {
	cleaned := strings.ToLower(strings.TrimSpace(email))
	if cleaned == "" {
		return false, 0
	}

	if client := activeRedisClient(); client != nil {
		ctx, cancel := context.WithTimeout(context.Background(), 1*time.Second)
		defer cancel()
		key := "auth:fail:" + cleaned
		val, err := client.Get(ctx, key).Int()
		if err == nil {
			if val >= 5 {
				ttl, ttlErr := client.TTL(ctx, key).Result()
				if ttlErr != nil && isProductionEnv() {
					log.Error().Err(ttlErr).Str("email", logutil.MaskEmail(cleaned)).Msg("M3: gagal membaca TTL lockout Redis di production — menolak login (fail closed)")
					return true, 30 * time.Second
				}
				if ttl > 0 {
					return true, ttl
				}
			}
			return false, 0
		}
		if !errors.Is(err, redis.Nil) && isProductionEnv() {
			// SECURITY (AUDIT-CRIT-03 / M3): gangguan runtime Redis pasca-boot WAJIB fail closed
			// agar brute-force login tidak pernah lolos saat Redis putus sementara.
			log.Error().Err(err).Str("email", logutil.MaskEmail(cleaned)).Msg("M3: gangguan runtime Redis saat cek lockout login di production — menolak login (fail closed)")
			return true, 30 * time.Second
		}
	} else if isProductionEnv() {
		// SECURITY (M3): fail closed. Tanpa Redis di production kita tidak dapat
		// memastikan status lockout, sehingga brute-force bisa lolos. Tolak login
		// sementara (retry 30 detik) alih-alih membiarkan percobaan tak terbatas.
		log.Error().Str("email", logutil.MaskEmail(cleaned)).Msg("M3: Redis tidak tersedia di production — menolak login (fail closed)")
		return true, 30 * time.Second
	}

	if val, ok := memoryLoginFailures.Load(cleaned); ok {
		if record, ok := val.(loginFailureRecord); ok && time.Now().Before(record.ExpiresAt) {
			if record.Count >= 5 {
				return true, time.Until(record.ExpiresAt)
			}
		} else {
			memoryLoginFailures.Delete(cleaned)
		}
	}

	return false, 0
}

// ResetLoginFailures clears the failure counter upon successful login.
func ResetLoginFailures(email string) {
	cleaned := strings.ToLower(strings.TrimSpace(email))
	if cleaned == "" {
		return
	}
	memoryLoginFailures.Delete(cleaned)
	if client := activeRedisClient(); client != nil {
		ctx, cancel := context.WithTimeout(context.Background(), 1*time.Second)
		defer cancel()
		_ = client.Del(ctx, "auth:fail:"+cleaned).Err()
	}
}

// SetExpiringKey menyimpan nilai string dengan TTL di Redis.
func SetExpiringKey(ctx context.Context, key, val string, ttl time.Duration) error {
	client := activeRedisClient()
	if client == nil || key == "" {
		return fmt.Errorf("redis unavailable")
	}
	if ctx == nil {
		ctx = context.Background()
	}
	if ttl <= 0 {
		ttl = 30 * time.Second
	}
	return client.Set(ctx, key, val, ttl).Err()
}

var getAndDeleteLua = redis.NewScript(`
local v = redis.call("GET", KEYS[1])
if v then
  redis.call("DEL", KEYS[1])
end
return v
`)

// GetAndDeleteKey membaca sekaligus menghapus key secara atomik (kompatibel Redis 5.x/6.x/7.x) agar single-use lintas node.
func GetAndDeleteKey(ctx context.Context, key string) (string, bool, error) {
	client := activeRedisClient()
	if client == nil || key == "" {
		return "", false, nil
	}
	if ctx == nil {
		ctx = context.Background()
	}
	res, err := getAndDeleteLua.Run(ctx, client, []string{key}).Result()
	if err != nil {
		if err == redis.Nil {
			return "", false, nil
		}
		return "", false, err
	}
	val, ok := res.(string)
	if !ok || val == "" {
		return "", false, nil
	}
	return val, true, nil
}

// HasExpiringKey memeriksa keberadaan key sementara di Redis tanpa mengonsumsinya.
func HasExpiringKey(ctx context.Context, key string) bool {
	client := activeRedisClient()
	if client == nil || key == "" {
		return false
	}
	if ctx == nil {
		ctx = context.Background()
	}
	n, err := client.Exists(ctx, key).Result()
	return err == nil && n > 0
}

// PublishEvent mempublikasikan payload JSON ke channel Redis Pub/Sub untuk fan-out SSE multi-instance.
func PublishEvent(ctx context.Context, channel, payload string) error {
	client := activeRedisClient()
	scopedChannel := resolveRedisChannel(channel)
	if client == nil || scopedChannel == "" || payload == "" {
		return nil
	}
	if ctx == nil {
		ctx = context.Background()
	}
	return client.Publish(ctx, scopedChannel, payload).Err()
}

// SubscribeEvents membuka listener channel Redis Pub/Sub dan mengembalikan channel pesan + fungsi tutup.
func SubscribeEvents(ctx context.Context, channel string) (<-chan string, func(), error) {
	client := activeRedisClient()
	scopedChannel := resolveRedisChannel(channel)
	if client == nil || scopedChannel == "" {
		return nil, func() {}, fmt.Errorf("redis unavailable")
	}
	if ctx == nil {
		ctx = context.Background()
	}
	pubsub := client.Subscribe(ctx, scopedChannel)
	if _, err := pubsub.Receive(ctx); err != nil {
		_ = pubsub.Close()
		return nil, func() {}, err
	}
	out := make(chan string, 128)
	rawCh := pubsub.Channel()
	go func() {
		defer close(out)
		defer func() {
			if r := recover(); r != nil {
				log.Error().Interface("recover", r).Str("channel", channel).Msg("Recovered from Redis SubscribeEvents pump panic")
			}
		}()
		for {
			select {
			case <-ctx.Done():
				return
			case msg, ok := <-rawCh:
				if !ok || msg == nil {
					return
				}
				select {
				case out <- msg.Payload:
				default:
				}
			}
		}
	}()
	return out, func() { _ = pubsub.Close() }, nil
}

const productViewDeltaHashKey = "catavor:product:views_delta"

var drainHashLua = redis.NewScript(`
local data = redis.call("HGETALL", KEYS[1])
if #data > 0 then
  redis.call("DEL", KEYS[1])
end
return data
`)

// BufferProductViewIncrement buffers a +1 product view/popularity increment in Redis Hash.
// Returns false when Redis is unavailable or returns an error so the caller can fall back to synchronous DB writes.
func BufferProductViewIncrement(ctx context.Context, productID uint) bool {
	client := activeRedisClient()
	if client == nil || productID == 0 {
		return false
	}
	if ctx == nil {
		ctx = context.Background()
	}
	err := client.HIncrBy(ctx, productViewDeltaHashKey, strconv.FormatUint(uint64(productID), 10), 1).Err()
	return err == nil
}

// DrainProductViewDeltas atomically extracts and clears all pending buffered product view counts from Redis.
func DrainProductViewDeltas(ctx context.Context) (map[uint]int64, error) {
	client := activeRedisClient()
	if client == nil {
		return nil, nil
	}
	if ctx == nil {
		ctx = context.Background()
	}
	raw, err := drainHashLua.Run(ctx, client, []string{productViewDeltaHashKey}).Result()
	if err != nil {
		if err == redis.Nil {
			return nil, nil
		}
		return nil, err
	}
	arr, ok := raw.([]interface{})
	if !ok || len(arr) == 0 {
		return nil, nil
	}
	deltas := make(map[uint]int64, len(arr)/2)
	for i := 0; i+1 < len(arr); i += 2 {
		idStr := fmt.Sprint(arr[i])
		cntStr := fmt.Sprint(arr[i+1])
		pid, idErr := strconv.ParseUint(idStr, 10, 64)
		cnt, cntErr := strconv.ParseInt(cntStr, 10, 64)
		if idErr == nil && cntErr == nil && pid > 0 && cnt > 0 {
			deltas[uint(pid)] += cnt
		}
	}
	return deltas, nil
}

// RestoreProductViewDeltas pushes unpersisted view deltas back into Redis Hash when a DB flush partially fails.
func RestoreProductViewDeltas(ctx context.Context, deltas map[uint]int64) {
	client := activeRedisClient()
	if client == nil || len(deltas) == 0 {
		return
	}
	if ctx == nil {
		ctx = context.Background()
	}
	pipe := client.Pipeline()
	for pid, cnt := range deltas {
		if pid > 0 && cnt > 0 {
			pipe.HIncrBy(ctx, productViewDeltaHashKey, strconv.FormatUint(uint64(pid), 10), cnt)
		}
	}
	_, _ = pipe.Exec(ctx)
}

// GetPublicProductsListCache fetches cached public directory listing (/api/products) by hashed query suffix.
func GetPublicProductsListCache(ctx context.Context, keySuffix string) (string, bool) {
	if keySuffix == "" {
		return "", false
	}
	return getStringKey(ctx, "catavor:public:products:"+keySuffix)
}

// SetPublicProductsListCache stores public directory listing JSON in Redis (default 30s TTL).
func SetPublicProductsListCache(ctx context.Context, keySuffix, data string, ttl time.Duration) {
	if keySuffix == "" {
		return
	}
	if ttl <= 0 {
		ttl = 30 * time.Second
	}
	setStringKey(ctx, "catavor:public:products:"+keySuffix, data, ttl)
}

// GetOrInitDailyTelemetrySalt resolves a shared 32-byte daily HMAC salt via Redis SETNX
// so all backend instances and restarts on the same UTC date hash visitors consistently.
func GetOrInitDailyTelemetrySalt(ctx context.Context, date string, ttl time.Duration) ([]byte, bool) {
	client := activeRedisClient()
	if client == nil || date == "" {
		return nil, false
	}
	if ctx == nil {
		ctx = context.Background()
	}
	if ttl <= 0 {
		ttl = 48 * time.Hour
	}

	raw := make([]byte, 32)
	if _, err := rand.Read(raw); err != nil {
		return nil, false
	}
	candidateHex := hex.EncodeToString(raw)
	key := "catavor:telemetry:salt:" + date

	acquired, err := client.SetNX(ctx, key, candidateHex, ttl).Result()
	if err != nil {
		return nil, false
	}
	if acquired {
		return raw, true
	}

	existingHex, err := client.Get(ctx, key).Result()
	if err != nil {
		return nil, false
	}
	decoded, err := hex.DecodeString(strings.TrimSpace(existingHex))
	if err != nil || len(decoded) != 32 {
		return nil, false
	}
	return decoded, true
}

// TryAcquireDistributedLock acquires a named Redis mutex key with an ownership token and safety TTL.
func TryAcquireDistributedLock(ctx context.Context, key, token string, ttl time.Duration) (bool, error) {
	client := activeRedisClient()
	if client == nil || key == "" || token == "" {
		return false, fmt.Errorf("redis unavailable")
	}
	if ctx == nil {
		ctx = context.Background()
	}
	if ttl <= 0 {
		ttl = 15 * time.Minute
	}
	return client.SetNX(ctx, key, token, ttl).Result()
}

var releaseLockLua = redis.NewScript(`
if redis.call("GET", KEYS[1]) == ARGV[1] then
  return redis.call("DEL", KEYS[1])
end
return 0
`)

// ReleaseDistributedLock safely deletes a Redis lock only if the caller still owns the matching token.
func ReleaseDistributedLock(ctx context.Context, key, token string) {
	client := activeRedisClient()
	if client == nil || key == "" || token == "" {
		return
	}
	if ctx == nil {
		ctx = context.Background()
	}
	_, _ = releaseLockLua.Run(ctx, client, []string{key}, token).Result()
}

// AcquireCooldownKey atomically claims a single-shot Redis deduplication window via SETNX + TTL.
// Returns (acquired, usedRedis=true) when Redis handled the check, or (false, false) when Redis is unavailable.
func AcquireCooldownKey(ctx context.Context, key string, ttl time.Duration) (acquired bool, usedRedis bool) {
	client := activeRedisClient()
	if client == nil || key == "" || ttl <= 0 {
		return false, false
	}
	if ctx == nil {
		ctx = context.Background()
	}
	ok, err := client.SetNX(ctx, key, "1", ttl).Result()
	if err != nil {
		return false, false
	}
	return ok, true
}

// CloseRedis menutup klien Redis dengan bersih saat server menerima sinyal berhenti.
func CloseRedis() {
	redisMu.Lock()
	client := RedisClient
	RedisClient = nil
	isRedisUp = false
	redisMu.Unlock()

	if client != nil {
		if err := client.Close(); err != nil {
			log.Warn().Err(err).Msg("Failed to close Redis client cleanly")
		}
	}
}
