package database

import (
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

	// Seed >100 matching keys to exercise multi-batch SCAN + batch DEL
	for i := 0; i < 135; i++ {
		_ = mr.Set(fmt.Sprintf("catavor:store:99:products:k%d", i), "1")
	}
	_ = mr.Set("catavor:store:100:products:keep", "1")

	InvalidateStoreProductsCache(ctx, 99)
	for i := 0; i < 135; i++ {
		if mr.Exists(fmt.Sprintf("catavor:store:99:products:k%d", i)) {
			t.Fatalf("key k%d survived InvalidateStoreProductsCache", i)
		}
	}
	if !mr.Exists("catavor:store:100:products:keep") {
		t.Fatal("unrelated store cache key deleted")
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
