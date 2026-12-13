package database

import (
	"bytes"
	"context"
	"fmt"
	"strings"
	"testing"
	"time"

	"github.com/alicebob/miniredis/v2"
	"github.com/redis/go-redis/v9"
)

func TestRedis_StoreProfileAndCustomDomainCaches(t *testing.T) {
	ctx := context.Background()

	// Redis unavailable: fail-safe no-op / miss
	useNoRedis(t)
	InvalidateStoreProfileCache(ctx, "toko-demo")
	SetCustomDomainCache(ctx, "shop.example.com", `{"id":1}`, 0)
	if v, ok := GetCustomDomainCache(ctx, "shop.example.com"); ok || v != "" {
		t.Fatalf("expected miss when redis unavailable, got (%q, %v)", v, ok)
	}
	InvalidateCustomDomainCache(ctx, "shop.example.com")

	// Live MiniRedis checks
	mr := useMiniRedis(t)
	_ = mr.Set("catavor:store:toko-demo:profile", `{"slug":"toko-demo"}`)
	InvalidateStoreProfileCache(ctx, "  TOKO-DEMO  ")
	if mr.Exists("catavor:store:toko-demo:profile") {
		t.Fatal("expected normalized store profile key to be deleted")
	}

	SetCustomDomainCache(ctx, "  Shop.Fauna.ID ", `{"slug":"fauna"}`, 0)
	if ttl := mr.TTL("catavor:domain:shop.fauna.id"); ttl != 2*time.Minute {
		t.Fatalf("default domain cache TTL = %v, want 2m", ttl)
	}
	got, ok := GetCustomDomainCache(ctx, "SHOP.FAUNA.ID")
	if !ok || got != `{"slug":"fauna"}` {
		t.Fatalf("GetCustomDomainCache = (%q, %v), want cached JSON", got, ok)
	}
	InvalidateCustomDomainCache(ctx, "shop.fauna.id")
	if _, ok := GetCustomDomainCache(ctx, "shop.fauna.id"); ok {
		t.Fatal("expected domain cache miss after invalidation")
	}
}

func TestRedis_ExpiringKeyAndAtomicGetAndDelete(t *testing.T) {
	ctx := context.Background()

	useNoRedis(t)
	if err := SetExpiringKey(ctx, "k:1", "v", time.Second); err == nil {
		t.Fatal("expected error when setting key without redis")
	}
	if v, ok, err := GetAndDeleteKey(ctx, "k:1"); err != nil || ok || v != "" {
		t.Fatalf("GetAndDeleteKey without redis = (%q,%v,%v), want empty/false/nil", v, ok, err)
	}

	mr := useMiniRedis(t)
	if err := SetExpiringKey(ctx, "once:ticket:1", "payload-1", 0); err != nil {
		t.Fatalf("SetExpiringKey err=%v", err)
	}
	if ttl := mr.TTL("once:ticket:1"); ttl != 30*time.Second {
		t.Fatalf("default expiring key TTL = %v, want 30s", ttl)
	}

	val, ok, err := GetAndDeleteKey(ctx, "once:ticket:1")
	if err != nil || !ok || val != "payload-1" {
		t.Fatalf("first GetAndDeleteKey = (%q,%v,%v), want (payload-1,true,nil)", val, ok, err)
	}
	val2, ok2, err2 := GetAndDeleteKey(ctx, "once:ticket:1")
	if err2 != nil || ok2 || val2 != "" {
		t.Fatalf("second GetAndDeleteKey = (%q,%v,%v), want empty/false/nil (single-use)", val2, ok2, err2)
	}
}

