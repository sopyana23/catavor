package database

import (
	"testing"
	"time"

	"github.com/alicebob/miniredis/v2"
	"github.com/redis/go-redis/v9"
)

// TestRedisMidRuntimeOutage_FailsClosedInProduction verifies AUDIT-CRIT-03:
// when Redis was initially connected (isRedisUp=true) and suffers a mid-runtime
// transport failure, security checks (JWT blacklist and login lockout) MUST fail
// closed in production/staging rather than silently falling back to an empty
// in-memory map.
func TestRedisMidRuntimeOutage_FailsClosedInProduction(t *testing.T) {
	mr, err := miniredis.Run()
	if err != nil {
		t.Fatalf("miniredis.Run: %v", err)
	}
	client := redis.NewClient(&redis.Options{
		Addr:        mr.Addr(),
		DialTimeout: 200 * time.Millisecond,
		ReadTimeout: 200 * time.Millisecond,
		MaxRetries:  0,
	})
	t.Cleanup(func() { _ = client.Close() })

	restore := SetRedisClientForTesting(client, true)
	t.Cleanup(restore)

	// Trigger mid-runtime outage while isRedisUp remains true.
	mr.Close()

	t.Run("production_fails_closed", func(t *testing.T) {
		t.Setenv("APP_ENV", "production")
		if !IsTokenBlacklisted("jti-active-mid-outage") {
			t.Fatal("IsTokenBlacklisted harus fail-closed (true) saat Redis transport gagal di production")
		}
		locked, ttl := IsAccountLoginLocked("victim@example.com")
		if !locked || ttl <= 0 {
			t.Fatalf("IsAccountLoginLocked harus fail-closed (locked=true, ttl>0) saat Redis gagal di production; got locked=%v ttl=%v", locked, ttl)
		}
	})

	t.Run("staging_fails_closed", func(t *testing.T) {
		t.Setenv("APP_ENV", "staging")
		if !IsTokenBlacklisted("jti-staging-mid-outage") {
			t.Fatal("IsTokenBlacklisted harus fail-closed (true) saat Redis gagal di staging")
		}
		locked, ttl := IsAccountLoginLocked("staging@example.com")
		if !locked || ttl <= 0 {
			t.Fatalf("IsAccountLoginLocked harus fail-closed di staging; got locked=%v ttl=%v", locked, ttl)
		}
	})

	t.Run("local_dev_graceful_fallback", func(t *testing.T) {
		t.Setenv("APP_ENV", "local")
		if IsTokenBlacklisted("jti-unlisted-local") {
			t.Fatal("IsTokenBlacklisted di APP_ENV=local tidak boleh fail-closed untuk JTI yang tidak di-blacklist")
		}
		locked, _ := IsAccountLoginLocked("fresh-local@example.com")
		if locked {
			t.Fatal("IsAccountLoginLocked di APP_ENV=local tidak boleh mengunci akun baru saat Redis mati")
		}
	})
}

func TestRedisFiberStorage_CircuitBreakerSkipsRepeatedTimeouts(t *testing.T) {
	mr, err := miniredis.Run()
	if err != nil {
		t.Fatalf("miniredis.Run: %v", err)
	}
	addr := mr.Addr()
	mr.Close() // Closed loopback port causes immediate failure / short timeout on 1st call

	client := redis.NewClient(&redis.Options{
		Addr:        addr,
		DialTimeout: 150 * time.Millisecond,
		ReadTimeout: 150 * time.Millisecond,
		MaxRetries:  0,
	})
	t.Cleanup(func() { _ = client.Close() })

	restore := SetRedisClientForTesting(client, true)
	t.Cleanup(func() {
		ResetRedisStorageCircuitForTest()
		restore()
	})
	ResetRedisStorageCircuitForTest()

	st := NewRedisFiberStorage("test:cb:")

	// 1st call hits dead Redis and trips the 5s circuit-breaker cooldown, falling back to memory.
	if err := st.Set("k1", []byte("v1"), time.Minute); err != nil {
		t.Fatalf("Set fallback failed: %v", err)
	}
	if isRedisStorageHealthyNow() {
		t.Fatal("expected Redis storage circuit breaker to be tripped after error")
	}

	// 25 subsequent Get/Set calls MUST execute purely in memory (< 80ms total, zero Redis wait).
	start := time.Now()
	for i := 0; i < 25; i++ {
		val, getErr := st.Get("k1")
		if getErr != nil || string(val) != "v1" {
			t.Fatalf("Get fallback #%d = (%q, %v), want (\"v1\", nil)", i, string(val), getErr)
		}
		if setErr := st.Set("k1", []byte("v1"), time.Minute); setErr != nil {
			t.Fatalf("Set fallback #%d err=%v", i, setErr)
		}
	}
	if elapsed := time.Since(start); elapsed > 100*time.Millisecond {
		t.Fatalf("25 circuit-open rate limiter calls took %v, expected < 100ms", elapsed)
	}
}
