package services

import (
	"bufio"
	"net"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

// TestBuildEmailMessage_HeaderInjection memastikan nilai yang berasal dari input
// pengguna (nama toko, nama pengirim) tidak bisa menyuntikkan header SMTP baru.
// Sebelum hardening, subject berisi "\r\nBcc: ..." akan menjadi header tambahan
// karena pesan disusun dengan fmt.Sprintf pada header mentah.
func TestBuildEmailMessage_HeaderInjection(t *testing.T) {
	cfg := MailConfig{From: "no-reply@catavor.id", FromName: "Catavor"}

	msg := buildEmailMessage(cfg, "user@example.com",
		"Keputusan untuk 'Toko\r\nBcc: korban@example.com' - #RPT-1",
		"Catavor\r\nReply-To: attacker@example.com",
		"<p>halo</p>")

	headerBlock := string(msg)
	if idx := strings.Index(headerBlock, "\r\n\r\n"); idx >= 0 {
		headerBlock = headerBlock[:idx]
	}

	for _, bad := range []string{"\r\nBcc:", "\r\nReply-To:", "\nBcc:", "\nReply-To:"} {
		if strings.Contains(string(msg), bad) {
			t.Fatalf("header injection tidak tersaring: %q ditemukan pada pesan", bad)
		}
	}

	// Hanya boleh ada satu baris Subject dan satu baris From.
	if n := strings.Count(headerBlock, "Subject:"); n != 1 {
		t.Errorf("Subject muncul %d kali, want 1", n)
	}
	if n := strings.Count(headerBlock, "From:"); n != 1 {
		t.Errorf("From muncul %d kali, want 1", n)
	}

	// Teks asli tetap dipertahankan (CR/LF jadi spasi), bukan dihapus total.
	if !strings.Contains(headerBlock, "Toko Bcc: korban@example.com") {
		t.Errorf("isi subject kehilangan teks asli: %q", headerBlock)
	}
}

func TestBuildEmailMessage_NormalSubjectIntact(t *testing.T) {
	cfg := MailConfig{From: "no-reply@catavor.id", FromName: "Catavor"}
	msg := buildEmailMessage(cfg, "user@example.com", "Verifikasi Akun", "Catavor", "<p>x</p>")
	s := string(msg)

	if !strings.Contains(s, "Subject: Verifikasi Akun\r\n") {
		t.Errorf("subject normal berubah: %q", s)
	}
	if !strings.Contains(s, "From: Catavor <no-reply@catavor.id>\r\n") {
		t.Errorf("from header salah: %q", s)
	}
	if !strings.Contains(s, "To: user@example.com\r\n") {
		t.Errorf("to header salah: %q", s)
	}
	if !strings.Contains(s, "Content-Type: multipart/alternative; boundary=") {
		t.Errorf("multipart/alternative header hilang: %q", s)
	}
	if !strings.Contains(s, "Content-Type: text/plain; charset=UTF-8\r\n") {
		t.Errorf("bagian text/plain hilang: %q", s)
	}
	if !strings.Contains(s, "Content-Type: text/html; charset=UTF-8\r\n") {
		t.Errorf("bagian text/html hilang: %q", s)
	}
	if !strings.Contains(s, "<p>x</p>") {
		t.Errorf("body HTML tidak utuh: %q", s)
	}
}

func TestSanitizeHeaderValue(t *testing.T) {
	cases := []struct {
		name string
		in   string
		want string
	}{
		{"bersih", "Toko Budi", "Toko Budi"},
		{"crlf_dibuang", "Toko\r\nBcc: x@y.z", "Toko Bcc: x@y.z"},
		{"lf_saja", "Toko\nX-Test: 1", "Toko X-Test: 1"},
		{"cr_saja", "Toko\rX-Test: 1", "Toko X-Test: 1"},
		{"nul_dibuang", "Toko\x00Budi", "TokoBudi"},
		{"tab_jadi_spasi", "Toko\tBudi", "Toko Budi"},
		{"kosong", "", ""},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			if got := sanitizeHeaderValue(c.in); got != c.want {
				t.Errorf("sanitizeHeaderValue(%q) = %q, want %q", c.in, got, c.want)
			}
		})
	}
}