func TestRedis_PubSubAndCloseAndTestingSetter(t *testing.T) {
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()

	useNoRedis(t)
	if err := PublishEvent(ctx, "chan:w13", "hello"); err != nil {
		t.Fatalf("PublishEvent when down returned err=%v, want nil", err)
	}
	if _, _, err := SubscribeEvents(ctx, "chan:w13"); err == nil {
		t.Fatal("expected error from SubscribeEvents when redis down")
	}

	mr := miniredis.RunT(t)
	c := redis.NewClient(&redis.Options{Addr: mr.Addr()})
	redisMu.Lock()
	prevClient, prevUp := RedisClient, isRedisUp
	redisMu.Unlock()
	t.Cleanup(func() {
		SetRedisClientForTesting(prevClient, prevUp)
		_ = c.Close()
	})

	SetRedisClientForTesting(c, true)
	ch, closeSub, err := SubscribeEvents(ctx, "catavor:w13:events")
	if err != nil {
		t.Fatalf("SubscribeEvents err=%v", err)
	}
	defer closeSub()

	if err := PublishEvent(ctx, "catavor:w13:events", `{"type":"ping"}`); err != nil {
		t.Fatalf("PublishEvent err=%v", err)
	}
	select {
	case msg := <-ch:
		if msg != `{"type":"ping"}` {
			t.Fatalf("unexpected pubsub message %q", msg)
		}
	case <-time.After(2 * time.Second):
		t.Fatal("timed out waiting for Redis Pub/Sub payload")
	}

	// Verify REDIS_KEY_PREFIX isolates PubSub channels cleanly across environments
	t.Setenv("REDIS_KEY_PREFIX", "staging:")
	if got := resolveRedisChannel("catavor:w13:events"); got != "staging:catavor:w13:events" {
		t.Fatalf("resolveRedisChannel = %q, want staging:catavor:w13:events", got)
	}
	chStg, closeStg, err := SubscribeEvents(ctx, "catavor:w13:events")
	if err != nil {
		t.Fatalf("SubscribeEvents(staging) err=%v", err)
	}
	defer closeStg()
	if err := PublishEvent(ctx, "catavor:w13:events", `{"env":"staging"}`); err != nil {
		t.Fatalf("PublishEvent(staging) err=%v", err)
	}
	select {
	case msg := <-chStg:
		if msg != `{"env":"staging"}` {
			t.Fatalf("unexpected staging pubsub payload %q", msg)
		}
	case <-time.After(2 * time.Second):
		t.Fatal("timed out waiting for staging-prefixed Redis Pub/Sub payload")
	}
	select {
	case leaked := <-ch:
		t.Fatalf("cross-env pubsub leak detected: unprefixed subscriber received %q", leaked)
	case <-time.After(80 * time.Millisecond):
	}

	CloseRedis()
	if IsRedisAvailable() {
		t.Fatal("expected IsRedisAvailable false after CloseRedis")
	}
}

func TestRateLimiterAndMemoryStorageLifecycle(t *testing.T) {
	if st := GetRateLimiterStorage(); st == nil {
		t.Fatal("GetRateLimiterStorage returned nil")
	}
	mem := newMemoryFiberStorage()
	if err := mem.Close(); err != nil {
		t.Fatalf("memoryFiberStorage.Close err=%v", err)
	}
	logRedisStorageDegraded(context.DeadlineExceeded, "Get")
}

