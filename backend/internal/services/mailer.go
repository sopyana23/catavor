package services

import (
	"crypto/tls"
	"fmt"
	"net"
	"net/smtp"
	"os"
	"strings"
	"time"

	"catavor-backend/internal/logutil"

	"github.com/google/uuid"
	"github.com/rs/zerolog/log"
)

var (
	smtpDialTimeout = 15 * time.Second
	smtpIOTimeout   = 20 * time.Second
)

type MailConfig struct {
	Host     string
	Port     string
	User     string
	Password string
	From     string
	FromName string
}

// GetMailConfig extracts SMTP / Mail configuration supporting both standard Go SMTP_*
// and framework-compatible MAIL_* environment variables.
func GetMailConfig() MailConfig {
	host := os.Getenv("SMTP_HOST")
	if host == "" {
		host = os.Getenv("MAIL_HOST")
	}
	port := os.Getenv("SMTP_PORT")
	if port == "" {
		port = os.Getenv("MAIL_PORT")
	}
	user := os.Getenv("SMTP_USER")
	if user == "" {
		user = os.Getenv("MAIL_USERNAME")
	}
	pass := os.Getenv("SMTP_PASSWORD")
	if pass == "" {
		pass = os.Getenv("MAIL_PASSWORD")
	}
	pass = strings.Trim(pass, `"'`)

	from := os.Getenv("SMTP_FROM")
	if from == "" {
		from = os.Getenv("MAIL_FROM_ADDRESS")
	}
	if from == "" {
		from = user
	}

	fromName := os.Getenv("SMTP_FROM_NAME")
	if fromName == "" {
		fromName = os.Getenv("MAIL_FROM_NAME")
	}
	fromName = strings.Trim(fromName, `"'`)
	if fromName == "" {
		fromName = "Catavor"
	}

	return MailConfig{
		Host:     strings.TrimSpace(host),
		Port:     strings.TrimSpace(port),
		User:     strings.TrimSpace(user),
		Password: strings.TrimSpace(pass),
		From:     strings.TrimSpace(from),
		FromName: strings.TrimSpace(fromName),
	}
}

// sanitizeHeaderValue menetralkan nilai yang akan ditulis ke header SMTP.
// CR, LF, dan NUL adalah vektor header injection (mis. "\r\nBcc: korban@...").
// Karakter kontrol lain dan whitespace berlebih dirapikan menjadi satu spasi
// agar nilai tetap terbaca, bukan dibuang.
func sanitizeHeaderValue(s string) string {
	var b strings.Builder
	b.Grow(len(s))
	lastSpace := false
	for _, r := range s {
		switch {
		case r == 0:
			// NUL dibuang tanpa pengganti.
			continue
		case r < 32 || r == 127:
			if b.Len() > 0 && !lastSpace {
				b.WriteByte(' ')
				lastSpace = true
			}
		default:
			b.WriteRune(r)
			lastSpace = r == ' '
		}
	}
	return strings.TrimSpace(b.String())
}

// buildEmailMessage menyusun pesan SMTP lengkap (header + body). Dipisah dari
// SendHTMLEmail agar penyusunan header bisa diuji tanpa server SMTP.
func buildEmailMessage(cfg MailConfig, toEmail, subject, fromName, htmlBody string) []byte {
	if fromName == "" {
		fromName = cfg.FromName
	}
	safeFrom := sanitizeHeaderValue(cfg.From)
	headerFrom := fmt.Sprintf("%s <%s>", sanitizeHeaderValue(fromName), safeFrom)
	msgDomain := "catavor.local"
	if at := strings.IndexByte(safeFrom, '@'); at >= 0 && at+1 < len(safeFrom) {
		if dom := strings.TrimSpace(safeFrom[at+1:]); dom != "" {
			msgDomain = dom
		}
	}
	msgID := fmt.Sprintf("<%s@%s>", uuid.New().String(), msgDomain)
	dateHdr := time.Now().UTC().Format(time.RFC1123Z)

	return []byte(fmt.Sprintf("From: %s\r\n"+
		"To: %s\r\n"+
		"Subject: %s\r\n"+
		"Date: %s\r\n"+
		"Message-ID: %s\r\n"+
		"MIME-Version: 1.0\r\n"+
		"Content-Type: text/html; charset=UTF-8\r\n\r\n"+
		"%s", headerFrom, sanitizeHeaderValue(toEmail), sanitizeHeaderValue(subject), dateHdr, msgID, htmlBody))
}

func sendSMTPWithTimeout(addr, host, from, to string, msg []byte, auth smtp.Auth) error {
	conn, err := net.DialTimeout("tcp", addr, smtpDialTimeout)
	if err != nil {
		return err
	}
	_ = conn.SetDeadline(time.Now().Add(smtpIOTimeout))
	client, err := smtp.NewClient(conn, host)
	if err != nil {
		_ = conn.Close()
		return err
	}
	defer client.Close()

	if ok, _ := client.Extension("STARTTLS"); ok {
		if err := client.StartTLS(&tls.Config{ServerName: host, MinVersion: tls.VersionTLS12}); err != nil {
			return err
		}
	}
	if auth != nil {
		if ok, _ := client.Extension("AUTH"); ok {
			if err := client.Auth(auth); err != nil {
				return err
			}
		}
	}
	if err := client.Mail(from); err != nil {
		return err
	}
	if err := client.Rcpt(to); err != nil {
		return err
	}
	w, err := client.Data()
	if err != nil {
		return err
	}
	if _, err := w.Write(msg); err != nil {
		_ = w.Close()
		return err
	}
	if err := w.Close(); err != nil {
		return err
	}
	return client.Quit()
}

// SendHTMLEmail sends an HTML email via SMTP with bounded network timeouts, or logs in dry mode when unconfigured.
func SendHTMLEmail(toEmail, subject, fromName, htmlBody string) error {
	cleanRecipient := sanitizeHeaderValue(strings.TrimSpace(toEmail))
	if cleanRecipient == "" {
		return nil
	}
	if strings.ContainsAny(cleanRecipient, "\r\n") || !strings.Contains(cleanRecipient, "@") {
		return fmt.Errorf("alamat penerima email tidak valid")
	}

	cfg := GetMailConfig()
	if cfg.Host == "" || cfg.Port == "" {
		log.Info().Str("to", logutil.MaskEmail(cleanRecipient)).Str("subject", subject).Msg("SMTP not configured; email simulation logged")
		return nil
	}

	safeFrom := sanitizeHeaderValue(cfg.From)
	if safeFrom == "" {
		return fmt.Errorf("konfigurasi SMTP_FROM/SMTP_USER kosong")
	}

	addr := net.JoinHostPort(cfg.Host, cfg.Port)
	var auth smtp.Auth
	if cfg.User != "" && cfg.Password != "" {
		auth = smtp.PlainAuth("", cfg.User, cfg.Password, cfg.Host)
	}

	msg := buildEmailMessage(cfg, cleanRecipient, subject, fromName, htmlBody)

	err := sendSMTPWithTimeout(addr, cfg.Host, safeFrom, cleanRecipient, msg, auth)
	if err != nil {
		log.Warn().Err(err).Str("to", logutil.MaskEmail(cleanRecipient)).Str("subject", subject).Msg("Failed to dispatch email via SMTP")
		return err
	}

	log.Info().Str("to", logutil.MaskEmail(cleanRecipient)).Str("subject", subject).Msg("Email successfully delivered via SMTP")
	return nil
}