func TestBuildEmailMessage_IncludesDateAndMessageID_A12(t *testing.T) {
	cfg := MailConfig{From: "no-reply@catavor.id", FromName: "Catavor"}
	msg := string(buildEmailMessage(cfg, "user@example.com", "Uji A12", "Catavor", "<p>ok</p>"))
	if !strings.Contains(msg, "Date: ") {
		t.Fatalf("missing Date header: %q", msg)
	}
	if !strings.Contains(msg, "Message-ID: <") || !strings.Contains(msg, "@catavor.id>\r\n") {
		t.Fatalf("missing or malformed Message-ID header: %q", msg)
	}
}

func TestSendHTMLEmail_DialTimeoutPreventsHang_A12(t *testing.T) {
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatalf("listen: %v", err)
	}
	defer ln.Close()

	// Accept connection and intentionally hold open without sending SMTP 220 greeting
	go func() {
		conn, acceptErr := ln.Accept()
		if acceptErr == nil {
			time.Sleep(2 * time.Second)
			_ = conn.Close()
		}
	}()

	host, port, _ := net.SplitHostPort(ln.Addr().String())
	t.Setenv("SMTP_HOST", host)
	t.Setenv("SMTP_PORT", port)
	t.Setenv("SMTP_FROM", "no-reply@catavor.id")
	t.Setenv("SMTP_USER", "")
	t.Setenv("SMTP_PASSWORD", "")

	prevDial, prevIO := smtpDialTimeout, smtpIOTimeout
	smtpDialTimeout = 150 * time.Millisecond
	smtpIOTimeout = 150 * time.Millisecond
	defer func() {
		smtpDialTimeout = prevDial
		smtpIOTimeout = prevIO
	}()

	start := time.Now()
	sendErr := SendHTMLEmail("user@example.com", "Timeout Test", "Catavor", "<p>hi</p>")
	elapsed := time.Since(start)
	if sendErr == nil {
		t.Fatalf("expected timeout error from silent SMTP peer")
	}
	if elapsed > 1500*time.Millisecond {
		t.Fatalf("SendHTMLEmail hung for %v despite configured timeout", elapsed)
	}
}

func TestSendHTMLEmail_RejectsInvalidRecipientOrEmptyFrom_A12(t *testing.T) {
	t.Setenv("SMTP_HOST", "127.0.0.1")
	t.Setenv("SMTP_PORT", "2525")
	t.Setenv("SMTP_FROM", "")
	t.Setenv("SMTP_USER", "")
	t.Setenv("MAIL_FROM_ADDRESS", "")

	if err := SendHTMLEmail("not-an-email", "Test", "Catavor", "<p>x</p>"); err == nil {
		t.Fatalf("expected error for invalid recipient address")
	}
	if err := SendHTMLEmail("user@example.com", "Test", "Catavor", "<p>x</p>"); err == nil {
		t.Fatalf("expected error when SMTP_FROM and SMTP_USER are both empty")
	}
}

func runMockSMTPScriptedServer(t *testing.T, handler func(conn net.Conn, attempt int)) (string, string, func()) {
	t.Helper()
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatalf("listen mock smtp: %v", err)
	}
	var seq int32
	done := make(chan struct{})
	go func() {
		defer close(done)
		for {
			conn, err := ln.Accept()
			if err != nil {
				return
			}
			n := int(atomic.AddInt32(&seq, 1))
			go func(c net.Conn, attempt int) {
				defer c.Close()
				handler(c, attempt)
			}(conn, n)
		}
	}()
	host, port, _ := net.SplitHostPort(ln.Addr().String())
	return host, port, func() {
		_ = ln.Close()
		<-done
	}
}