func TestRedis_HashCachePartScanDeleteAndCleanBlacklist(t *testing.T) {
	if HashCachePart("") != "" {
		t.Fatalf("HashCachePart empty = %q, want empty", HashCachePart(""))
	}
	h := HashCachePart("q:anjing*&sort=harga")
	if len(h) != 24 || strings.ContainsAny(h, ":*") {
		t.Fatalf("HashCachePart unexpected format: %q", h)
	}
	if h == HashCachePart("q:kucing*&sort=harga") {
		t.Fatal("HashCachePart collision on distinct inputs")
	}

	mr := useMiniRedis(t)
	ctx := context.Background()

	// Seed >100 matching keys to exercise multi-batch SCAN + batch DEL via DeleteKeysByPattern
	for i := 0; i < 135; i++ {
		_ = mr.Set(fmt.Sprintf("catavor:store:99:products:k%d", i), "1")
	}
	_ = mr.Set("catavor:store:100:products:keep", "1")

	DeleteKeysByPattern(ctx, "catavor:store:99:products:*")
	for i := 0; i < 135; i++ {
		if mr.Exists(fmt.Sprintf("catavor:store:99:products:k%d", i)) {
			t.Fatalf("key k%d survived DeleteKeysByPattern", i)
		}
	}
	if !mr.Exists("catavor:store:100:products:keep") {
		t.Fatal("unrelated store cache key deleted")
	}

	// Verify O(1) Store Epoch Bump in InvalidateStoreProductsCache (isolates store 99 from store 100)
	v99Before := GetStoreCacheVersion(ctx, 99)
	v100Before := GetStoreCacheVersion(ctx, 100)
	InvalidateStoreProductsCache(ctx, 99)
	v99After := GetStoreCacheVersion(ctx, 99)
	v100After := GetStoreCacheVersion(ctx, 100)
	if v99After <= v99Before {
		t.Fatalf("expected store 99 cache epoch to advance, before=%d after=%d", v99Before, v99After)
	}
	if v100After != v100Before {
		t.Fatalf("expected store 100 cache epoch to remain isolated, before=%d after=%d", v100Before, v100After)
	}

	// BlacklistToken with healthy Redis should not duplicate entries into RAM fallback map
	jti := "jti-redis-no-mem-leak"
	memoryTokenBlacklist.Delete(jti)
	BlacklistToken(jti, 5*time.Minute)
	if _, leaked := memoryTokenBlacklist.Load(jti); leaked {
		t.Fatal("BlacklistToken wrote to memoryTokenBlacklist even though Redis succeeded")
	}
	if !IsTokenBlacklisted(jti) {
		t.Fatal("IsTokenBlacklisted returned false for Redis-backed revoked token")
	}
}

func TestRedis_P3CachesAndProductViewDeltaBuffer(t *testing.T) {
	mr := useMiniRedis(t)
	ctx := context.Background()

	// FAQs & Settings caches
	SetPublicFAQsCache(ctx, `{"success":true,"data":[]}`, 0)
	if v, ok := GetPublicFAQsCache(ctx); !ok || v == "" {
		t.Fatal("expected GetPublicFAQsCache hit")
	}
	InvalidatePublicFAQsCache(ctx)
	if _, ok := GetPublicFAQsCache(ctx); ok {
		t.Fatal("expected GetPublicFAQsCache miss after invalidate")
	}

	SetPublicSettingsCache(ctx, `{"success":true,"data":{}}`, 0)
	if v, ok := GetPublicSettingsCache(ctx); !ok || v == "" {
		t.Fatal("expected GetPublicSettingsCache hit")
	}
	InvalidatePublicSettingsCache(ctx)
	if _, ok := GetPublicSettingsCache(ctx); ok {
		t.Fatal("expected GetPublicSettingsCache miss after invalidate")
	}

	// Featured stores cache & pattern invalidation
	SetFeaturedStoresCache(ctx, "tall:l12:sdefault", `{"success":true}`, 0)
	if v, ok := GetFeaturedStoresCache(ctx, "tall:l12:sdefault"); !ok || v == "" {
		t.Fatal("expected GetFeaturedStoresCache hit")
	}
	InvalidateFeaturedStoresCache(ctx)
	if _, ok := GetFeaturedStoresCache(ctx, "tall:l12:sdefault"); ok {
		t.Fatal("expected GetFeaturedStoresCache miss after invalidate")
	}

	// Custom domain TLS Ask cache & unified invalidation
	SetCustomDomainCache(ctx, "shop.example.org", `{"store_slug":"s"}`, 0)
	SetCustomDomainTLSAskCache(ctx, "shop.example.org", true, 0)
	if allowed, hit := GetCustomDomainTLSAskCache(ctx, "SHOP.EXAMPLE.ORG"); !hit || !allowed {
		t.Fatalf("GetCustomDomainTLSAskCache = (%v,%v), want (true,true)", allowed, hit)
	}
	InvalidateCustomDomainCache(ctx, "shop.example.org")
	if _, hit := GetCustomDomainTLSAskCache(ctx, "shop.example.org"); hit {
		t.Fatal("expected tls_ask cache cleared by InvalidateCustomDomainCache")
	}
	if mr.Exists("catavor:domain:shop.example.org") {
		t.Fatal("expected domain cache cleared by InvalidateCustomDomainCache")
	}

	// Product view delta buffer + atomic drain + restore
	if !BufferProductViewIncrement(ctx, 101) || !BufferProductViewIncrement(ctx, 101) || !BufferProductViewIncrement(ctx, 202) {
		t.Fatal("BufferProductViewIncrement returned false with MiniRedis active")
	}
	deltas, err := DrainProductViewDeltas(ctx)
	if err != nil {
		t.Fatalf("DrainProductViewDeltas err=%v", err)
	}
	if deltas[101] != 2 || deltas[202] != 1 {
		t.Fatalf("unexpected drained deltas: %+v", deltas)
	}
	// Second drain immediately empty (atomic GET+DEL via Lua)
	if empty, err := DrainProductViewDeltas(ctx); err != nil || len(empty) != 0 {
		t.Fatalf("expected empty second drain, got (%+v, %v)", empty, err)
	}
	// Restore puts counts back
	RestoreProductViewDeltas(ctx, map[uint]int64{101: 2})
	restored, _ := DrainProductViewDeltas(ctx)
	if restored[101] != 2 {
		t.Fatalf("expected restored count 2 for 101, got %+v", restored)
	}

	// Daily telemetry salt via SETNX
	s1, ok1 := GetOrInitDailyTelemetrySalt(ctx, "2026-12-02", 0)
	s2, ok2 := GetOrInitDailyTelemetrySalt(ctx, "2026-12-02", 0)
	if !ok1 || !ok2 || len(s1) != 32 || !bytes.Equal(s1, s2) {
		t.Fatalf("GetOrInitDailyTelemetrySalt mismatch: ok=(%v,%v) len=%d equal=%v", ok1, ok2, len(s1), bytes.Equal(s1, s2))
	}

	// Distributed lock + token-checked release
	acq1, err := TryAcquireDistributedLock(ctx, "catavor:botlock:test_worker", "tok-A", time.Minute)
	if err != nil || !acq1 {
		t.Fatalf("first TryAcquireDistributedLock = (%v,%v), want (true,nil)", acq1, err)
	}
	acq2, err := TryAcquireDistributedLock(ctx, "catavor:botlock:test_worker", "tok-B", time.Minute)
	if err != nil || acq2 {
		t.Fatalf("second TryAcquireDistributedLock = (%v,%v), want (false,nil)", acq2, err)
	}
	ReleaseDistributedLock(ctx, "catavor:botlock:test_worker", "wrong-tok")
	if !mr.Exists("catavor:botlock:test_worker") {
		t.Fatal("wrong token released distributed lock")
	}
	ReleaseDistributedLock(ctx, "catavor:botlock:test_worker", "tok-A")
	if mr.Exists("catavor:botlock:test_worker") {
		t.Fatal("matching token did not release distributed lock")
	}

	// Cooldown key dedup + public products list invalidation
	cd1, used1 := AcquireCooldownKey(ctx, "catavor:ad:click_dedup:abc", time.Minute)
	cd2, used2 := AcquireCooldownKey(ctx, "catavor:ad:click_dedup:abc", time.Minute)
	if !used1 || !cd1 || !used2 || cd2 {
		t.Fatalf("AcquireCooldownKey = (%v,%v) then (%v,%v), want (true,true) then (false,true)", cd1, used1, cd2, used2)
	}
	SetPublicProductsListCache(ctx, "s0:abc", `{"success":true}`, 0)
	if _, ok := GetPublicProductsListCache(ctx, "s0:abc"); !ok {
		t.Fatal("expected GetPublicProductsListCache hit")
	}
	InvalidateStoreProductsCache(ctx, 1)
	if _, ok := GetPublicProductsListCache(ctx, "s0:abc"); ok {
		t.Fatal("expected GetPublicProductsListCache cleared by InvalidateStoreProductsCache")
	}
}