func TestSendHTMLEmail_QuitEOFAndPreDataTransientRetry(t *testing.T) {
	// 1. Server accepts DATA (250 OK) then drops connection abruptly on QUIT (simulating Hostinger EOF on QUIT)
	host1, port1, stop1 := runMockSMTPScriptedServer(t, func(conn net.Conn, _ int) {
		r := bufio.NewReader(conn)
		_, _ = conn.Write([]byte("220 mock.smtp ESMTP\r\n"))
		inData := false
		for {
			line, err := r.ReadString('\n')
			if err != nil {
				return
			}
			if inData {
				if strings.TrimRight(line, "\r\n") == "." {
					inData = false
					_, _ = conn.Write([]byte("250 2.0.0 Ok: queued\r\n"))
				}
				continue
			}
			up := strings.ToUpper(strings.TrimSpace(line))
			switch {
			case strings.HasPrefix(up, "EHLO"), strings.HasPrefix(up, "HELO"):
				_, _ = conn.Write([]byte("250-mock.smtp\r\n250 SIZE 1024000\r\n"))
			case strings.HasPrefix(up, "MAIL "), strings.HasPrefix(up, "RCPT "):
				_, _ = conn.Write([]byte("250 Ok\r\n"))
			case up == "DATA":
				inData = true
				_, _ = conn.Write([]byte("354 End data with <CR><LF>.<CR><LF>\r\n"))
			case up == "QUIT":
				return // abrupt EOF without 221 reply
			default:
				_, _ = conn.Write([]byte("250 Ok\r\n"))
			}
		}
	})
	defer stop1()

	t.Setenv("SMTP_HOST", host1)
	t.Setenv("SMTP_PORT", port1)
	t.Setenv("SMTP_FROM", "no-reply@catavor.id")
	t.Setenv("SMTP_USER", "")
	t.Setenv("SMTP_PASSWORD", "")

	if err := SendHTMLEmail("user@example.com", "Quit EOF Test", "Catavor Trust & Safety", "<p>ok</p>"); err != nil {
		t.Fatalf("expected post-DATA QUIT EOF to succeed cleanly, got %v", err)
	}

	// 2. First attempt drops immediately before DATA, second succeeds
	var attempts int32
	host2, port2, stop2 := runMockSMTPScriptedServer(t, func(conn net.Conn, attempt int) {
		atomic.AddInt32(&attempts, 1)
		if attempt == 1 {
			return // instant pre-DATA EOF
		}
		r := bufio.NewReader(conn)
		_, _ = conn.Write([]byte("220 mock.smtp ESMTP\r\n"))
		inData := false
		for {
			line, err := r.ReadString('\n')
			if err != nil {
				return
			}
			if inData {
				if strings.TrimRight(line, "\r\n") == "." {
					inData = false
					_, _ = conn.Write([]byte("250 2.0.0 Ok\r\n"))
				}
				continue
			}
			up := strings.ToUpper(strings.TrimSpace(line))
			switch {
			case strings.HasPrefix(up, "EHLO"), strings.HasPrefix(up, "HELO"):
				_, _ = conn.Write([]byte("250-mock.smtp\r\n250 OK\r\n"))
			case strings.HasPrefix(up, "MAIL "), strings.HasPrefix(up, "RCPT "):
				_, _ = conn.Write([]byte("250 Ok\r\n"))
			case up == "DATA":
				inData = true
				_, _ = conn.Write([]byte("354 End data\r\n"))
			case up == "QUIT":
				_, _ = conn.Write([]byte("221 Bye\r\n"))
				return
			default:
				_, _ = conn.Write([]byte("250 Ok\r\n"))
			}
		}
	})
	defer stop2()

	t.Setenv("SMTP_HOST", host2)
	t.Setenv("SMTP_PORT", port2)
	if err := SendHTMLEmail("user@example.com", "Pre-DATA Retry Test", "Catavor Trust & Safety", "<p>ok</p>"); err != nil {
		t.Fatalf("expected transient pre-DATA retry to succeed, got %v", err)
	}
	if got := atomic.LoadInt32(&attempts); got != 2 {
		t.Fatalf("expected exactly 2 SMTP dial attempts (1 failed pre-DATA + 1 succeeded), got %d", got)
	}
}
