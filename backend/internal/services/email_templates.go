package services

import (
	"catavor-backend/internal/database"
	"catavor-backend/internal/models"
	"catavor-backend/internal/security"
	"fmt"
	"html"
	"net/url"
	"os"
	"strings"
	"sync"
	"time"
)

type emailPlatformBranding struct {
	StoreTitle    string
	LogoURL       string
	LogoSourceKey string
	LegalEntity   string
	CopyrightText string
	LoadedAt      time.Time
}

var (
	emailBrandMu    sync.RWMutex
	emailBrandCache emailPlatformBranding
)

// InvalidateEmailBrandingCache resets the cached email header logo so updated settings apply immediately.
func InvalidateEmailBrandingCache() {
	emailBrandMu.Lock()
	emailBrandCache = emailPlatformBranding{}
	emailBrandMu.Unlock()
}

func resolveEmailBrandingSnapshot() emailPlatformBranding {
	emailBrandMu.RLock()
	cached := emailBrandCache
	emailBrandMu.RUnlock()
	if !cached.LoadedAt.IsZero() && time.Since(cached.LoadedAt) < 15*time.Second {
		return cached
	}

	res := emailPlatformBranding{StoreTitle: "Catavor", LoadedAt: time.Now()}
	if database.DB != nil {
		var rows []models.Setting
		if err := database.DB.Where("key IN ?", []string{
			"store_title",
			"platform_logo_email_url",
			"platform_logo_dark_url",
			"platform_logo_primary_url",
			"legal_entity_name",
			"company_name",
			"company_copyright_text",
		}).Find(&rows).Error; err == nil {
			m := make(map[string]string, len(rows))
			for _, r := range rows {
				m[r.Key] = strings.TrimSpace(r.Value)
			}
			if t := m["store_title"]; t != "" {
				res.StoreTitle = t
			}
			if le := m["legal_entity_name"]; le != "" {
				res.LegalEntity = le
			} else if cn := m["company_name"]; cn != "" {
				res.LegalEntity = cn
			}
			if cr := m["company_copyright_text"]; cr != "" {
				res.CopyrightText = cr
			}
			for _, key := range []string{"platform_logo_email_url", "platform_logo_dark_url", "platform_logo_primary_url"} {
				cand := m[key]
				if cand == "" {
					continue
				}
				lower := strings.ToLower(cand)
				if strings.HasPrefix(lower, "data:") || strings.HasSuffix(lower, ".svg") {
					continue
				}
				if strings.HasPrefix(cand, "/") && !strings.HasPrefix(cand, "//") {
					res.LogoURL = getBaseURL() + cand
					res.LogoSourceKey = key
					break
				}
				if strings.HasPrefix(lower, "https://") || strings.HasPrefix(lower, "http://") {
					res.LogoURL = cand
					res.LogoSourceKey = key
					break
				}
			}
		}
	}
	emailBrandMu.Lock()
	emailBrandCache = res
	emailBrandMu.Unlock()
	return res
}

// ResolveEmailPlatformBranding returns the platform display name and absolute raster HTTPS logo URL for emails.
func ResolveEmailPlatformBranding() (storeTitle string, logoURL string) {
	snap := resolveEmailBrandingSnapshot()
	return snap.StoreTitle, snap.LogoURL
}

// ResolveEmailPlatformFooter returns dynamic footer notice & copyright line for outgoing platform emails.
func ResolveEmailPlatformFooter(year int) (noticeHeading string, copyrightLine string) {
	snap := resolveEmailBrandingSnapshot()
	brand := strings.TrimSpace(snap.StoreTitle)
	if brand == "" {
		brand = "Catavor"
	}
	noticeHeading = fmt.Sprintf("Pemberitahuan Resmi Sistem %s", brand)
	if cr := strings.TrimSpace(snap.CopyrightText); cr != "" {
		copyrightLine = html.EscapeString(cr)
		return noticeHeading, copyrightLine
	}
	entity := strings.TrimSpace(snap.LegalEntity)
	if entity != "" {
		copyrightLine = fmt.Sprintf("&copy; %d %s &bull; %s. Hak cipta dilindungi.", year, html.EscapeString(brand), html.EscapeString(entity))
	} else {
		copyrightLine = fmt.Sprintf("&copy; %d %s. Hak cipta dilindungi.", year, html.EscapeString(brand))
	}
	return noticeHeading, copyrightLine
}

// BuildEmailHeaderBrandCell renders either an absolute <img> platform logo or clean brand wordmark for email headers.
func BuildEmailHeaderBrandCell() string {
	snap := resolveEmailBrandingSnapshot()
	safeTitle := html.EscapeString(snap.StoreTitle)
	if snap.LogoURL != "" {
		safeLogo := html.EscapeString(snap.LogoURL)
		imgTag := fmt.Sprintf(`<img src="%s" alt="%s" height="30" style="height: 30px; width: auto; max-width: 170px; display: block; border: 0; color: #f8fafc; font-size: 14px; font-weight: 700;" />`, safeLogo, safeTitle)
		if snap.LogoSourceKey == "platform_logo_primary_url" {
			return fmt.Sprintf(`<td style="vertical-align: middle;"><span style="display: inline-block; background-color: #ffffff; padding: 5px 10px; border-radius: 6px; line-height: 0;">%s</span></td>`, imgTag)
		}
		return fmt.Sprintf(`<td style="vertical-align: middle;">%s</td>`, imgTag)
	}
	return fmt.Sprintf(`<td style="vertical-align: middle;"><span class="header-wordmark" style="font-size: 16px; font-weight: 800; letter-spacing: 0.14em; color: #f8fafc; line-height: 1.2;">%s</span></td>`, strings.ToUpper(safeTitle))
}

// getBaseURL returns the configured application base URL (e.g., http://localhost:8000)
func getBaseURL() string {
	url := strings.TrimRight(os.Getenv("APP_URL"), "/")
	if url == "" {
		url = "http://localhost:8000"
	}
	return url
}

type emailVisualTone struct {
	PillBg     string
	PillBorder string
	PillText   string
	CTABg      string
	ToneClass  string
}

func resolveEmailVisualTone(badgeBgColor string) emailVisualTone {
	c := strings.ToLower(strings.TrimSpace(badgeBgColor))
	switch c {
	case "#be123c", "#dc2626", "#b91c1c", "#ef4444", "#991b1b":
		return emailVisualTone{
			PillBg:     "#fef2f2",
			PillBorder: "#fecaca",
			PillText:   "#991b1b",
			CTABg:      "#b91c1c",
			ToneClass:  "tone-pill-danger",
		}
	case "#c2410c", "#ea580c", "#d97706", "#a16207", "#f59e0b", "#b45309":
		return emailVisualTone{
			PillBg:     "#fffbeb",
			PillBorder: "#fde68a",
			PillText:   "#92400e",
			CTABg:      "#0f172a",
			ToneClass:  "tone-pill-warning",
		}
	case "#059669", "#10b981", "#16a34a", "#0f766e", "#047857":
		return emailVisualTone{
			PillBg:     "#ecfdf5",
			PillBorder: "#a7f3d0",
			PillText:   "#065f46",
			CTABg:      "#047857",
			ToneClass:  "tone-pill-success",
		}
	case "#4f46e5", "#0284c7", "#2563eb", "#1d4ed8":
		return emailVisualTone{
			PillBg:     "#eff6ff",
			PillBorder: "#bfdbfe",
			PillText:   "#1e40af",
			CTABg:      "#0f172a",
			ToneClass:  "tone-pill-info",
		}
	default:
		return emailVisualTone{
			PillBg:     "#f1f5f9",
			PillBorder: "#cbd5e1",
			PillText:   "#334155",
			CTABg:      "#0f172a",
			ToneClass:  "tone-pill-neutral",
		}
	}
}

type emailLedgerRow struct {
	Label      string
	ValueHTML  string
	Monospace  bool
	ValueColor string
}

// buildEmailLedgerCard renders a uniform, high-contrast responsive ledger card with hairline dividers.
func buildEmailLedgerCard(rows []emailLedgerRow) string {
	if len(rows) == 0 {
		return ""
	}
	var sb strings.Builder
	for i, row := range rows {
		borderCSS := "border-bottom: 1px solid #e2e8f0;"
		borderClass := "ledger-row-sep"
		if i == len(rows)-1 {
			borderCSS = ""
			borderClass = ""
		}
		valColor := row.ValueColor
		if strings.TrimSpace(valColor) == "" {
			valColor = "#0f172a"
		}
		fontCSS := ""
		if row.Monospace {
			fontCSS = "font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', monospace;"
		}
		valClass := "ledger-val"
		if row.ValueColor != "" {
			valClass = "ledger-val-accent"
		}
		sb.WriteString(fmt.Sprintf(`<tr>
			<td width="40%%" class="ledger-label %s" style="padding: 9px 0; color: #64748b; font-size: 12.5px; font-weight: 500; line-height: 1.5; vertical-align: top; %s">%s</td>
			<td width="60%%" align="right" class="%s %s" style="padding: 9px 0 9px 14px; color: %s; font-size: 12.5px; font-weight: 600; line-height: 1.5; vertical-align: top; word-break: break-word; overflow-wrap: anywhere; %s %s">%s</td>
		</tr>`, borderClass, borderCSS, html.EscapeString(row.Label), valClass, borderClass, valColor, fontCSS, borderCSS, row.ValueHTML))
	}

	return fmt.Sprintf(`
	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" class="ledger-box" style="background-color: #f8fafc; border-radius: 10px; border: 1px solid #e2e8f0; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 8px 18px;">
				<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="width: 100%%;">
					%s
				</table>
			</td>
		</tr>
	</table>`, sb.String())
}

// buildEmailCalloutBox renders an Outlook-safe quiet-luxury notice block without rgba() transparencies.
func buildEmailCalloutBox(tone, title, bodyHTML string) string {
	bg := "#f8fafc"
	borderColor := "#e2e8f0"
	accentColor := "#475569"
	titleColor := "#0f172a"
	textColor := "#334155"
	darkClass := "callout-neutral"

	switch tone {
	case "danger":
		bg = "#fef2f2"
		borderColor = "#fecaca"
		accentColor = "#b91c1c"
		titleColor = "#991b1b"
		textColor = "#7f1d1d"
		darkClass = "callout-danger"
	case "warning":
		bg = "#fffbeb"
		borderColor = "#fde68a"
		accentColor = "#d97706"
		titleColor = "#92400e"
		textColor = "#78350f"
		darkClass = "callout-warning"
	case "success":
		bg = "#ecfdf5"
		borderColor = "#a7f3d0"
		accentColor = "#047857"
		titleColor = "#065f46"
		textColor = "#064e3b"
		darkClass = "callout-success"
	case "info":
		bg = "#eff6ff"
		borderColor = "#bfdbfe"
		accentColor = "#1d4ed8"
		titleColor = "#1e3a8a"
		textColor = "#1e40af"
		darkClass = "callout-info"
	}

	titleBlock := ""
	if strings.TrimSpace(title) != "" {
		titleBlock = fmt.Sprintf(`<strong class="callout-title" style="display: block; margin-bottom: 5px; font-size: 12.5px; font-weight: 700; color: %s;">%s</strong>`, titleColor, html.EscapeString(title))
	}

	return fmt.Sprintf(`
	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" class="callout-box %s" style="background-color: %s; border-radius: 8px; border: 1px solid %s; border-left: 3px solid %s; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad callout-text" style="padding: 14px 16px; font-size: 12.5px; line-height: 1.65; color: %s;">
				%s
				%s
			</td>
		</tr>
	</table>`, darkClass, bg, borderColor, accentColor, textColor, titleBlock, bodyHTML)
}

// wrapEmailLayout encapsulates email content within a quiet-luxury, cross-client responsive HTML container.
func wrapEmailLayout(badgeText, badgeBgColor, title, subtitle, mainContent, ctaButtonLabel, ctaButtonURL string) string {
	baseURL := getBaseURL()
	currentYear := time.Now().Year()
	noticeHeading, copyrightLine := ResolveEmailPlatformFooter(currentYear)
	tone := resolveEmailVisualTone(badgeBgColor)

	ctaHTML := ""
	if ctaButtonLabel != "" && ctaButtonURL != "" {
		if !strings.HasPrefix(ctaButtonURL, "http://") && !strings.HasPrefix(ctaButtonURL, "https://") {
			ctaButtonURL = baseURL + "/" + strings.TrimLeft(ctaButtonURL, "/")
		}
		safeLabel := html.EscapeString(strings.TrimSpace(strings.TrimSuffix(ctaButtonLabel, " →")))
		safeURL := html.EscapeString(ctaButtonURL)
		ctaHTML = fmt.Sprintf(`
		<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="margin: 24px 0 6px 0;">
			<tr>
				<td align="center">
					<!--[if mso]>
					<v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="%s" style="height:46px;v-text-anchor:middle;width:360px;" arcsize="16%%" stroke="f" fillcolor="%s">
					<w:anchorlock/>
					<center style="color:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:13.5px;font-weight:bold;">%s</center>
					</v:roundrect>
					<![endif]-->
					<!--[if !mso]><!-- -->
					<a href="%s" target="_blank" class="cta-btn" style="display: block; width: 100%%; max-width: 380px; box-sizing: border-box; text-align: center; background-color: %s; color: #ffffff; text-decoration: none; padding: 14px 22px; border-radius: 8px; font-weight: 700; font-size: 13.5px; line-height: 1.3; letter-spacing: 0.01em;">
						%s
					</a>
					<!--<![endif]-->
				</td>
			</tr>
		</table>`, safeURL, tone.CTABg, safeLabel, safeURL, tone.CTABg, safeLabel)
	}

	pillBlock := ""
	if strings.TrimSpace(badgeText) != "" {
		pillBlock = fmt.Sprintf(`
              <div style="margin: 0 0 14px 0;">
                <span class="tone-pill %s" style="display: inline-block; background-color: %s; border: 1px solid %s; color: %s; font-size: 10.5px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; padding: 4px 10px; border-radius: 999px; line-height: 1.2;">
                  %s
                </span>
              </div>`, tone.ToneClass, tone.PillBg, tone.PillBorder, tone.PillText, html.EscapeString(badgeText))
	}

	subtitleBlock := ""
	if strings.TrimSpace(subtitle) != "" {
		subtitleBlock = fmt.Sprintf(`<p class="header-sub" style="margin: 0; font-size: 13px; color: #cbd5e1; line-height: 1.5; font-weight: 400;">%s</p>`, html.EscapeString(subtitle))
	}

	preheaderText := strings.TrimSpace(subtitle)
	if preheaderText == "" {
		preheaderText = strings.TrimSpace(title)
	}
	preheaderBlock := fmt.Sprintf(`<div data-catavor-preheader="true" style="display:none;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:#f4f5f7;">%s&#847; &zwnj; &nbsp; &#8199; &shy; &#847; &zwnj; &nbsp; &#8199; &shy; &#847; &zwnj; &nbsp; &#8199; &shy; &#847; &zwnj; &nbsp; &#8199; &shy;</div>`, html.EscapeString(preheaderText))

	return fmt.Sprintf(`<!DOCTYPE html>
<html lang="id" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <meta name="x-apple-disable-message-reformatting">
  <meta name="color-scheme" content="light dark">
  <meta name="supported-color-schemes" content="light dark">
  <title>%s</title>
  <style>
    :root {
      color-scheme: light dark;
      supported-color-schemes: light dark;
    }
    body, table, td, p, a, li, blockquote {
      -webkit-text-size-adjust: 100%%;
      -ms-text-size-adjust: 100%%;
    }
    table, td {
      mso-table-lspace: 0pt;
      mso-table-rspace: 0pt;
    }
    img {
      -ms-interpolation-mode: bicubic;
      border: 0;
      outline: none;
      text-decoration: none;
    }
    @media only screen and (max-width: 600px) {
      .outer-wrap {
        padding: 10px 8px !important;
      }
      .card-wrap {
        width: 100%% !important;
        max-width: 100%% !important;
        border-radius: 10px !important;
      }
      .header-pad {
        padding: 22px 20px !important;
      }
      .body-pad {
        padding: 22px 20px !important;
      }
      .footer-pad {
        padding: 18px 20px !important;
      }
      .title-text {
        font-size: 18px !important;
        line-height: 1.35 !important;
      }
      .inner-card-pad {
        padding: 12px 14px !important;
      }
      .cta-btn {
        width: 100%% !important;
        max-width: 100%% !important;
        padding: 14px 16px !important;
      }
    }
    @media only screen and (max-width: 400px) {
      .outer-wrap {
        padding: 4px !important;
      }
      .card-wrap {
        border-radius: 8px !important;
      }
      .header-pad,
      .body-pad,
      .footer-pad {
        padding: 18px 16px !important;
      }
      .title-text {
        font-size: 16.5px !important;
      }
      .brand-tagline {
        display: block !important;
        border-left: none !important;
        padding-left: 0 !important;
        padding-top: 6px !important;
      }
      .brand-tagline-cell {
        display: block !important;
        padding-left: 0 !important;
      }
      .otp-code {
        font-size: 26px !important;
        letter-spacing: 5px !important;
      }
      .ledger-label,
      .ledger-val,
      .ledger-val-accent {
        font-size: 12px !important;
      }
    }
    @media (prefers-color-scheme: dark) {
      .email-body,
      .outer-wrap {
        background-color: #090d16 !important;
        color: #e2e8f0 !important;
      }
      .card-wrap {
        background-color: #111827 !important;
        border-color: #1f2937 !important;
      }
      .header-pad {
        background-color: #0b1120 !important;
        border-bottom-color: #1e293b !important;
      }
      .body-pad {
        background-color: #111827 !important;
        color: #e2e8f0 !important;
      }
      .body-pad p,
      .body-pad li {
        color: #cbd5e1 !important;
      }
      .body-pad strong {
        color: #f8fafc !important;
      }
      .ledger-box,
      .otp-box {
        background-color: #1e293b !important;
        border-color: #334155 !important;
      }
      .ledger-row-sep {
        border-bottom-color: #334155 !important;
      }
      .ledger-label {
        color: #94a3b8 !important;
      }
      .ledger-val,
      .otp-code {
        color: #f8fafc !important;
      }
      .callout-neutral {
        background-color: #1e293b !important;
        border-color: #334155 !important;
        border-left-color: #64748b !important;
      }
      .callout-info {
        background-color: #172554 !important;
        border-color: #1e40af !important;
        border-left-color: #60a5fa !important;
      }
      .callout-success {
        background-color: #064e3b !important;
        border-color: #047857 !important;
        border-left-color: #34d399 !important;
      }
      .callout-warning {
        background-color: #451a03 !important;
        border-color: #92400e !important;
        border-left-color: #fbbf24 !important;
      }
      .callout-danger {
        background-color: #450a0a !important;
        border-color: #991b1b !important;
        border-left-color: #f87171 !important;
      }
      .callout-box .callout-text,
      .callout-box .callout-title {
        color: #f1f5f9 !important;
      }
      .tone-pill-danger {
        background-color: #450a0a !important;
        border-color: #991b1b !important;
        color: #fecaca !important;
      }
      .tone-pill-warning {
        background-color: #451a03 !important;
        border-color: #92400e !important;
        color: #fde68a !important;
      }
      .tone-pill-success {
        background-color: #064e3b !important;
        border-color: #047857 !important;
        color: #a7f3d0 !important;
      }
      .tone-pill-info {
        background-color: #172554 !important;
        border-color: #1e40af !important;
        color: #bfdbfe !important;
      }
      .tone-pill-neutral {
        background-color: #1e293b !important;
        border-color: #334155 !important;
        color: #e2e8f0 !important;
      }
      .cta-btn {
        border: 1px solid #334155 !important;
      }
      .footer-pad {
        background-color: #0b1120 !important;
        border-top-color: #1f2937 !important;
        color: #94a3b8 !important;
      }
      .footer-heading {
        color: #cbd5e1 !important;
      }
      .footer-copy {
        color: #64748b !important;
      }
    }
    [data-ogsc] .email-body,
    [data-ogsc] .outer-wrap {
      background-color: #090d16 !important;
      color: #e2e8f0 !important;
    }
    [data-ogsc] .card-wrap {
      background-color: #111827 !important;
      border-color: #1f2937 !important;
    }
    [data-ogsc] .body-pad {
      background-color: #111827 !important;
      color: #e2e8f0 !important;
    }
    [data-ogsc] .ledger-box,
    [data-ogsc] .otp-box {
      background-color: #1e293b !important;
      border-color: #334155 !important;
    }
    [data-ogsc] .ledger-val,
    [data-ogsc] .otp-code {
      color: #f8fafc !important;
    }
    [data-ogsc] .footer-pad {
      background-color: #0b1120 !important;
      border-top-color: #1f2937 !important;
    }
  </style>
</head>
<body class="email-body" style="margin: 0; padding: 0; background-color: #f4f5f7; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased; color: #1e293b;">
  %s
  <!-- Outer Table Container -->
  <table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" class="outer-wrap" style="background-color: #f4f5f7; padding: 24px 12px; margin: 0; width: 100%%;">
    <tr>
      <td align="center" style="padding: 0;">
        <!-- Main Card Container -->
        <table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" class="card-wrap" style="max-width: 580px; width: 100%%; margin: 0 auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 2px 12px rgba(15, 23, 42, 0.05);">
          
          <!-- Executive Slate Header -->
          <tr>
            <td class="header-pad" style="background-color: #0f172a; padding: 26px 32px; border-bottom: 1px solid #1e293b;">
              <table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="padding-bottom: 18px; border-bottom: 1px solid #1e293b;">
                    <table role="presentation" border="0" cellpadding="0" cellspacing="0">
                      <tr>
                        `+BuildEmailHeaderBrandCell()+`
                        <td class="brand-tagline-cell" style="vertical-align: middle; padding-left: 12px;">
                          <span class="brand-tagline" style="font-size: 11px; color: #94a3b8; font-weight: 500; letter-spacing: 0.02em; border-left: 1px solid #334155; padding-left: 12px; line-height: 1.3; display: inline-block;">Platform Katalog Digital</span>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding-top: 18px;">
                    <h1 class="title-text" style="margin: 0 0 6px 0; font-size: 20px; font-weight: 700; color: #ffffff; line-height: 1.35; letter-spacing: -0.015em;">%s</h1>
                    %s
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Content Body -->
          <tr>
            <td class="body-pad" style="padding: 28px 32px 26px 32px; font-size: 14px; line-height: 1.65; color: #334155;">
              %s
              %s
              %s
            </td>
          </tr>

          <!-- Footer Security & Disclaimers -->
          <tr>
            <td class="footer-pad" style="background-color: #f8fafc; padding: 20px 32px; border-top: 1px solid #e2e8f0; font-size: 11.5px; color: #64748b; line-height: 1.6;">
              <table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <p class="footer-heading" style="margin: 0 0 4px 0; font-weight: 700; color: #475569;">%s</p>
                    <p style="margin: 0 0 8px 0;">Email ini dikirimkan secara otomatis terkait aktivitas akun, transaksi, atau layanan dukungan Anda. Mohon tidak membalas email ini secara langsung.</p>
                    <p class="footer-copy" style="margin: 0; font-size: 11px; color: #94a3b8;">%s</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`, html.EscapeString(title), preheaderBlock, html.EscapeString(title), subtitleBlock, pillBlock, mainContent, ctaHTML, html.EscapeString(noticeHeading), copyrightLine)
}

// BuildBannedEmail creates a high-end corporate compliance notice when a single store catalog is permanently banned.
func BuildBannedEmail(storeTitle, reasonLabel, adminNotes, reportNumber, userEmail string) (subject string, bodyHTML string) {
	subject = fmt.Sprintf("[Catavor Kepatuhan] Keputusan Penonaktifan Permanen Profil Katalog '%s' - #%s", storeTitle, reportNumber)
	title := "Penonaktifan Permanen Profil Katalog"
	subtitle := fmt.Sprintf("Surat Keputusan Resmi Tim Kepatuhan & Keamanan #%s", reportNumber)

	banRows := []emailLedgerRow{
		{Label: "Nomor Berkas", ValueHTML: "#" + html.EscapeString(reportNumber), Monospace: true},
		{Label: "Nama Katalog", ValueHTML: html.EscapeString(storeTitle)},
		{Label: "Kategori Pelanggaran", ValueHTML: html.EscapeString(reasonLabel), ValueColor: "#b91c1c"},
	}
	if cleanReason := strings.TrimSpace(adminNotes); cleanReason != "" {
		banRows = append(banRows, emailLedgerRow{Label: "Alasan Resmi", ValueHTML: fmt.Sprintf(`<em>"%s"</em>`, html.EscapeString(cleanReason))})
	}
	banRows = append(banRows, emailLedgerRow{Label: "Status", ValueHTML: "DIBLOKIR PERMANEN (BANNED)", ValueColor: "#be123c"})

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo Rekan Pengelola <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Berdasarkan peninjauan menyeluruh dan audit kepatuhan atas laporan nomor <strong>#%s</strong>, Tim Kepatuhan Catavor memutuskan untuk <strong>menonaktifkan secara permanen</strong> profil katalog di bawah ini:</p>

	%s

	%s

	<p style="margin: 0 0 10px 0; font-size: 12.5px; color: #475569;">Nama slug katalog ini dikunci secara permanen dan tidak dapat digunakan kembali demi menjaga integritas ekosistem komunitas. Untuk mengajukan keberatan resmi atau klarifikasi, kirimkan nomor berkas Anda ke <strong>hello@catavor.com</strong> atau buka halaman rincian di Portal Katalog.</p>
	`,
		html.EscapeString(storeTitle),
		html.EscapeString(reportNumber),
		buildEmailLedgerCard(banRows),
		buildEmailCalloutBox("warning", "Dampak pada Akun & Pembuatan Katalog Baru", fmt.Sprintf(
			`Sanksi penonaktifan permanen berlaku pada profil katalog <strong>"%s"</strong>. Katalog aktif Anda yang lain (bila ada) tetap dapat diakses, namun <strong>pembuatan katalog baru pada akun %s diblokir</strong> selama akun tercatat memiliki katalog yang diblokir permanen.`,
			html.EscapeString(storeTitle),
			html.EscapeString(userEmail),
		)),
	)

	bodyHTML = wrapEmailLayout("KEPUTUSAN KEPATUHAN", "#be123c", title, subtitle, mainContent, "Lihat Rincian di Portal Katalog", "/catalogs")
	return
}

// BuildSuspendedEmail creates an urgent notification when a store catalog is temporarily suspended.
func BuildSuspendedEmail(storeTitle, reasonLabel, adminNotes, reportNumber, storeSlug string) (subject string, bodyHTML string) {
	subject = fmt.Sprintf("[Catavor Kepatuhan] Pemberitahuan Penangguhan Operasional Katalog '%s' - #%s", storeTitle, reportNumber)
	title := "Penangguhan Operasional Profil Katalog"
	subtitle := fmt.Sprintf("Tindakan Penonaktifan Sementara Laporan Kepatuhan #%s", reportNumber)

	appealURL := fmt.Sprintf("/%s/admin/help", storeSlug)

	suspRows := []emailLedgerRow{
		{Label: "Nomor Berkas", ValueHTML: "#" + html.EscapeString(reportNumber), Monospace: true},
		{Label: "Nama Katalog", ValueHTML: html.EscapeString(storeTitle)},
		{Label: "Kategori Pelanggaran", ValueHTML: html.EscapeString(reasonLabel), ValueColor: "#b45309"},
	}
	if cleanReason := strings.TrimSpace(adminNotes); cleanReason != "" {
		suspRows = append(suspRows, emailLedgerRow{Label: "Alasan Resmi", ValueHTML: fmt.Sprintf(`<em>"%s"</em>`, html.EscapeString(cleanReason))})
	}
	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo Pengelola Katalog <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Kami menginformasikan bahwa profil katalog Anda saat ini sedang <strong>dinonaktifkan sementara (Suspended)</strong> oleh Tim Kepatuhan Catavor guna menindaklanjuti laporan nomor <strong>#%s</strong>.</p>

	%s

	<p style="margin: 0 0 8px 0; font-weight: 700; font-size: 13px;">Batasan yang berlaku selama penangguhan sementara:</p>
	<ul style="margin: 0 0 16px 0; padding-left: 18px; font-size: 12.5px; color: #475569; line-height: 1.65;">
		<li style="margin-bottom: 6px;">Etalase publik Anda dinonaktifkan sementara dari akses publik &amp; mesin pencari.</li>
		<li style="margin-bottom: 6px;">Seluruh data item dan informasi katalog Anda <strong>tetap tersimpan aman</strong> di sistem.</li>
		<li style="margin-bottom: 6px;">Anda memiliki <strong>hak penuh untuk mengajukan banding kepatuhan</strong> resmi dengan melampirkan klarifikasi atau bukti perbaikan.</li>
	</ul>
	`,
		html.EscapeString(storeTitle),
		html.EscapeString(reportNumber),
		buildEmailLedgerCard(suspRows),
	)

	bodyHTML = wrapEmailLayout("PENANGGUHAN OPERASIONAL", "#c2410c", title, subtitle, mainContent, "Ajukan Banding Kepatuhan Resmi", appealURL)
	return
}

// BuildRestoredEmail creates a confirmation email when a catalog has been restored to active status.
func BuildRestoredEmail(storeTitle, reportNumber, storeSlug string) (subject string, bodyHTML string) {
	subject = fmt.Sprintf("[Catavor Kepatuhan] Pemulihan Operasional Profil Katalog '%s' Berhasil - #%s", storeTitle, reportNumber)
	title := "Pemulihan Operasional Profil Katalog Berhasil"
	subtitle := "Penangguhan Resmi Dicabut - Etalase Publik Telah Aktif Kembali"

	catalogURL := fmt.Sprintf("/%s/admin", storeSlug)

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo Pengelola Katalog <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Kabar baik! Berdasarkan verifikasi peninjauan dan klarifikasi kepatuhan terkait berkas <strong>#%s</strong>, penangguhan atas profil katalog Anda telah <strong>resmi dicabut</strong>.</p>

	%s
	`,
		html.EscapeString(storeTitle),
		html.EscapeString(reportNumber),
		buildEmailCalloutBox("success", "Status Katalog Anda: AKTIF & NORMAL",
			`<ul style="margin: 4px 0 0 0; padding-left: 18px; line-height: 1.65;">
				<li>Etalase katalog Anda telah kembali dapat diakses oleh publik.</li>
				<li>Seluruh fitur pengelolaan item dan operasional katalog dapat digunakan kembali sepenuhnya.</li>
				<li>Terima kasih atas komitmen Anda dalam menjaga integritas ekosistem komunitas Catavor.</li>
			</ul>`),
	)

	bodyHTML = wrapEmailLayout("PEMULIHAN SELESAI", "#059669", title, subtitle, mainContent, "Buka Dashboard Katalog Saya", catalogURL)
	return
}

// BuildWarningEmail creates an official warning notification for content policy infractions.
func BuildWarningEmail(storeTitle, targetEntityName, reasonLabel, adminNotes, reportNumber, storeSlug string) (subject string, bodyHTML string) {
	subject = fmt.Sprintf("[Catavor Kepatuhan] Peringatan Resmi Pelanggaran Konten - #%s", reportNumber)
	title := "Peringatan Resmi Kepatuhan Konten"
	subtitle := fmt.Sprintf("Surat Peringatan Penyesuaian Konten Berkas #%s", reportNumber)

	reviewURL := fmt.Sprintf("/%s/admin/items", storeSlug)

	warnRows := []emailLedgerRow{
		{Label: "Nomor Berkas", ValueHTML: "#" + html.EscapeString(reportNumber), Monospace: true},
		{Label: "Entitas", ValueHTML: html.EscapeString(targetEntityName)},
		{Label: "Kategori Pelanggaran", ValueHTML: html.EscapeString(reasonLabel), ValueColor: "#92400e"},
	}
	if cleanReason := strings.TrimSpace(adminNotes); cleanReason != "" {
		warnRows = append(warnRows, emailLedgerRow{Label: "Alasan Resmi", ValueHTML: fmt.Sprintf(`<em>"%s"</em>`, html.EscapeString(cleanReason))})
	}
	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo Pengelola <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Tim Kepatuhan Catavor telah meninjau laporan masyarakat dan menemukan indikasi ketidaksesuaian konten pada entitas: <strong>%s</strong>.</p>

	%s

	<p style="margin: 0 0 12px 0; font-size: 12.5px; color: #475569;">Peringatan ini merupakan teguran resmi pembinaan kepatuhan tanpa penonaktifan item ataupun pembekuan profil katalog. Item dan profil katalog Anda tetap aktif normal. Mohon lakukan peninjauan mandiri terhadap materi gambar, deskripsi, atau spesifikasi item terkait agar senantiasa selaras dengan Pedoman Komunitas Platform Catavor guna mencegah penjatuhan sanksi di masa mendatang.</p>
	`,
		html.EscapeString(storeTitle),
		html.EscapeString(targetEntityName),
		buildEmailLedgerCard(warnRows),
	)

	bodyHTML = wrapEmailLayout("PERINGATAN RESMI", "#a16207", title, subtitle, mainContent, "Tinjau Item di Inventaris", reviewURL)
	return
}

// BuildSupportReplyEmail creates an instant notification when Customer Support responds to a user ticket.
func BuildSupportReplyEmail(recipientName, storeTitle, ticketNumber, ticketSubject, agentName, agentMessage, storeSlug string) (subject string, bodyHTML string) {
	subject = fmt.Sprintf("[Catavor Bantuan] Tanggapan Baru pada Tiket #%s: %s", ticketNumber, ticketSubject)
	title := "Tanggapan Baru dari Tim Bantuan Platform"
	subtitle := fmt.Sprintf("Pembaruan Resmi Layanan Pelanggan untuk Tiket #%s", ticketNumber)

	ticketURL := fmt.Sprintf("/%s/admin/help?ticket=%s", storeSlug, ticketNumber)
	if storeSlug == "" {
		ticketURL = fmt.Sprintf("/admin/help?ticket=%s", ticketNumber)
	}

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Staf Tim Dukungan Pelanggan (Customer Support) Catavor telah memberikan tanggapan terbaru pada tiket bantuan kendala Anda:</p>

	%s

	%s

	<p style="margin: 0 0 10px 0; font-size: 12.5px; color: #475569;">Jika Anda membutuhkan penjelasan tambahan atau ingin melampirkan berkas bukti, silakan klik tombol di bawah ini untuk membuka dan membalas langsung di ruang tiket.</p>
	`,
		html.EscapeString(recipientName),
		buildEmailLedgerCard([]emailLedgerRow{
			{Label: "Nomor Tiket", ValueHTML: "#" + html.EscapeString(ticketNumber), Monospace: true},
			{Label: "Subjek Kendala", ValueHTML: html.EscapeString(ticketSubject)},
			{Label: "Petugas CS", ValueHTML: html.EscapeString(agentName), ValueColor: "#1d4ed8"},
		}),
		buildEmailCalloutBox("info", "Pesan Balasan CS", nl2br(html.EscapeString(agentMessage))),
	)

	bodyHTML = wrapEmailLayout("LAYANAN PELANGGAN", "#4f46e5", title, subtitle, mainContent, "Buka & Balas Tiket Bantuan", ticketURL)
	return
}

// BuildReporterReceivedEmail generates a professional confirmation email sent to the reporter acknowledging report submission
func BuildReporterReceivedEmail(reportNumber, targetType, targetName, storeTitle, reasonLabel, reportedAt string) (subject string, bodyHTML string) {
	subject = fmt.Sprintf("[Catavor Integritas] Tanda Terima Laporan #%s: %s", reportNumber, targetName)
	title := "Laporan Anda Telah Kami Terima"
	subtitle := fmt.Sprintf("Tiket Peninjauan Tim Integritas Komunitas #%s", reportNumber)

	targetTypeLabel := "Item Katalog"
	if targetType == "catalog" {
		targetTypeLabel = "Profil Katalog"
	}

	entityContext := html.EscapeString(targetName)
	if targetType == "item" && storeTitle != "" && storeTitle != targetName {
		entityContext = fmt.Sprintf("%s (pada katalog <em>%s</em>)", html.EscapeString(targetName), html.EscapeString(storeTitle))
	}

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo Pengguna Komunitas Catavor,</p>
	<p style="margin: 0 0 16px 0;">Terima kasih telah meluangkan waktu untuk menyampaikan laporan. Laporan Anda telah berhasil dicatat dalam sistem integritas dan kepatuhan Catavor dengan rincian berikut:</p>

	%s

	%s

	<p style="margin: 0 0 10px 0; font-size: 12.5px; color: #475569; line-height: 1.6;">
		Tim Trust &amp; Safety Catavor akan segera meneliti laporan ini secara objektif dalam waktu <strong>1x24 jam kerja</strong>. Anda akan menerima email pembaruan resmi ketika status pemeriksaan telah ditetapkan.
	</p>
	`,
		buildEmailLedgerCard([]emailLedgerRow{
			{Label: "Nomor Tiket", ValueHTML: "#" + html.EscapeString(reportNumber), Monospace: true},
			{Label: "Objek Terlapor", ValueHTML: fmt.Sprintf(`%s <span style="font-size: 11px; color: #64748b; font-weight: 400;">(%s)</span>`, entityContext, targetTypeLabel)},
			{Label: "Dugaan Pelanggaran", ValueHTML: html.EscapeString(reasonLabel), ValueColor: "#b91c1c"},
			{Label: "Waktu Laporan", ValueHTML: html.EscapeString(reportedAt)},
			{Label: "Status Tiket", ValueHTML: "Sedang Dalam Antrean Peninjauan", ValueColor: "#1d4ed8"},
		}),
		buildEmailCalloutBox("success", "Jaminan Perlindungan Privasi Pelapor",
			"Identitas dan alamat email Anda sepenuhnya dirahasiakan oleh sistem. Kami tidak akan pernah membagikan data pribadi Anda kepada pihak yang dilaporkan."),
	)

	statusHelpURL := fmt.Sprintf("/?ref=%s#bantuan", url.QueryEscape(reportNumber))
	bodyHTML = wrapEmailLayout("TANDA TERIMA LAPORAN", "#0284c7", title, subtitle, mainContent, "Lihat Panduan & Status Laporan", statusHelpURL)
	return
}

// BuildReporterOutcomeEmail generates an update email sent to the reporter once moderation action is finalized
func BuildReporterOutcomeEmail(reportNumber, targetType, targetName, storeTitle, reasonLabel, actionTaken string) (subject string, bodyHTML string) {
	isEnforced := actionTaken == "item_banned" || actionTaken == "item_hidden" || actionTaken == "item_locked" || actionTaken == "item_needs_fix" || actionTaken == "catalog_suspended" || actionTaken == "catalog_banned" || actionTaken == "warning_issued" || actionTaken == "action_taken" || actionTaken == "banned" || actionTaken == "item_restored" || actionTaken == "restored"

	targetTypeLabel := "item"
	if targetType == "catalog" {
		targetTypeLabel = "katalog"
	}

	entityName := html.EscapeString(targetName)
	if targetType == "item" && storeTitle != "" && storeTitle != targetName {
		entityName = fmt.Sprintf("%s (pada katalog <em>%s</em>)", html.EscapeString(targetName), html.EscapeString(storeTitle))
	}

	if isEnforced {
		subject = fmt.Sprintf("[Catavor Integritas] Pembaruan Laporan #%s: Tindakan Telah Diambil", reportNumber)
		title := "Tindakan Penegakan Telah Diberlakukan"
		subtitle := fmt.Sprintf("Pemberitahuan Resmi atas Laporan Komunitas #%s", reportNumber)

		actionDesc := "tindakan moderasi dan penataan konten telah diberlakukan"
		if actionTaken == "item_banned" {
			actionDesc = "item terkait telah diblokir secara permanen dan dihapus dari peredaran katalog"
		} else if actionTaken == "item_hidden" || actionTaken == "item_locked" {
			actionDesc = "item terkait telah dinonaktifkan dan dikunci dari katalog publik"
		} else if actionTaken == "item_needs_fix" {
			actionDesc = "item terkait telah dinonaktifkan sementara dari etalase publik untuk proses perbaikan kepatuhan"
		} else if actionTaken == "catalog_suspended" {
			actionDesc = "profil katalog terkait telah dinonaktifkan sementara hingga proses kepatuhan diselesaikan"
		} else if actionTaken == "catalog_banned" || actionTaken == "banned" {
			actionDesc = "akses profil katalog terkait telah dinonaktifkan secara permanen dari ekosistem Catavor"
		} else if actionTaken == "warning_issued" {
			actionDesc = "surat peringatan kepatuhan resmi telah diterbitkan kepada pihak pengelola katalog"
		} else if actionTaken == "item_restored" || actionTaken == "restored" {
			actionDesc = "entitas terlapor telah ditinjau ulang dan dipulihkan kembali ke status aktif"
		}

		mainContent := fmt.Sprintf(`
		<p style="margin: 0 0 14px 0;">Halo Pengguna Komunitas Catavor,</p>
		<p style="margin: 0 0 16px 0;">Kami ingin menyampaikan kabar terbaru mengenai laporan Anda terhadap %s <strong>%s</strong> dengan nomor tiket <strong>#%s</strong>.</p>

		%s

		%s

		<p style="margin: 0 0 10px 0; font-size: 12.5px; color: #334155; line-height: 1.6;">
			Kami mengucapkan terima kasih yang sebesar-besarnya atas kepedulian Anda. Partisipasi Anda sangat berharga dalam menjaga ekosistem informasi dan interaksi di Catavor tetap aman, jujur, dan tepercaya bagi seluruh masyarakat.
		</p>
		`,
			targetTypeLabel,
			entityName,
			html.EscapeString(reportNumber),
			buildEmailCalloutBox("success", "Hasil Peninjauan Tim Kepatuhan", fmt.Sprintf(
				"Setelah melalui pemeriksaan bukti dan investigasi menyeluruh, laporan Anda <strong>terbukti melanggar Pedoman Komunitas Catavor</strong>. Saat ini, <strong>%s</strong>.",
				actionDesc,
			)),
			buildEmailLedgerCard([]emailLedgerRow{
				{Label: "Nomor Tiket", ValueHTML: "#" + html.EscapeString(reportNumber), Monospace: true},
				{Label: "Kategori Laporan", ValueHTML: html.EscapeString(reasonLabel)},
				{Label: "Status Akhir", ValueHTML: "Selesai - Sanksi Telah Diberlakukan", ValueColor: "#047857"},
			}),
		)

		statusOutcomeURL := fmt.Sprintf("/?ref=%s", url.QueryEscape(reportNumber))
		bodyHTML = wrapEmailLayout("TINDAKAN DIAMBIL", "#059669", title, subtitle, mainContent, "Kunjungi Portal Catavor", statusOutcomeURL)
		return
	}

	// Skenario B: Selesai Tanpa Sanksi / Tidak Ditemukan Pelanggaran / Otomatis Ditutup
	subject = fmt.Sprintf("[Catavor Integritas] Pembaruan Laporan #%s: Hasil Peninjauan Selesai", reportNumber)
	title := "Hasil Peninjauan Laporan Komunitas"
	subtitle := fmt.Sprintf("Pemberitahuan Resmi atas Laporan Komunitas #%s", reportNumber)

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo Pengguna Komunitas Catavor,</p>
	<p style="margin: 0 0 16px 0;">Kami telah menyelesaikan peninjauan menyeluruh terhadap laporan Anda terkait %s <strong>%s</strong> (Tiket <strong>#%s</strong>).</p>

	%s

	%s

	<p style="margin: 0 0 10px 0; font-size: 12.5px; color: #334155; line-height: 1.6;">
		Meskipun tidak ada penindakan langsung yang diambil saat ini, laporan Anda tetap dicatat dalam basis data sistem kepatuhan kami sebagai bahan pemantauan berkala. Terima kasih atas partisipasi aktif Anda dalam menjaga kualitas dan keamanan komunitas Catavor.
	</p>
	`,
		targetTypeLabel,
		entityName,
		html.EscapeString(reportNumber),
		buildEmailCalloutBox("neutral", "Catatan Peninjauan",
			"Berdasarkan bukti yang tersedia dan hasil audit kepatuhan, laporan Anda telah ditinjau dan diselesaikan tanpa penerapan sanksi administratif langsung terhadap konten atau profil terlapor karena tidak ditemukan bukti pelanggaran yang cukup, atau telah diselaraskan oleh sistem otomatis integritas platform."),
		buildEmailLedgerCard([]emailLedgerRow{
			{Label: "Nomor Tiket", ValueHTML: "#" + html.EscapeString(reportNumber), Monospace: true},
			{Label: "Kategori Laporan", ValueHTML: html.EscapeString(reasonLabel)},
			{Label: "Status Tiket", ValueHTML: "Selesai - Tanpa Sanksi Administratif", ValueColor: "#475569"},
		}),
	)

	statusDismissedURL := fmt.Sprintf("/?ref=%s", url.QueryEscape(reportNumber))
	bodyHTML = wrapEmailLayout("HASIL PENINJAUAN", "#475569", title, subtitle, mainContent, "Kunjungi Portal Catavor", statusDismissedURL)
	return
}

// BuildItemNeedsFixEmail creates an official notification when an item requires remediation by the merchant.
func BuildItemNeedsFixEmail(storeTitle, targetEntityName, itemTypeLabel, reasonLabel, adminNotes, reportNumber, storeSlug string) (subject string, bodyHTML string) {
	subject = fmt.Sprintf("[Catavor Kepatuhan] Perlu Perbaikan: Item Katalog '%s' Memerlukan Penyesuaian (#%s)", targetEntityName, reportNumber)
	title := "Item Katalog Memerlukan Penyesuaian Informasi"
	subtitle := fmt.Sprintf("Pemberitahuan Resmi Penyesuaian Item Berkas #%s", reportNumber)

	baseURL := getAppBaseURL()
	itemsURL := fmt.Sprintf("%s/%s/admin/items", baseURL, storeSlug)
	if storeSlug == "" {
		itemsURL = fmt.Sprintf("%s/admin/items", baseURL)
	}

	rows := []emailLedgerRow{
		{Label: "Nama Item", ValueHTML: html.EscapeString(targetEntityName)},
	}
	if itemTypeLabel != "" {
		rows = append(rows, emailLedgerRow{Label: "Tipe Katalog", ValueHTML: html.EscapeString(itemTypeLabel)})
	}
	rows = append(rows,
		emailLedgerRow{Label: "Kategori Dugaan", ValueHTML: html.EscapeString(reasonLabel), ValueColor: "#92400e"},
		emailLedgerRow{Label: "Arahan Moderator", ValueHTML: fmt.Sprintf(`<em>"%s"</em>`, html.EscapeString(adminNotes))},
	)

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo Pengelola <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Berdasarkan peninjauan Tim Kepatuhan Catavor terhadap laporan masyarakat, item katalog Anda berikut ini telah <strong>dinonaktifkan sementara dari akses publik</strong> dan memerlukan perbaikan informasi:</p>

	%s

	%s
	`,
		html.EscapeString(storeTitle),
		buildEmailLedgerCard(rows),
		buildEmailCalloutBox("warning", "Langkah Penyelesaian & Opsi Anda",
			`<ol style="margin: 4px 0 0 0; padding-left: 18px; line-height: 1.65;">
				<li style="margin-bottom: 4px;"><strong>Edit &amp; Ajukan Ulang</strong>: Buka menu Inventaris, perbaiki foto/deskripsi/spesifikasi sesuai arahan di atas, lalu tekan <em>Simpan &amp; Ajukan Tinjauan Ulang</em>.</li>
				<li style="margin-bottom: 4px;"><strong>Hapus Item</strong>: Jika Anda tidak berniat menampilkan item ini lagi, Anda dapat langsung menghapusnya.</li>
				<li><strong>Batas Waktu</strong>: Anda memiliki waktu <strong>30 hari</strong> untuk melakukan perbaikan sebelum item dibersihkan otomatis oleh sistem.</li>
			</ol>`),
	)

	bodyHTML = wrapEmailLayout("PERLU PERBAIKAN", "#d97706", title, subtitle, mainContent, "Perbaiki Item Sekarang", itemsURL)
	return
}

// BuildItemLockedEmail creates an official notification when an item is locked due to hard policy / prohibited commodity violation.
func BuildItemLockedEmail(storeTitle, targetEntityName, itemTypeLabel, reasonLabel, adminNotes, reportNumber, storeSlug string) (subject string, bodyHTML string) {
	subject = fmt.Sprintf("[Catavor Kepatuhan] Penonaktifan & Penguncian Item Katalog - '%s' (#%s)", targetEntityName, reportNumber)
	title := "Item Katalog Dinonaktifkan & Terkunci"
	subtitle := fmt.Sprintf("Pemberitahuan Resmi Penguncian Item Berkas #%s", reportNumber)

	baseURL := getAppBaseURL()
	helpURL := fmt.Sprintf("%s/%s/admin/help", baseURL, storeSlug)
	if storeSlug == "" {
		helpURL = fmt.Sprintf("%s/admin/help", baseURL)
	}

	rows := []emailLedgerRow{
		{Label: "Nama Item", ValueHTML: html.EscapeString(targetEntityName)},
	}
	if itemTypeLabel != "" {
		rows = append(rows, emailLedgerRow{Label: "Tipe Katalog", ValueHTML: html.EscapeString(itemTypeLabel)})
	}
	rows = append(rows,
		emailLedgerRow{Label: "Kategori Pelanggaran", ValueHTML: html.EscapeString(reasonLabel), ValueColor: "#b91c1c"},
		emailLedgerRow{Label: "Alasan Moderator", ValueHTML: fmt.Sprintf(`<em>"%s"</em>`, html.EscapeString(adminNotes))},
	)

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo Pengelola <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Item katalog Anda berikut ini telah <strong>dinonaktifkan dan dikunci</strong> oleh Tim Kepatuhan Catavor sehubungan dengan indikasi pelanggaran kebijakan komoditas atau standar integritas komunitas:</p>

	%s

	%s
	`,
		html.EscapeString(storeTitle),
		buildEmailLedgerCard(rows),
		buildEmailCalloutBox("danger", "Status Item & Opsi Penyelesaian",
			`<ol style="margin: 4px 0 0 0; padding-left: 18px; line-height: 1.65;">
				<li style="margin-bottom: 4px;"><strong>Fitur Edit Dinonaktifkan</strong>: Pengeditan item dikunci untuk mencegah peredaran materi yang melanggar.</li>
				<li style="margin-bottom: 4px;"><strong>Hak Banding Resmi (Right to Appeal)</strong>: Jika Anda memiliki dokumen keabsahan resmi (sertifikat keaslian merek, izin edar resmi, dsb.) atau terjadi kekeliruan deteksi, Anda berhak mengajukan klarifikasi banding.</li>
				<li><strong>Hapus Item</strong>: Anda dapat menghapus item dari daftar inventaris untuk menjaga skor kepatuhan profil katalog.</li>
			</ol>`),
	)

	bodyHTML = wrapEmailLayout("ITEM DIKUNCI", "#dc2626", title, subtitle, mainContent, "Ajukan Banding Kepatuhan", helpURL)
	return
}

// BuildItemApprovedEmail creates an official notification when a remediated item is re-approved by moderation.
func BuildItemApprovedEmail(storeTitle, targetEntityName, reportNumber, storeSlug string) (subject string, bodyHTML string) {
	subject = fmt.Sprintf("[Catavor Kepatuhan] Perbaikan Disetujui: Item '%s' Telah Aktif Kembali (#%s)", targetEntityName, reportNumber)
	title := "Perbaikan Item Telah Disetujui"
	subtitle := fmt.Sprintf("Pemberitahuan Pemulihan Item Berkas #%s", reportNumber)

	catalogURL := fmt.Sprintf("/%s", storeSlug)
	if storeSlug == "" {
		catalogURL = "/"
	}

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo Pengelola <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Kabar baik! Tim Kepatuhan Catavor telah meninjau perbaikan yang Anda ajukan pada item <strong>%s</strong>. Perubahan Anda telah memenuhi standar komunitas dan item telah <strong>diaktifkan kembali di etalase katalog publik</strong>.</p>

	%s
	`,
		html.EscapeString(storeTitle),
		html.EscapeString(targetEntityName),
		buildEmailCalloutBox("success", "Status Saat Ini", fmt.Sprintf(
			"Item Anda kini sudah aktif kembali dan dapat diakses serta dicari oleh publik melalui tautan katalog digital Anda. Berkas peninjauan #%s telah ditutup.",
			html.EscapeString(reportNumber),
		)),
	)

	bodyHTML = wrapEmailLayout("PERBAIKAN DISETUJUI", "#16a34a", title, subtitle, mainContent, "Lihat Item di Katalog", catalogURL)
	return
}

// BuildItemTakedownEmail creates an official notification when an item is taken down/hidden by moderation (backward compatibility).
func BuildItemTakedownEmail(storeTitle, targetEntityName, reasonLabel, adminNotes, reportNumber, storeSlug string) (subject string, bodyHTML string) {
	return BuildItemLockedEmail(storeTitle, targetEntityName, "", reasonLabel, adminNotes, reportNumber, storeSlug)
}

// BuildItemBannedEmail creates an official compliance decision notification when an item is permanently banned and removed from catalog.
func BuildItemBannedEmail(storeTitle, targetEntityName, itemTypeLabel, reasonLabel, adminNotes, reportNumber, storeSlug string) (subject string, bodyHTML string) {
	subject = fmt.Sprintf("[Catavor Kepatuhan] Pemblokiran Permanen Item Katalog - '%s' (#%s)", targetEntityName, reportNumber)
	title := "Item Katalog Diblokir Permanen & Dihapus"
	subtitle := fmt.Sprintf("Berita Acara Penegakan Kepatuhan Berkas #%s (Keputusan Final)", reportNumber)

	rows := []emailLedgerRow{
		{Label: "Nama Item", ValueHTML: html.EscapeString(targetEntityName)},
	}
	if itemTypeLabel != "" {
		rows = append(rows, emailLedgerRow{Label: "Tipe Item", ValueHTML: html.EscapeString(itemTypeLabel)})
	}
	rows = append(rows,
		emailLedgerRow{Label: "Kategori Pelanggaran", ValueHTML: html.EscapeString(reasonLabel), ValueColor: "#b91c1c"},
		emailLedgerRow{Label: "Catatan Peninjau", ValueHTML: fmt.Sprintf(`<em>"%s"</em>`, html.EscapeString(adminNotes))},
	)

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo Pengelola <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Item katalog Anda berikut ini telah <strong>diblokir secara permanen dan dihapus seketika</strong> dari profil katalog Anda oleh Tim Kepatuhan Catavor sehubungan dengan pelanggaran fatal pedoman platform / regulasi komoditas terlarang:</p>

	%s

	%s
	`,
		html.EscapeString(storeTitle),
		buildEmailLedgerCard(rows),
		buildEmailCalloutBox("danger", "Konsekuensi Penegakan Kepatuhan",
			`<ol style="margin: 4px 0 0 0; padding-left: 18px; line-height: 1.65;">
				<li style="margin-bottom: 4px;"><strong>Penghapusan Item</strong>: Item telah dihapus dari etalase inventaris katalog Anda dan tidak dapat diakses publik. Profil katalog Anda tetap beroperasi normal untuk item lainnya.</li>
				<li style="margin-bottom: 4px;"><strong>Pemulihan Kuota &amp; Storage</strong>: Beban kuota item aktif dan kapasitas storage pada akun katalog Anda telah langsung dibebaskan kembali (0 byte terhitung).</li>
				<li style="margin-bottom: 4px;"><strong>Keputusan Bersifat Final</strong>: Sesuai Kebijakan Platform dan UU ITE, sanksi pemblokiran atas pelanggaran komoditas terlarang bersifat tetap dan tidak tersedia opsi sanggahan banding.</li>
				<li><strong>Retensi Bukti Hukum</strong>: Data arsip digital disimpan secara pasif di brankas bukti hukum platform selama 90 hari untuk pemenuhan kepatuhan perundang-undangan (PP 71/2019) sebelum pemusnahan total.</li>
			</ol>`),
	)

	bodyHTML = wrapEmailLayout("BANNED PERMANEN", "#b91c1c", title, subtitle, mainContent, "", "")
	return
}

// BuildItemRetentionReminderEmail creates an H-7 deadline warning before automated soft-deletion.
func BuildItemRetentionReminderEmail(storeTitle, targetEntityName, reportNumber, storeSlug string, remainingDays int) (subject string, bodyHTML string) {
	subject = fmt.Sprintf("[Catavor Kepatuhan] Peringatan: Item '%s' Akan Dihapus Otomatis dalam %d Hari (#%s)", targetEntityName, remainingDays, reportNumber)
	title := fmt.Sprintf("Peringatan Batas Waktu: Item Dihapus dalam %d Hari", remainingDays)
	subtitle := fmt.Sprintf("Masa Retensi Item Pelanggaran Berkas #%s Segera Berakhir", reportNumber)

	baseURL := getAppBaseURL()
	helpURL := fmt.Sprintf("%s/%s/admin/help", baseURL, storeSlug)
	if storeSlug == "" {
		helpURL = fmt.Sprintf("%s/admin/help", baseURL)
	}

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo Pengelola <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Kami mengingatkan kembali bahwa item <strong>%s</strong> yang dinonaktifkan oleh Tim Kepatuhan Catavor akan <strong>dihapus secara otomatis oleh sistem dalam waktu %d hari ke depan</strong>.</p>

	%s

	<p style="margin: 0 0 10px 0; font-size: 12px; color: #64748b;">Apabila Anda memang tidak berniat menampilkan item ini lagi, Anda dapat mengabaikan email ini dan sistem akan membersihkan item dari katalog Anda secara tertib.</p>
	`,
		html.EscapeString(storeTitle),
		html.EscapeString(targetEntityName),
		remainingDays,
		buildEmailCalloutBox("warning", "Perhatian",
			"Jika item ini masih memerlukan peninjauan kembali atau Anda telah melengkapi berkas legalitas, mohon segera ajukan klarifikasi melalui formulir Tiket Bantuan sebelum batas waktu retensi berakhir."),
	)

	bodyHTML = wrapEmailLayout("PENGINGAT BATAS WAKTU", "#d97706", title, subtitle, mainContent, "Buka Pusat Bantuan CS", helpURL)
	return
}

// BuildItemRetentionSoftDeletedEmail notifies merchant that the item has been auto-purged from inventory.
func BuildItemRetentionSoftDeletedEmail(storeTitle, targetEntityName, reportNumber, storeSlug string) (subject string, bodyHTML string) {
	subject = fmt.Sprintf("[Catavor Kepatuhan] Pemberitahuan: Item '%s' Telah Otomatis Dibersihkan dari Katalog (#%s)", targetEntityName, reportNumber)
	title := "Item Otomatis Dibersihkan dari Katalog"
	subtitle := fmt.Sprintf("Penyelesaian Masa Retensi Item Kepatuhan Berkas #%s", reportNumber)

	baseURL := getAppBaseURL()
	itemsURL := fmt.Sprintf("%s/%s/admin/items", baseURL, storeSlug)
	if storeSlug == "" {
		itemsURL = fmt.Sprintf("%s/admin/items", baseURL)
	}

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo Pengelola <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Item <strong>%s</strong> telah resmi <strong>dibersihkan dari inventaris katalog digital Anda</strong> oleh sistem otomatisasi Catavor karena telah melewati masa retensi 30 hari tanpa klarifikasi.</p>

	%s
	`,
		html.EscapeString(storeTitle),
		html.EscapeString(targetEntityName),
		buildEmailCalloutBox("neutral", "Informasi Pengelolaan", fmt.Sprintf(
			"Item tersebut kini telah dibersihkan dari daftar inventaris aktif Anda sehingga kuota item katalog Anda tetap optimal. Berkas nomor <strong>#%s</strong> telah ditutup secara permanen.",
			html.EscapeString(reportNumber),
		)),
	)

	bodyHTML = wrapEmailLayout("PEMBERSIHAN SISTEM", "#475569", title, subtitle, mainContent, "Lihat Inventaris Katalog", itemsURL)
	return
}

func nl2br(text string) string {
	return strings.ReplaceAll(text, "\n", "<br>")
}

// BuildPasswordChangedSecurityEmail creates a transactional security alert when an account's password is created or updated.
func BuildPasswordChangedSecurityEmail(userName, userEmail, deviceName, ipAddress string) (subject string, bodyHTML string) {
	subject = "[Catavor Keamanan] Kata Sandi Akun Anda Telah Berhasil Diperbarui"
	title := "Kata Sandi Akun Anda Berhasil Diperbarui"
	subtitle := "Pemberitahuan resmi aktivitas keamanan kredensial akun pengelola Catavor"

	timeStr := FormatIndonesianDateTime(time.Now().UTC(), DefaultStoreTimezone)

	if deviceName == "" {
		deviceName = "Peramban Web / Tidak Diketahui"
	}
	if ipAddress == "" {
		ipAddress = "127.0.0.1"
	}

	secureAccountURL := fmt.Sprintf("/login?action=forgot_password&email=%s", url.QueryEscape(userEmail))

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Kata sandi untuk akun Catavor Anda (<strong>%s</strong>) baru saja berhasil <strong>disetel atau diperbarui</strong>.</p>

	%s

	%s

	<p style="margin: 0 0 10px 0; font-size: 12px; color: #64748b;">Seluruh sesi login lama pada perangkat lain telah otomatis dicabut demi menjaga keamanan data katalog dan transaksi katalog Anda.</p>
	`,
		html.EscapeString(userName),
		html.EscapeString(userEmail),
		buildEmailLedgerCard([]emailLedgerRow{
			{Label: "Waktu Perubahan", ValueHTML: timeStr},
			{Label: "Perangkat / Peramban", ValueHTML: html.EscapeString(deviceName)},
			{Label: "Alamat IP", ValueHTML: html.EscapeString(ipAddress), Monospace: true},
		}),
		buildEmailCalloutBox("danger", "Bukan Anda yang melakukan perubahan ini?",
			"Jika Anda tidak merasa mengganti kata sandi atau menyetel kata sandi ini, akun Anda mungkin telah diakses oleh pihak yang tidak bertanggung jawab. Segera amankan akun Anda sekarang juga dengan mereset kata sandi melalui tombol di bawah."),
	)

	bodyHTML = wrapEmailLayout("KEAMANAN KREDENSIAL", "#dc2626", title, subtitle, mainContent, "Amankan Akun Saya", secureAccountURL)
	return
}

// BuildNewDeviceLoginSecurityEmail creates a transactional security alert when an account logs in from an unrecognized device or browser.
func BuildNewDeviceLoginSecurityEmail(userName, userEmail, deviceName, ipAddress string) (subject string, bodyHTML string) {
	subject = "[Catavor Keamanan] Login Baru Terdeteksi pada Akun Anda"
	title := "Aktivitas Login Baru Terdeteksi"
	subtitle := "Sistem mendeteksi sesi masuk dari peramban atau perangkat baru"

	timeStr := FormatIndonesianDateTime(time.Now().UTC(), DefaultStoreTimezone)

	if deviceName == "" {
		deviceName = "Peramban Web / Tidak Diketahui"
	}
	if ipAddress == "" {
		ipAddress = "127.0.0.1"
	}

	adminSettingsURL := "/admin?tab=settings"

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Akun Catavor Anda (<strong>%s</strong>) baru saja digunakan untuk masuk dari <strong>perangkat atau peramban yang belum pernah tercatat sebelumnya</strong>.</p>

	%s

	%s
	`,
		html.EscapeString(userName),
		html.EscapeString(userEmail),
		buildEmailLedgerCard([]emailLedgerRow{
			{Label: "Waktu Masuk", ValueHTML: timeStr},
			{Label: "Perangkat / Peramban", ValueHTML: html.EscapeString(deviceName)},
			{Label: "Alamat IP", ValueHTML: html.EscapeString(ipAddress), Monospace: true},
		}),
		buildEmailCalloutBox("info", "Apakah ini Anda?",
			"Jika aktivitas ini dilakukan oleh Anda, Anda dapat mengabaikan email ini dengan tenang.<br>Jika Anda <strong>tidak merasa melakukan login ini</strong>, segera periksa pengaturan akun Anda dan ganti kata sandi demi keamanan katalog Anda."),
	)

	bodyHTML = wrapEmailLayout("LOGIN PERANGKAT BARU", "#2563eb", title, subtitle, mainContent, "Periksa Keamanan Akun", adminSettingsURL)
	return
}

func subscriptionStoreAdminURL(storeSlug string) string {
	cleaned := strings.Trim(strings.TrimSpace(storeSlug), "/")
	if cleaned == "" {
		return "/admin?tab=subscription"
	}
	return fmt.Sprintf("/%s/admin?tab=subscription", url.PathEscape(cleaned))
}

// BuildSubscriptionDowngradeScheduledEmail creates an official email notification when a merchant schedules a plan transition.
func BuildSubscriptionDowngradeScheduledEmail(storeTitle, targetPlanName, targetPlanPrice, effectiveDateStr, storeSlug string) (subject string, bodyHTML string) {
	subject = fmt.Sprintf("[Catavor Tagihan] Jadwal Perubahan Paket ke %s untuk Toko '%s'", targetPlanName, storeTitle)
	title := "Jadwal Perubahan Paket Disimpan"
	subtitle := fmt.Sprintf("Penyesuaian paket langganan untuk profil katalog '%s'", storeTitle)
	adminSubURL := subscriptionStoreAdminURL(storeSlug)

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo Pengelola <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Permintaan perubahan paket langganan Anda telah berhasil dijadwalkan pada sistem pembayaran prabayar Catavor.</p>

	%s

	%s
	`,
		html.EscapeString(storeTitle),
		buildEmailLedgerCard([]emailLedgerRow{
			{Label: "Paket Tujuan", ValueHTML: html.EscapeString(targetPlanName), ValueColor: "#1d4ed8"},
			{Label: "Biaya Siklus Depan", ValueHTML: html.EscapeString(targetPlanPrice)},
			{Label: "Tanggal Berlaku Efektif", ValueHTML: html.EscapeString(effectiveDateStr)},
		}),
		buildEmailCalloutBox("success", "Jaminan Hak & Perlindungan Data",
			`<ul style="margin: 4px 0 0 0; padding-left: 18px; line-height: 1.65;">
				<li style="margin-bottom: 4px;"><strong>Sisa Hari Aman:</strong> Seluruh fitur paket aktif Anda saat ini tetap dapat digunakan 100% penuh hingga tanggal berlaku efektif tanpa diputus di tengah jalan.</li>
				<li style="margin-bottom: 4px;"><strong>Proteksi Produk:</strong> Seluruh data produk dan foto katalog Anda tetap tersimpan aman di database.</li>
				<li><strong>Bebas Dibatalkan:</strong> Anda dapat membatalkan jadwal perubahan paket ini kapan saja sebelum tanggal efektif melalui Dashboard Merchant.</li>
			</ul>`),
	)

	bodyHTML = wrapEmailLayout("PERUBAHAN TERJADWAL", "#f59e0b", title, subtitle, mainContent, "Buka Pengaturan Langganan", adminSubURL)
	return
}

// BuildSubscriptionDowngradeCancelledEmail creates an email notification when a merchant cancels their scheduled downgrade.
func BuildSubscriptionDowngradeCancelledEmail(storeTitle, currentPlanName, effectiveDateStr, storeSlug string) (subject string, bodyHTML string) {
	subject = fmt.Sprintf("[Catavor Tagihan] Jadwal Perubahan Paket Dibatalkan untuk Toko '%s'", storeTitle)
	title := "Jadwal Perubahan Paket Telah Dibatalkan"
	subtitle := fmt.Sprintf("Langganan '%s' tetap dilanjutkan untuk '%s'", currentPlanName, storeTitle)
	adminSubURL := subscriptionStoreAdminURL(storeSlug)

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo Pengelola <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Jadwal perubahan paket langganan Anda telah berhasil dibatalkan. Profil katalog Anda tetap melanjutkan paket <strong>%s</strong> hingga <strong>%s</strong>.</p>

	%s
	`,
		html.EscapeString(storeTitle),
		html.EscapeString(currentPlanName),
		html.EscapeString(effectiveDateStr),
		buildEmailCalloutBox("success", "",
			"Seluruh fitur premium dan kuota produk Anda tetap aktif normal seperti biasa. Anda dapat meninjau detail langganan Anda kapan saja melalui dashboard admin."),
	)

	bodyHTML = wrapEmailLayout("JADWAL DIBATALKAN", "#10b981", title, subtitle, mainContent, "Kelola Langganan Toko", adminSubURL)
	return
}

// BuildSubscriptionRenewalReminderEmail creates an advance billing reminder email (H-7, H-3, or H-1) before expiration.
func BuildSubscriptionRenewalReminderEmail(storeTitle, targetPlanName, targetPlanPrice, expirationDateStr, storeSlug string, daysRemaining int) (subject string, bodyHTML string) {
	if daysRemaining <= 0 {
		daysRemaining = 1
	}
	dayWord := fmt.Sprintf("%d Hari", daysRemaining)
	badgeColor := "#f59e0b"
	badgeLabel := fmt.Sprintf("PENGINGAT H-%d", daysRemaining)
	if daysRemaining <= 1 {
		badgeColor = "#dc2626"
	} else if daysRemaining >= 7 {
		badgeColor = "#0284c7"
	}

	subject = fmt.Sprintf("[Catavor Tagihan] Pengingat Masa Aktif Langganan Toko '%s' Berakhir dalam %s", storeTitle, dayWord)
	title := fmt.Sprintf("Masa Aktif Paket Berakhir dalam %s", dayWord)
	subtitle := fmt.Sprintf("Persiapan siklus langganan berikutnya untuk '%s'", storeTitle)
	adminSubURL := subscriptionStoreAdminURL(storeSlug)

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo Pengelola <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Masa aktif paket langganan berbayar Anda akan berakhir pada <strong>%s</strong> (%d hari lagi).</p>

	%s

	%s
	`,
		html.EscapeString(storeTitle),
		html.EscapeString(expirationDateStr),
		daysRemaining,
		buildEmailLedgerCard([]emailLedgerRow{
			{Label: "Paket Siklus Berikutnya", ValueHTML: html.EscapeString(targetPlanName), ValueColor: "#1d4ed8"},
			{Label: "Biaya Tagihan", ValueHTML: html.EscapeString(targetPlanPrice)},
			{Label: "Jatuh Tempo", ValueHTML: html.EscapeString(expirationDateStr)},
		}),
		buildEmailCalloutBox("info", "Ketentuan Pembayaran Prabayar Catavor",
			`<ul style="margin: 4px 0 0 0; padding-left: 18px; line-height: 1.65;">
				<li style="margin-bottom: 4px;"><strong>Ingin Melanjutkan?</strong> Klik tombol di bawah untuk menyelesaikan pembayaran via QRIS Instan atau Transfer Bank.</li>
				<li><strong>Tidak Ingin Melanjutkan?</strong> Anda tidak perlu melakukan apa pun. Platform Catavor tidak menggunakan auto-debit kartu. Toko Anda akan otomatis kembali ke paket Gratis Terbatas tanpa kehilangan data produk katalog.</li>
			</ul>`),
	)

	bodyHTML = wrapEmailLayout(badgeLabel, badgeColor, title, subtitle, mainContent, "Bayar Perpanjangan Langganan", adminSubURL)
	return
}

// BuildSubscriptionRenewalReminderH3Email creates an advance billing reminder email 3 days before expiration.
func BuildSubscriptionRenewalReminderH3Email(storeTitle, targetPlanName, targetPlanPrice, expirationDateStr, storeSlug string) (subject string, bodyHTML string) {
	return BuildSubscriptionRenewalReminderEmail(storeTitle, targetPlanName, targetPlanPrice, expirationDateStr, storeSlug, 3)
}

// BuildSubscriptionTransitionExecutedEmail notifies when a plan transition or auto-downgrade to free is executed.
func BuildSubscriptionTransitionExecutedEmail(storeTitle, newPlanName string, maxItems int, archivedItemsCount int, storeSlug string) (subject string, bodyHTML string) {
	subject = fmt.Sprintf("[Catavor Tagihan] Pembaruan Status Paket Toko '%s' Kini Berada di %s", storeTitle, newPlanName)
	title := fmt.Sprintf("Toko Kini Aktif di Paket %s", newPlanName)
	subtitle := fmt.Sprintf("Pembaruan siklus langganan untuk profil katalog '%s'", storeTitle)
	adminSubURL := subscriptionStoreAdminURL(storeSlug)

	maxItemsLabel := fmt.Sprintf("%d item", maxItems)
	if maxItems < 0 {
		maxItemsLabel = "Tanpa Batas (Unlimited)"
	}

	archivedNotice := ""
	if archivedItemsCount > 0 {
		archivedNotice = buildEmailCalloutBox("warning", "Proteksi Arsip Produk", fmt.Sprintf(
			"Sebanyak <strong>%d produk</strong> terlama telah dipindahkan ke arsip (draft) agar sesuai dengan kuota paket baru. Foto dan spesifikasi produk Anda tetap aman dan dapat diaktifkan kembali sewaktu-waktu saat Anda melakukan upgrade.",
			archivedItemsCount,
		))
	}

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo Pengelola <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Masa aktif paket sebelumnya telah berakhir. Profil katalog toko Anda kini telah beralih ke paket <strong>%s</strong>.</p>

	%s
	%s

	<p style="margin: 0 0 14px 0; font-size: 12.5px; color: #64748b;">
		Anda dapat melakukan upgrade paket kapan saja untuk menambah kuota produk, meningkatkan kapasitas penyimpanan, atau mengaktifkan fitur Custom Domain.
	</p>
	`,
		html.EscapeString(storeTitle),
		html.EscapeString(newPlanName),
		buildEmailLedgerCard([]emailLedgerRow{
			{Label: "Paket Aktif", ValueHTML: html.EscapeString(newPlanName)},
			{Label: "Batas Kuota Produk Aktif", ValueHTML: html.EscapeString(maxItemsLabel)},
		}),
		archivedNotice,
	)

	bodyHTML = wrapEmailLayout("STATUS DIPERBARUI", "#64748b", title, subtitle, mainContent, "Kelola Produk & Langganan", adminSubURL)
	return
}

// BuildSubscriptionGracePeriodEmail notifies a merchant that their store has entered the 7-day grace period.
func BuildSubscriptionGracePeriodEmail(storeTitle, currentPlanName, graceUntilDateStr, storeSlug string) (subject string, bodyHTML string) {
	subject = fmt.Sprintf("[Catavor Tagihan] Peringatan Toko '%s' Memasuki Masa Tenggang (Grace Period 7 Hari)", storeTitle)
	title := "Masa Langganan Berakhir: Masa Tenggang 7 Hari"
	subtitle := fmt.Sprintf("Fitur toko tetap aktif sampai %s", graceUntilDateStr)
	adminSubURL := subscriptionStoreAdminURL(storeSlug)

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo Pengelola <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Masa aktif langganan paket <strong>%s</strong> Anda telah berakhir. Untuk memastikan operasional bisnis Anda tidak terganggu mendadak, toko Anda telah memasuki <strong>Masa Tenggang (Grace Period) selama 7 hari</strong> hingga <strong>%s</strong>.</p>

	%s

	<p style="margin: 0 0 14px 0; font-size: 12.5px; color: #334155;">
		Silakan selesaikan pembayaran perpanjangan sebelum masa tenggang berakhir agar seluruh fitur dan produk Anda tetap aktif. Jika masa tenggang berakhir tanpa pembayaran, toko Anda akan otomatis disesuaikan ke paket Gratis Terbatas tanpa kehilangan data.
	</p>
	`,
		html.EscapeString(storeTitle),
		html.EscapeString(currentPlanName),
		html.EscapeString(graceUntilDateStr),
		buildEmailLedgerCard([]emailLedgerRow{
			{Label: "Status Toko Saat Ini", ValueHTML: "Tetap aktif normal &amp; dapat diakses pembeli", ValueColor: "#047857"},
			{Label: "Batas Akhir Masa Tenggang", ValueHTML: html.EscapeString(graceUntilDateStr), ValueColor: "#b91c1c"},
		}),
	)

	bodyHTML = wrapEmailLayout("MASA TENGGANG AKTIF", "#ef4444", title, subtitle, mainContent, "Perpanjang Langganan Sekarang", adminSubURL)
	return
}

func formatEmailRupiah(amount security.Money) string {
	rounded := amount.RupiahInt64()
	if rounded <= 0 {
		return "Rp 0"
	}
	raw := fmt.Sprintf("%d", rounded)
	n := len(raw)
	if n <= 3 {
		return "Rp " + raw
	}
	var parts []string
	for n > 3 {
		parts = append([]string{raw[n-3 : n]}, parts...)
		n -= 3
	}
	parts = append([]string{raw[:n]}, parts...)
	return "Rp " + strings.Join(parts, ".")
}

func formatEmailStorageLimit(bytes int64) string {
	if bytes <= 0 {
		return "100 MB"
	}
	gb := float64(bytes) / (1024.0 * 1024.0 * 1024.0)
	if gb >= 1 {
		if gb == float64(int64(gb)) {
			return fmt.Sprintf("%d GB", int64(gb))
		}
		return fmt.Sprintf("%.1f GB", gb)
	}
	mb := bytes / (1024 * 1024)
	if mb < 1 {
		mb = 1
	}
	return fmt.Sprintf("%d MB", mb)
}

func formatEmailQuotaItems(maxItems int) string {
	if maxItems < 0 {
		return "Tanpa Batas (Unlimited)"
	}
	return fmt.Sprintf("%d item aktif", maxItems)
}

func orderPaymentStatusLabel(order *models.SubscriptionOrder) string {
	if order == nil {
		return "Menunggu Pembayaran"
	}
	switch strings.ToLower(strings.TrimSpace(order.PaymentStatus)) {
	case "pending_verification":
		return "Menunggu Verifikasi Tim Finance (Est. 1x24 Jam)"
	case "paid":
		return "Lunas & Terverifikasi"
	case "rejected":
		return "Ditolak"
	case "expired":
		return "Kedaluwarsa"
	default:
		return "Menunggu Pembayaran"
	}
}

func buildOrderAmountSummaryHTML(order *models.SubscriptionOrder, targetPlanName string) string {
	if order == nil {
		return ""
	}
	rows := []emailLedgerRow{
		{Label: "Nomor Invoice", ValueHTML: html.EscapeString(order.OrderNumber), Monospace: true},
		{Label: "Paket Tujuan", ValueHTML: html.EscapeString(targetPlanName), ValueColor: "#1d4ed8"},
	}
	if order.ProrationCreditAmount.IsPositive() {
		rows = append(rows, emailLedgerRow{
			Label:     "Kredit Prorasi Siklus Berjalan",
			ValueHTML: "-" + html.EscapeString(formatEmailRupiah(order.ProrationCreditAmount)),
		})
	}
	if order.DiscountAmount.IsPositive() {
		couponSuffix := ""
		if strings.TrimSpace(order.CouponCode) != "" {
			couponSuffix = fmt.Sprintf(" (%s)", html.EscapeString(order.CouponCode))
		}
		rows = append(rows, emailLedgerRow{
			Label:     "Diskon Kupon" + couponSuffix,
			ValueHTML: "-" + html.EscapeString(formatEmailRupiah(order.DiscountAmount)),
		})
	}
	if order.UniqueCode > 0 {
		rows = append(rows, emailLedgerRow{
			Label:     "Kode Unik Transfer",
			ValueHTML: "+" + html.EscapeString(formatEmailRupiah(security.MoneyFromRupiah(int64(order.UniqueCode)))),
		})
	}
	rows = append(rows,
		emailLedgerRow{Label: "Total Tagihan", ValueHTML: html.EscapeString(formatEmailRupiah(order.FinalAmount))},
		emailLedgerRow{Label: "Status Transaksi", ValueHTML: html.EscapeString(orderPaymentStatusLabel(order))},
	)
	return buildEmailLedgerCard(rows)
}

// BuildWelcomeStoreEmail creates a plan-aware onboarding email sent immediately after store registration.
func BuildWelcomeStoreEmail(ownerName, storeTitle, storeSlug, activePlanCode, activePlanName string, maxItems int, storageLimitBytes int64, pendingOrder *models.SubscriptionOrder, targetPlanName string) (subject string, bodyHTML string) {
	safeOwner := strings.TrimSpace(ownerName)
	if safeOwner == "" {
		safeOwner = "Pengelola Toko"
	}
	cleanActiveCode := strings.ToLower(strings.TrimSpace(activePlanCode))
	if cleanActiveCode == "" {
		cleanActiveCode = "free"
	}
	if strings.TrimSpace(activePlanName) == "" {
		activePlanName = "Gratis Terbatas"
	}

	cleanedSlug := strings.Trim(strings.TrimSpace(storeSlug), "/")
	dashboardURL := "/"
	if cleanedSlug != "" {
		dashboardURL = fmt.Sprintf("/%s/admin", url.PathEscape(cleanedSlug))
	}

	badgeText := "SELAMAT DATANG"
	badgeColor := "#2563eb"
	title := fmt.Sprintf("Selamat Datang di Catavor, %s", storeTitle)
	subtitle := fmt.Sprintf("Katalog digital '%s' siap dikelola (Paket %s)", storeTitle, activePlanName)
	ctaLabel := "Buka Dashboard Toko"
	ctaURL := dashboardURL

	var bodySection string
	if pendingOrder != nil {
		subject = fmt.Sprintf("[Catavor Selamat Datang] Status Pembayaran Paket %s Toko '%s'", targetPlanName, storeTitle)
		badgeText = "MENUNGGU VERIFIKASI"
		badgeColor = "#f59e0b"
		subtitle = fmt.Sprintf("Pendaftaran toko '%s' selesai; pesanan paket %s sedang diproses", storeTitle, targetPlanName)
		ctaLabel = "Pantau Status Pembayaran"
		ctaURL = subscriptionStoreAdminURL(storeSlug)

		bodySection = fmt.Sprintf(`
		<p style="margin: 0 0 14px 0;">Halo <strong>%s</strong>,</p>
		<p style="margin: 0 0 16px 0;">Selamat datang di Catavor! Katalog digital <strong>%s</strong> telah berhasil dibuat dan sudah dapat Anda kelola langsung sekarang.</p>
		%s
		%s`,
			html.EscapeString(safeOwner),
			html.EscapeString(storeTitle),
			buildOrderAmountSummaryHTML(pendingOrder, targetPlanName),
			buildEmailCalloutBox("warning", "Akses Sementara Selama Verifikasi", fmt.Sprintf(
				`<ul style="margin: 4px 0 0 0; padding-left: 18px; line-height: 1.65;">
					<li style="margin-bottom: 4px;">Selama pembayaran paket <strong>%s</strong> dalam proses konfirmasi, toko Anda berjalan sementara pada paket <strong>%s</strong> (%s, hingga 10 foto HD/item dengan optimasi WebP otomatis).</li>
					<li style="margin-bottom: 4px;">Anda sudah dapat melengkapi profil toko dan mengunggah produk pertama tanpa perlu menunggu.</li>
					<li>Begitu pembayaran disetujui Tim Finance, paket toko otomatis ditingkatkan ke <strong>%s</strong> dan pemberitahuan lanjutan akan dikirim via email dan notifikasi dashboard.</li>
				</ul>`,
				html.EscapeString(targetPlanName),
				html.EscapeString(activePlanName),
				html.EscapeString(formatEmailQuotaItems(maxItems)),
				html.EscapeString(targetPlanName),
			)),
		)
	} else if cleanActiveCode == "pro_business" {
		subject = fmt.Sprintf("[Catavor Selamat Datang] Paket Pro Bisnis untuk Toko '%s'", storeTitle)
		badgeText = "PRO BISNIS AKTIF"
		badgeColor = "#0f766e"
		bodySection = fmt.Sprintf(`
		<p style="margin: 0 0 14px 0;">Halo <strong>%s</strong>,</p>
		<p style="margin: 0 0 16px 0;">Selamat bergabung di Catavor! Katalog <strong>%s</strong> kini aktif dengan paket tertinggi <strong>%s</strong>.</p>
		%s`,
			html.EscapeString(safeOwner),
			html.EscapeString(storeTitle),
			html.EscapeString(activePlanName),
			buildEmailCalloutBox("success", "Hak Akses Paket Pro Bisnis Anda", fmt.Sprintf(
				`<ul style="margin: 4px 0 0 0; padding-left: 18px; line-height: 1.65;">
					<li style="margin-bottom: 4px;"><strong>Kuota Katalog:</strong> %s (hingga 10 foto HD per item dengan optimasi WebP otomatis).</li>
					<li style="margin-bottom: 4px;"><strong>Pengalaman Pengunjung Premium:</strong> 100%% bebas iklan sponsor di seluruh halaman etalase toko Anda.</li>
					<li style="margin-bottom: 4px;"><strong>Custom Domain &amp; Identitas:</strong> Hubungkan domain pribadi toko Anda dan dapatkan Lencana Terverifikasi resmi.</li>
					<li><strong>Dukungan Prioritas VIP:</strong> Jalur penanganan prioritas melalui Pusat Bantuan dashboard.</li>
				</ul>`,
				html.EscapeString(formatEmailQuotaItems(maxItems)),
			)),
		)
	} else if cleanActiveCode == "pro_starter" {
		subject = fmt.Sprintf("[Catavor Selamat Datang] Paket Pro Starter untuk Toko '%s'", storeTitle)
		badgeText = "PRO STARTER AKTIF"
		badgeColor = "#2563eb"
		bodySection = fmt.Sprintf(`
		<p style="margin: 0 0 14px 0;">Halo <strong>%s</strong>,</p>
		<p style="margin: 0 0 16px 0;">Selamat bergabung di Catavor! Katalog <strong>%s</strong> kini aktif menggunakan paket <strong>%s</strong>.</p>
		%s`,
			html.EscapeString(safeOwner),
			html.EscapeString(storeTitle),
			html.EscapeString(activePlanName),
			buildEmailCalloutBox("info", "Hak Akses Paket Pro Starter Anda", fmt.Sprintf(
				`<ul style="margin: 4px 0 0 0; padding-left: 18px; line-height: 1.65;">
					<li style="margin-bottom: 4px;"><strong>Kuota Katalog:</strong> %s (hingga 10 foto HD per item dengan optimasi WebP otomatis).</li>
					<li style="margin-bottom: 4px;"><strong>Etalase Bersih:</strong> 100%% bebas iklan sponsor dan dilengkapi Lencana Terverifikasi.</li>
					<li><strong>Visibilitas Lebih Baik:</strong> Prioritas kemunculan pada direktori pencarian platform Catavor.</li>
				</ul>`,
				html.EscapeString(formatEmailQuotaItems(maxItems)),
			)),
		)
	} else {
		subject = fmt.Sprintf("[Catavor Selamat Datang] Katalog '%s' Siap Digunakan", storeTitle)
		badgeText = "PAKET GRATIS AKTIF"
		badgeColor = "#2563eb"
		bodySection = fmt.Sprintf(`
		<p style="margin: 0 0 14px 0;">Halo <strong>%s</strong>,</p>
		<p style="margin: 0 0 16px 0;">Selamat datang di Catavor! Katalog digital <strong>%s</strong> kini telah aktif pada paket <strong>%s</strong>.</p>
		%s`,
			html.EscapeString(safeOwner),
			html.EscapeString(storeTitle),
			html.EscapeString(activePlanName),
			buildEmailCalloutBox("neutral", "Ringkasan Paket & Langkah Awal", fmt.Sprintf(
				`<ul style="margin: 4px 0 0 0; padding-left: 18px; line-height: 1.65;">
					<li style="margin-bottom: 4px;"><strong>Kapasitas Saat Ini:</strong> %s (hingga 10 foto HD per item dengan optimasi WebP otomatis).</li>
					<li style="margin-bottom: 4px;"><strong>Langkah 1:</strong> Lengkapi profil &amp; jam operasional di menu Pengaturan Tentang Kami.</li>
					<li style="margin-bottom: 4px;"><strong>Langkah 2:</strong> Tambahkan produk pertama Anda beserta kontak WhatsApp pemesanan.</li>
					<li><strong>Langkah 3:</strong> Bagikan tautan katalog atau poster QR Code bisnis Anda. Anda dapat meningkatkan paket ke Pro kapan saja tanpa kehilangan data.</li>
				</ul>`,
				html.EscapeString(formatEmailQuotaItems(maxItems)),
			)),
		)
	}

	bodyHTML = wrapEmailLayout(badgeText, badgeColor, title, subtitle, bodySection, ctaLabel, ctaURL)
	return
}

// BuildSubscriptionOrderPendingEmail notifies a merchant when a paid upgrade/renewal invoice enters pending or pending_verification.
func BuildSubscriptionOrderPendingEmail(ownerName, storeTitle, storeSlug string, order *models.SubscriptionOrder, targetPlanName string) (subject string, bodyHTML string) {
	safeOwner := strings.TrimSpace(ownerName)
	if safeOwner == "" {
		safeOwner = "Pengelola Toko"
	}
	if strings.TrimSpace(targetPlanName) == "" && order != nil {
		targetPlanName = order.PlanCode
	}
	orderNum := ""
	isVerif := false
	if order != nil {
		orderNum = order.OrderNumber
		isVerif = strings.EqualFold(strings.TrimSpace(order.PaymentStatus), "pending_verification")
	}

	subject = fmt.Sprintf("[Catavor Tagihan] Invoice %s untuk Paket %s (%s)", orderNum, targetPlanName, storeTitle)
	badgeText := "MENUNGGU PEMBAYARAN"
	title := "Tagihan Langganan Berhasil Dibuat"
	subtitle := fmt.Sprintf("Selesaikan pembayaran agar paket %s segera aktif untuk '%s'", targetPlanName, storeTitle)
	statusNote := "Silakan selesaikan pembayaran sesuai nominal pada invoice di atas agar tim kami dapat memproses aktivasi paket Anda sebelum batas waktu berakhir."
	if isVerif {
		badgeText = "SEDANG DIVERIFIKASI"
		title = "Bukti Pembayaran Diterima & Sedang Diverifikasi"
		subtitle = fmt.Sprintf("Tim Finance sedang meninjau pembayaran paket %s untuk '%s'", targetPlanName, storeTitle)
		statusNote = "Bukti pembayaran Anda sudah masuk antrean verifikasi Tim Finance (estimasi maksimal 1x24 jam). Selama verifikasi berjalan, operasional katalog Anda tetap berjalan normal pada paket saat ini."
	}

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Berikut rincian tagihan langganan paket <strong>%s</strong> untuk katalog <strong>%s</strong>:</p>
	%s
	%s`,
		html.EscapeString(safeOwner),
		html.EscapeString(targetPlanName),
		html.EscapeString(storeTitle),
		buildOrderAmountSummaryHTML(order, targetPlanName),
		buildEmailCalloutBox("warning", "Informasi Pemrosesan", html.EscapeString(statusNote)),
	)

	bodyHTML = wrapEmailLayout(badgeText, "#f59e0b", title, subtitle, mainContent, "Lihat Status Tagihan", subscriptionStoreAdminURL(storeSlug))
	return
}

// BuildSubscriptionActivatedEmail notifies a merchant when payment is confirmed and a paid plan becomes active.
func BuildSubscriptionActivatedEmail(ownerName, storeTitle, storeSlug string, order *models.SubscriptionOrder, plan *models.SubscriptionPlan, expiresAt *time.Time, tz ...string) (subject string, bodyHTML string) {
	safeOwner := strings.TrimSpace(ownerName)
	if safeOwner == "" {
		safeOwner = "Pengelola Toko"
	}
	planName := "Paket Berbayar"
	maxItems := 150
	hasCustomDomain := false
	hasPrioritySupport := false
	if plan != nil {
		if strings.TrimSpace(plan.Name) != "" {
			planName = plan.Name
		} else if strings.TrimSpace(plan.Code) != "" {
			planName = plan.Code
		}
		maxItems = plan.MaxItems
		hasCustomDomain = plan.HasCustomDomain
		hasPrioritySupport = plan.HasPrioritySupport
	} else if order != nil && strings.TrimSpace(order.PlanCode) != "" {
		planName = order.PlanCode
	}

	targetTz := DefaultStoreTimezone
	if len(tz) > 0 && strings.TrimSpace(tz[0]) != "" {
		targetTz = tz[0]
	}
	validUntil := "30 hari ke depan"
	if expiresAt != nil {
		validUntil = FormatTimestampInTimezone(*expiresAt, targetTz, "02 January 2006 15:04")
	}

	orderNum := "-"
	amountPaid := "-"
	paymentChannel := "Pembayaran Terverifikasi"
	var ledgerRows []emailLedgerRow
	var gatewayRef string
	var paidAtLabel string
	if order != nil {
		if strings.TrimSpace(order.OrderNumber) != "" {
			orderNum = order.OrderNumber
		}
		amountPaid = formatEmailRupiah(order.FinalAmount)
		paymentChannel = FormatOrderPaymentChannelLabel(order.PaymentMode, order.PaymentMethod, order.GatewayProvider)
		gatewayRef = strings.TrimSpace(order.GatewayReference)
		if order.PaidAt != nil && !order.PaidAt.IsZero() {
			paidAtLabel = FormatTimestampInTimezone(*order.PaidAt, targetTz, "02 January 2006 15:04")
		}
	}
	ledgerRows = append(ledgerRows,
		emailLedgerRow{Label: "Nomor Invoice", ValueHTML: html.EscapeString(orderNum), Monospace: true},
		emailLedgerRow{Label: "Status Pembayaran", ValueHTML: "LUNAS &amp; TERVERIFIKASI", ValueColor: "#047857"},
		emailLedgerRow{Label: "Metode Pembayaran", ValueHTML: html.EscapeString(paymentChannel)},
	)
	if gatewayRef != "" {
		ledgerRows = append(ledgerRows, emailLedgerRow{Label: "Referensi Gateway", ValueHTML: html.EscapeString(gatewayRef), Monospace: true})
	}
	if paidAtLabel != "" {
		ledgerRows = append(ledgerRows, emailLedgerRow{Label: "Waktu Pembayaran", ValueHTML: html.EscapeString(paidAtLabel)})
	}
	ledgerRows = append(ledgerRows,
		emailLedgerRow{Label: "Paket Aktif", ValueHTML: "Paket " + html.EscapeString(planName), ValueColor: "#047857"},
		emailLedgerRow{Label: "Total Dibayarkan", ValueHTML: html.EscapeString(amountPaid)},
		emailLedgerRow{Label: "Masa Aktif Hingga", ValueHTML: html.EscapeString(validUntil)},
	)

	extraBenefits := "<li>Bebas iklan sponsor &amp; dilengkapi Lencana Terverifikasi resmi.</li>"
	if hasCustomDomain {
		extraBenefits += "<li>Akses Custom Domain pribadi untuk alamat katalog Anda.</li>"
	}
	if hasPrioritySupport {
		extraBenefits += "<li>Jalur dukungan prioritas VIP pada Pusat Bantuan.</li>"
	}

	subject = fmt.Sprintf("[Catavor Tagihan] Pembayaran Selesai: Paket %s Toko '%s' Kini Aktif", planName, storeTitle)
	title := fmt.Sprintf("Paket %s Resmi Aktif", planName)
	subtitle := fmt.Sprintf("Pembayaran selesai & terkonfirmasi untuk katalog '%s'", storeTitle)

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Pembayaran langganan untuk katalog <strong>%s</strong> telah berhasil kami terima dan proses aktivasi telah selesai. Paket toko Anda kini resmi meningkat menjadi <strong>Paket %s</strong>.</p>

	%s

	%s`,
		html.EscapeString(safeOwner),
		html.EscapeString(storeTitle),
		html.EscapeString(planName),
		buildEmailLedgerCard(ledgerRows),
		buildEmailCalloutBox("success", fmt.Sprintf("Kapasitas & Fitur Paket %s yang Terbuka", planName), fmt.Sprintf(
			`<ul style="margin: 4px 0 0 0; padding-left: 18px; line-height: 1.65;">
				<li>Kuota katalog: %s | Hingga 10 foto HD/item (optimasi WebP otomatis).</li>
				%s
			</ul>`,
			html.EscapeString(formatEmailQuotaItems(maxItems)),
			extraBenefits,
		)),
	)

	bodyHTML = wrapEmailLayout("PEMBAYARAN SELESAI & PAKET AKTIF", "#10b981", title, subtitle, mainContent, "Buka Dashboard & Kelola Katalog", subscriptionStoreAdminURL(storeSlug))
	return
}

// BuildAdOrderActivatedEmail notifies a merchant when an internal ad-campaign payment settles and the campaign goes live.
func BuildAdOrderActivatedEmail(ownerName, storeTitle, storeSlug, campaignName string, adOrder *models.AdOrder, tz ...string) (subject string, bodyHTML string) {
	safeOwner := strings.TrimSpace(ownerName)
	if safeOwner == "" {
		safeOwner = "Pengelola Toko"
	}
	safeCampaign := strings.TrimSpace(campaignName)
	if safeCampaign == "" && adOrder != nil {
		safeCampaign = fmt.Sprintf("Kampanye Iklan #%d", adOrder.CampaignID)
	}
	targetTz := DefaultStoreTimezone
	if len(tz) > 0 && strings.TrimSpace(tz[0]) != "" {
		targetTz = tz[0]
	}

	orderNum := "-"
	slotName := "Slot Promosi Catavor"
	amountPaid := "-"
	durationDays := 1
	paymentChannel := "Pembayaran Terverifikasi"
	paidAtStr := ""
	if adOrder != nil {
		if strings.TrimSpace(adOrder.OrderNumber) != "" {
			orderNum = adOrder.OrderNumber
		}
		if strings.TrimSpace(adOrder.SlotNameSnapshot) != "" {
			slotName = adOrder.SlotNameSnapshot
		}
		amountPaid = formatEmailRupiah(adOrder.FinalAmount)
		if adOrder.DurationDays > 0 {
			durationDays = adOrder.DurationDays
		}
		paymentChannel = FormatOrderPaymentChannelLabel(adOrder.PaymentMode, adOrder.PaymentMethod, adOrder.GatewayProvider)
		if adOrder.PaidAt != nil && !adOrder.PaidAt.IsZero() {
			paidAtStr = FormatTimestampInTimezone(*adOrder.PaidAt, targetTz, "02 January 2006 15:04")
		}
	}

	adRows := []emailLedgerRow{
		{Label: "Nomor Invoice", ValueHTML: html.EscapeString(orderNum), Monospace: true},
		{Label: "Status Pembayaran", ValueHTML: "LUNAS &amp; AKTIF", ValueColor: "#047857"},
		{Label: "Kampanye", ValueHTML: fmt.Sprintf("%s (%s)", html.EscapeString(safeCampaign), html.EscapeString(slotName))},
		{Label: "Durasi Tayang", ValueHTML: fmt.Sprintf("%d Hari", durationDays)},
		{Label: "Metode Pembayaran", ValueHTML: html.EscapeString(paymentChannel)},
	}
	if paidAtStr != "" {
		adRows = append(adRows, emailLedgerRow{Label: "Waktu Pembayaran", ValueHTML: html.EscapeString(paidAtStr)})
	}
	adRows = append(adRows, emailLedgerRow{Label: "Total Dibayarkan", ValueHTML: html.EscapeString(amountPaid)})

	subject = fmt.Sprintf("[Catavor Tagihan] Pembayaran Iklan Selesai: Kampanye '%s' Kini Aktif", safeCampaign)
	title := "Kampanye Iklan Resmi Tayang"
	subtitle := fmt.Sprintf("Pembayaran promosi selesai untuk katalog '%s'", storeTitle)

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Pembayaran sewa promosi Anda telah berhasil diverifikasi. Kampanye iklan <strong>%s</strong> untuk toko <strong>%s</strong> kini sudah aktif dan mulai tayang di etalase platform.</p>

	%s`,
		html.EscapeString(safeOwner),
		html.EscapeString(safeCampaign),
		html.EscapeString(storeTitle),
		buildEmailLedgerCard(adRows),
	)

	bodyHTML = wrapEmailLayout("PEMBAYARAN IKLAN SELESAI", "#10b981", title, subtitle, mainContent, "Pantau Performa Iklan", subscriptionStoreAdminURL(storeSlug))
	return
}

// BuildSubscriptionOrderRejectedEmail notifies a merchant when a Finance/Superadmin reviewer rejects an invoice.
func BuildSubscriptionOrderRejectedEmail(ownerName, storeTitle, storeSlug string, order *models.SubscriptionOrder, targetPlanName string) (subject string, bodyHTML string) {
	safeOwner := strings.TrimSpace(ownerName)
	if safeOwner == "" {
		safeOwner = "Pengelola Toko"
	}
	orderNum := "-"
	reason := "Bukti pembayaran belum sesuai atau dana belum tercatat pada mutasi rekening."
	couponLine := ""
	if order != nil {
		if strings.TrimSpace(order.OrderNumber) != "" {
			orderNum = order.OrderNumber
		}
		if strings.TrimSpace(order.RejectionReason) != "" {
			reason = strings.TrimSpace(order.RejectionReason)
		}
		if strings.TrimSpace(order.CouponCode) != "" {
			couponLine = fmt.Sprintf(`<br>• Kuota penggunaan kupon <strong>%s</strong> yang terpakai pada tagihan ini telah dikembalikan otomatis.`, html.EscapeString(order.CouponCode))
		}
	}

	subject = fmt.Sprintf("[Catavor Tagihan] Pembayaran Invoice %s Tidak Dapat Disetujui (%s)", orderNum, storeTitle)
	title := "Verifikasi Pembayaran Ditolak"
	subtitle := fmt.Sprintf("Tinjauan ulang diperlukan untuk tagihan paket %s toko '%s'", targetPlanName, storeTitle)

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Tim Finance kami telah meninjau tagihan <strong>%s</strong> untuk paket <strong>%s</strong> pada toko <strong>%s</strong>, namun transaksi tersebut belum dapat disetujui.</p>

	%s

	<p style="margin: 0 0 14px 0; font-size: 12.5px; color: #475569;">
		Silakan buat tagihan baru melalui menu Paket &amp; Langganan dan pastikan bukti transfer maupun nama rekening pengirim sesuai dengan nominal akhir pada invoice.
	</p>`,
		html.EscapeString(safeOwner),
		html.EscapeString(orderNum),
		html.EscapeString(targetPlanName),
		html.EscapeString(storeTitle),
		buildEmailCalloutBox("danger", "Alasan Penolakan", html.EscapeString(reason)+couponLine),
	)

	bodyHTML = wrapEmailLayout("VERIFIKASI DITOLAK", "#ef4444", title, subtitle, mainContent, "Ajukan Pembayaran Ulang", subscriptionStoreAdminURL(storeSlug))
	return
}

// BuildSubscriptionOrderExpiredEmail notifies a merchant when an unpaid pending invoice expires after its payment deadline.
func BuildSubscriptionOrderExpiredEmail(ownerName, storeTitle, storeSlug string, order *models.SubscriptionOrder, targetPlanName string, manualMethodsLabel ...string) (subject string, bodyHTML string) {
	safeOwner := strings.TrimSpace(ownerName)
	if safeOwner == "" {
		safeOwner = "Pengelola Toko"
	}
	orderNum := "-"
	amountLabel := "-"
	channelLabel := "Gateway Pembayaran"
	if order != nil {
		if strings.TrimSpace(order.OrderNumber) != "" {
			orderNum = order.OrderNumber
		}
		if order.FinalAmount.IsPositive() {
			amountLabel = formatEmailRupiah(order.FinalAmount)
		}
		channelLabel = FormatOrderPaymentChannelLabel(order.PaymentMode, order.PaymentMethod, order.GatewayProvider)
	}

	manualHintHTML := ""
	if len(manualMethodsLabel) > 0 && strings.TrimSpace(manualMethodsLabel[0]) != "" {
		manualHintHTML = fmt.Sprintf(`<p style="margin: 12px 0 0 0; font-size: 12.5px; line-height: 1.6; color: #334155;">Anda dapat membuat sesi pembayaran baru melalui menu Langganan atau menggunakan metode <strong>Pembayaran Manual yang tersedia (%s)</strong>.</p>`, html.EscapeString(strings.TrimSpace(manualMethodsLabel[0])))
	} else {
		manualHintHTML = `<p style="margin: 12px 0 0 0; font-size: 12.5px; line-height: 1.6; color: #334155;">Anda dapat membuat tagihan baru kapan saja melalui menu Paket &amp; Langganan di dashboard toko Anda.</p>`
	}

	subject = fmt.Sprintf("[Catavor Tagihan] Invoice %s Kedaluwarsa — Paket %s (%s)", orderNum, targetPlanName, storeTitle)
	title := "Batas Waktu Pembayaran Telah Berakhir"
	subtitle := fmt.Sprintf("Invoice %s untuk Paket %s ditutup otomatis karena melewati batas waktu", orderNum, targetPlanName)

	expiredRows := []emailLedgerRow{
		{Label: "Nomor Invoice", ValueHTML: html.EscapeString(orderNum), Monospace: true},
		{Label: "Status Transaksi", ValueHTML: "KEDALUWARSA", ValueColor: "#64748b"},
		{Label: "Paket Tujuan", ValueHTML: "Paket " + html.EscapeString(targetPlanName)},
		{Label: "Nominal Tagihan", ValueHTML: html.EscapeString(amountLabel)},
		{Label: "Saluran Pembayaran", ValueHTML: html.EscapeString(channelLabel)},
	}
	if order != nil && strings.TrimSpace(order.CouponCode) != "" {
		expiredRows = append(expiredRows, emailLedgerRow{
			Label:      "Kuota Kupon",
			ValueHTML:  fmt.Sprintf("Kupon %s telah dilepaskan otomatis", html.EscapeString(order.CouponCode)),
			ValueColor: "#047857",
		})
	}

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Tagihan langganan <strong>%s</strong> untuk peningkatan ke <strong>Paket %s</strong> pada toko <strong>%s</strong> telah melewati batas waktu pembayaran sehingga sesi transaksi ditutup otomatis sebagai kedaluwarsa.</p>

	%s

	%s
	%s`,
		html.EscapeString(safeOwner),
		html.EscapeString(orderNum),
		html.EscapeString(targetPlanName),
		html.EscapeString(storeTitle),
		buildEmailLedgerCard(expiredRows),
		buildEmailCalloutBox("success", "Katalog Anda Tetap Aman & Aktif",
			"Tidak ada saldo yang terpotong dari tagihan ini dan etalase toko Anda tetap berjalan normal sesuai paket aktif saat ini."),
		manualHintHTML,
	)

	bodyHTML = wrapEmailLayout("INVOICE KEDALUWARSA", "#64748b", title, subtitle, mainContent, "Buat Tagihan Baru", subscriptionStoreAdminURL(storeSlug))
	return
}

// BuildSubscriptionOrderFailedEmail notifies a merchant when an automated gateway subscription payment fails.
func BuildSubscriptionOrderFailedEmail(ownerName, storeTitle, storeSlug string, order *models.SubscriptionOrder, targetPlanName string, manualMethodsLabel ...string) (subject string, bodyHTML string) {
	safeOwner := strings.TrimSpace(ownerName)
	if safeOwner == "" {
		safeOwner = "Pengelola Toko"
	}
	orderNum := "-"
	amountLabel := "-"
	channelLabel := "Aulaa Payment Gateway"
	if order != nil {
		if strings.TrimSpace(order.OrderNumber) != "" {
			orderNum = order.OrderNumber
		}
		if order.FinalAmount.IsPositive() {
			amountLabel = formatEmailRupiah(order.FinalAmount)
		}
		channelLabel = FormatOrderPaymentChannelLabel(order.PaymentMode, order.PaymentMethod, order.GatewayProvider)
	}

	nextStepHTML := `<p style="margin: 12px 0 0 0; font-size: 12.5px; line-height: 1.6; color: #334155;">Anda dapat mencoba mengajukan pembayaran kembali atau memilih saluran pembayaran lain melalui menu Paket &amp; Langganan.</p>`
	if len(manualMethodsLabel) > 0 && strings.TrimSpace(manualMethodsLabel[0]) != "" {
		nextStepHTML = fmt.Sprintf(`<p style="margin: 12px 0 0 0; font-size: 12.5px; line-height: 1.6; color: #334155;">Anda dapat mencoba ulang pembayaran otomatis di menu Langganan atau beralih ke metode <strong>Pembayaran Manual yang tersedia (%s)</strong>.</p>`, html.EscapeString(strings.TrimSpace(manualMethodsLabel[0])))
	}

	subject = fmt.Sprintf("[Catavor Tagihan] Pembayaran Invoice %s Gagal Diproses — Paket %s (%s)", orderNum, targetPlanName, storeTitle)
	title := "Pembayaran Tidak Berhasil Diproses"
	subtitle := fmt.Sprintf("Transaksi %s untuk Paket %s tidak dapat diselesaikan oleh penyedia pembayaran", orderNum, targetPlanName)

	failedRows := []emailLedgerRow{
		{Label: "Nomor Invoice", ValueHTML: html.EscapeString(orderNum), Monospace: true},
		{Label: "Status Transaksi", ValueHTML: "GAGAL DIPROSES", ValueColor: "#b91c1c"},
		{Label: "Paket Tujuan", ValueHTML: "Paket " + html.EscapeString(targetPlanName)},
		{Label: "Nominal Tagihan", ValueHTML: html.EscapeString(amountLabel)},
		{Label: "Saluran Pembayaran", ValueHTML: html.EscapeString(channelLabel)},
	}
	if order != nil && strings.TrimSpace(order.GatewayReference) != "" {
		failedRows = append(failedRows, emailLedgerRow{
			Label:     "Referensi Gateway",
			ValueHTML: html.EscapeString(strings.TrimSpace(order.GatewayReference)),
			Monospace: true,
		})
	}
	if order != nil && strings.TrimSpace(order.CouponCode) != "" {
		failedRows = append(failedRows, emailLedgerRow{
			Label:      "Kuota Kupon",
			ValueHTML:  fmt.Sprintf("Kupon %s telah dilepaskan otomatis", html.EscapeString(order.CouponCode)),
			ValueColor: "#047857",
		})
	}

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Pembayaran untuk invoice <strong>%s</strong> (<strong>Paket %s</strong>) pada toko <strong>%s</strong> dinyatakan gagal oleh penyedia saluran pembayaran.</p>

	%s

	%s
	%s`,
		html.EscapeString(safeOwner),
		html.EscapeString(orderNum),
		html.EscapeString(targetPlanName),
		html.EscapeString(storeTitle),
		buildEmailLedgerCard(failedRows),
		buildEmailCalloutBox("danger", "Keamanan Saldo & Katalog",
			"Katalog toko Anda tetap berjalan normal sesuai paket aktif saat ini. Apabila dana sempat terdebet pada rekening atau dompet digital Anda, sistem penyedia pembayaran umumnya melakukan pengembalian otomatis. Jika membutuhkan bantuan, hubungi Pusat Bantuan dengan menyertakan nomor invoice di atas."),
		nextStepHTML,
	)

	bodyHTML = wrapEmailLayout("PEMBAYARAN GAGAL", "#dc2626", title, subtitle, mainContent, "Coba Bayar Kembali", subscriptionStoreAdminURL(storeSlug))
	return
}

// BuildAdOrderExpiredOrFailedEmail notifies a merchant when a sponsored ad order expires or fails at the gateway.
func BuildAdOrderExpiredOrFailedEmail(ownerName, storeTitle, storeSlug, campaignName string, adOrder *models.AdOrder, failureStatus string, manualMethodsLabel ...string) (subject string, bodyHTML string) {
	safeOwner := strings.TrimSpace(ownerName)
	if safeOwner == "" {
		safeOwner = "Pengelola Toko"
	}
	safeCampaign := strings.TrimSpace(campaignName)
	if safeCampaign == "" {
		safeCampaign = "Kampanye Promosi"
	}
	orderNum := "-"
	amountLabel := "-"
	channelLabel := "Aulaa Payment Gateway"
	if adOrder != nil {
		if strings.TrimSpace(adOrder.OrderNumber) != "" {
			orderNum = adOrder.OrderNumber
		}
		if adOrder.FinalAmount.IsPositive() {
			amountLabel = formatEmailRupiah(adOrder.FinalAmount)
		}
		channelLabel = FormatOrderPaymentChannelLabel(adOrder.PaymentMode, adOrder.PaymentMethod, adOrder.GatewayProvider)
	}

	isFailed := strings.EqualFold(strings.TrimSpace(failureStatus), "failed")
	bannerLabel := "INVOICE IKLAN KEDALUWARSA"
	bannerColor := "#64748b"
	statusBadge := "KEDALUWARSA"
	title := "Tagihan Promosi Iklan Kedaluwarsa"
	subtitle := fmt.Sprintf("Invoice iklan %s untuk %s melewati batas waktu pembayaran", orderNum, safeCampaign)
	subject = fmt.Sprintf("[Catavor Tagihan] Invoice Iklan %s Kedaluwarsa (%s)", orderNum, storeTitle)
	leadSentence := fmt.Sprintf("Tagihan promosi <strong>%s</strong> untuk kampanye <strong>%s</strong> pada toko <strong>%s</strong> telah melewati batas waktu pembayaran sehingga kampanye ditutup otomatis.", html.EscapeString(orderNum), html.EscapeString(safeCampaign), html.EscapeString(storeTitle))
	if isFailed {
		bannerLabel = "PEMBAYARAN IKLAN GAGAL"
		bannerColor = "#dc2626"
		statusBadge = "GAGAL DIPROSES"
		title = "Pembayaran Promosi Iklan Gagal Diproses"
		subtitle = fmt.Sprintf("Transaksi %s untuk kampanye %s tidak berhasil diproses penyedia pembayaran", orderNum, safeCampaign)
		subject = fmt.Sprintf("[Catavor Tagihan] Pembayaran Iklan %s Gagal Diproses (%s)", orderNum, storeTitle)
		leadSentence = fmt.Sprintf("Pembayaran promosi <strong>%s</strong> untuk kampanye <strong>%s</strong> pada toko <strong>%s</strong> dinyatakan gagal oleh penyedia saluran pembayaran.", html.EscapeString(orderNum), html.EscapeString(safeCampaign), html.EscapeString(storeTitle))
	}

	nextStepHTML := `<p style="margin: 12px 0 0 0; font-size: 12.5px; line-height: 1.6; color: #334155;">Anda dapat mengajukan kampanye promosi baru kapan saja melalui menu Promosi &amp; Iklan di dashboard toko Anda.</p>`
	if len(manualMethodsLabel) > 0 && strings.TrimSpace(manualMethodsLabel[0]) != "" {
		nextStepHTML = fmt.Sprintf(`<p style="margin: 12px 0 0 0; font-size: 12.5px; line-height: 1.6; color: #334155;">Anda dapat mengajukan kembali kampanye promosi melalui pembayaran otomatis atau menggunakan metode <strong>Pembayaran Manual yang tersedia (%s)</strong>.</p>`, html.EscapeString(strings.TrimSpace(manualMethodsLabel[0])))
	}

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">%s</p>

	%s
	%s`,
		html.EscapeString(safeOwner),
		leadSentence,
		buildEmailLedgerCard([]emailLedgerRow{
			{Label: "Nomor Invoice", ValueHTML: html.EscapeString(orderNum), Monospace: true},
			{Label: "Status Transaksi", ValueHTML: statusBadge, ValueColor: bannerColor},
			{Label: "Kampanye", ValueHTML: html.EscapeString(safeCampaign)},
			{Label: "Nominal Tagihan", ValueHTML: html.EscapeString(amountLabel)},
			{Label: "Saluran Pembayaran", ValueHTML: html.EscapeString(channelLabel)},
		}),
		nextStepHTML,
	)

	bodyHTML = wrapEmailLayout(bannerLabel, bannerColor, title, subtitle, mainContent, "Kelola Promosi & Iklan", subscriptionStoreAdminURL(storeSlug))
	return
}

// BuildOTPEmail constructs a quiet-luxury, unified responsive verification code email for registration, password reset, and email changes.
func BuildOTPEmail(recipientName, purpose, subject, introText, otpCode, brandTitle string) string {
	displayRecipient := strings.TrimSpace(recipientName)
	if displayRecipient == "" {
		displayRecipient = "Pengelola Katalog"
	}
	displayBrand := strings.TrimSpace(brandTitle)
	if displayBrand == "" {
		displayBrand = "Catavor"
	}

	badgeText := "VERIFIKASI KODE OTP"
	subtitle := "Autentikasi Keamanan Sekali Pakai (One-Time Password)"
	switch strings.ToLower(strings.TrimSpace(purpose)) {
	case "registration":
		badgeText = "VERIFIKASI PENDAFTARAN"
		subtitle = "Konfirmasi kepemilikan alamat email untuk pendaftaran akun baru"
	case "password_reset":
		badgeText = "PEMULIHAN KATA SANDI"
		subtitle = "Kode otorisasi pengaturan ulang kata sandi akun Anda"
	case "email_change":
		badgeText = "PERUBAHAN EMAIL"
		subtitle = "Konfirmasi pembaruan alamat email utama akun Anda"
	}

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo <strong>%s</strong>,</p>
	<p style="margin: 0 0 20px 0;">%s</p>

	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" class="otp-box" style="background-color: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px; margin: 18px 0 20px 0;">
		<tr>
			<td align="center" class="inner-card-pad" style="padding: 22px 20px;">
				<div style="font-size: 11px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #64748b; margin-bottom: 10px;">
					Kode Verifikasi Rahasia
				</div>
				<div class="otp-code" style="font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', monospace; font-size: 34px; font-weight: 800; letter-spacing: 8px; line-height: 1.2; color: #0f172a;">
					%s
				</div>
				<div style="font-size: 12px; color: #64748b; margin-top: 10px;">
					Berlaku selama <strong>5 menit</strong> sejak email ini dikirimkan
				</div>
			</td>
		</tr>
	</table>

	%s
	`,
		html.EscapeString(displayRecipient),
		html.EscapeString(introText),
		html.EscapeString(otpCode),
		buildEmailCalloutBox("warning", "Peringatan Kerahasiaan", fmt.Sprintf(
			"Jangan pernah memberikan kode verifikasi ini kepada siapa pun, termasuk pihak yang mengaku sebagai staf atau tim dukungan <strong>%s</strong>. Jika Anda tidak melakukan permintaan ini, abaikan email ini dengan aman.",
			html.EscapeString(displayBrand),
		)),
	)

	return wrapEmailLayout(badgeText, "#2563eb", stripEmailSubjectCategoryPrefix(subject), subtitle, mainContent, "", "")
}

// stripEmailSubjectCategoryPrefix strips a leading "[Catavor ...]" bracket tag so the inner HTML <h1> stays clean.
func stripEmailSubjectCategoryPrefix(subject string) string {
	trimmed := strings.TrimSpace(subject)
	if strings.HasPrefix(trimmed, "[") {
		if idx := strings.Index(trimmed, "]"); idx != -1 && idx < 40 {
			rest := strings.TrimSpace(trimmed[idx+1:])
			if rest != "" {
				return rest
			}
		}
	}
	return trimmed
}

// BuildEmailChangedSecurityEmail creates a transactional security notice sent to the previous inbox when an account email address is changed.
func BuildEmailChangedSecurityEmail(userName, oldEmail, newEmail, deviceName, ipAddress string) (subject string, bodyHTML string) {
	subject = "[Catavor Keamanan] Alamat Email Akun Anda Diubah"
	title := "Alamat Email Akun Anda Telah Diubah"
	subtitle := "Pemberitahuan keamanan perubahan identitas masuk akun Catavor"

	timeStr := FormatIndonesianDateTime(time.Now().UTC(), DefaultStoreTimezone)

	if strings.TrimSpace(deviceName) == "" {
		deviceName = "Peramban Web / Tidak Diketahui"
	}
	if strings.TrimSpace(ipAddress) == "" {
		ipAddress = "127.0.0.1"
	}
	displayName := strings.TrimSpace(userName)
	if displayName == "" {
		displayName = "Pengguna Catavor"
	}

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Alamat email utama untuk akun Catavor Anda baru saja diperbarui. Notifikasi ini dikirim ke alamat email sebelumnya sebagai catatan keamanan resmi.</p>

	%s

	%s
	`,
		html.EscapeString(displayName),
		buildEmailLedgerCard([]emailLedgerRow{
			{Label: "Email Sebelumnya", ValueHTML: html.EscapeString(oldEmail), Monospace: true},
			{Label: "Email Baru", ValueHTML: html.EscapeString(newEmail), Monospace: true, ValueColor: "#0f172a"},
			{Label: "Waktu Perubahan", ValueHTML: timeStr},
			{Label: "Perangkat / Peramban", ValueHTML: html.EscapeString(deviceName)},
			{Label: "Alamat IP", ValueHTML: html.EscapeString(ipAddress), Monospace: true},
		}),
		buildEmailCalloutBox("danger", "Bukan Anda yang melakukan perubahan ini?",
			"Jika Anda tidak pernah menyetujui penggantian alamat email ini, segera hubungi tim dukungan Catavor melalui Pusat Bantuan untuk pengamanan akun."),
	)

	bodyHTML = wrapEmailLayout("KEAMANAN IDENTITAS", "#dc2626", title, subtitle, mainContent, "Hubungi Pusat Bantuan", "/admin/help")
	return
}

// BuildRegistrationExistingAccountNoticeEmail privately notifies the real owner when someone submits their already-registered email at signup.
func BuildRegistrationExistingAccountNoticeEmail(recipientEmail string) (subject string, bodyHTML string) {
	subject = "[Catavor Keamanan] Informasi Akun Terdaftar"
	title := "Email Ini Sudah Terdaftar di Catavor"
	subtitle := "Pemberitahuan privasi atas permintaan pendaftaran akun"

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo,</p>
	<p style="margin: 0 0 16px 0;">Ada permintaan pendaftaran akun baru di Catavor menggunakan alamat email <strong>%s</strong>. Alamat email Anda <strong>sudah terdaftar</strong> di sistem kami.</p>

	%s

	<p style="margin: 0 0 8px 0; font-size: 12.5px; color: #64748b;">Abaikan email ini dengan aman jika Anda tidak melakukan permintaan pendaftaran tersebut.</p>
	`,
		html.EscapeString(recipientEmail),
		buildEmailCalloutBox("info", "Akses Akun Anda",
			"Silakan masuk melalui halaman <strong>Login</strong> menggunakan akun yang sudah ada, atau gunakan fitur <strong>Lupa Kata Sandi</strong> apabila Anda perlu memulihkan akses."),
	)

	bodyHTML = wrapEmailLayout("INFORMASI AKUN", "#2563eb", title, subtitle, mainContent, "Masuk ke Akun Catavor", "/login")
	return
}

// BuildInvestigationNoticeEmail notifies a merchant owner when a compliance report against their catalog/item enters active investigation.
func BuildInvestigationNoticeEmail(storeTitle, targetEntityName, reasonLabel, officialNotes, reportNumber, storeSlug string) (subject string, bodyHTML string) {
	subject = fmt.Sprintf("[Catavor Kepatuhan] Pemberitahuan Peninjauan Laporan #%s pada '%s'", reportNumber, storeTitle)
	title := "Katalog Sedang Dalam Proses Peninjauan"
	subtitle := fmt.Sprintf("Pemberitahuan Resmi Investigasi Berkas #%s", reportNumber)

	rows := []emailLedgerRow{
		{Label: "Nomor Berkas", ValueHTML: "#" + html.EscapeString(reportNumber), Monospace: true},
		{Label: "Entitas Ditinjau", ValueHTML: html.EscapeString(targetEntityName)},
		{Label: "Kategori Laporan", ValueHTML: html.EscapeString(reasonLabel), ValueColor: "#1d4ed8"},
		{Label: "Status", ValueHTML: "Sedang Dalam Investigasi Tim Kepatuhan", ValueColor: "#0284c7"},
	}
	if cleanNotes := strings.TrimSpace(officialNotes); cleanNotes != "" {
		rows = append(rows, emailLedgerRow{Label: "Catatan Resmi", ValueHTML: fmt.Sprintf(`<em>"%s"</em>`, html.EscapeString(cleanNotes))})
	}

	helpURL := "/catalogs"
	if strings.TrimSpace(storeSlug) != "" {
		helpURL = fmt.Sprintf("/%s/admin/help", storeSlug)
	}

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo Pengelola <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Tim Kepatuhan Catavor menginformasikan bahwa laporan nomor <strong>#%s</strong> terkait <strong>%s</strong> saat ini sedang memasuki tahap <strong>investigasi dan verifikasi</strong>.</p>

	%s

	%s
	`,
		html.EscapeString(storeTitle),
		html.EscapeString(reportNumber),
		html.EscapeString(targetEntityName),
		buildEmailLedgerCard(rows),
		buildEmailCalloutBox("info", "Status Operasional Selama Investigasi",
			"Selama proses peninjauan berlangsung, katalog Anda tetap beroperasi sesuai status saat ini. Pastikan informasi produk dan kepatuhan konten telah sesuai dengan Pedoman Komunitas Catavor. Anda akan menerima pemberitahuan resmi kembali setelah peninjauan selesai."),
	)

	bodyHTML = wrapEmailLayout("INVESTIGASI AKTIF", "#0284c7", title, subtitle, mainContent, "Buka Pusat Bantuan Katalog", helpURL)
	return
}

// BuildAppealReceivedEmail confirms receipt of a merchant's formal compliance appeal submission.
func BuildAppealReceivedEmail(recipientName, storeTitle, ticketNumber, caseNumber, storeSlug string) (subject string, bodyHTML string) {
	subject = fmt.Sprintf("[Catavor Kepatuhan] Pengajuan Banding #%s Telah Diterima", ticketNumber)
	title := "Pengajuan Banding Anda Telah Kami Terima"
	subtitle := fmt.Sprintf("Konfirmasi Antrean Peninjauan Banding #%s", ticketNumber)

	displayName := strings.TrimSpace(recipientName)
	if displayName == "" {
		displayName = "Pengelola " + storeTitle
	}
	rows := []emailLedgerRow{
		{Label: "Nomor Tiket Banding", ValueHTML: "#" + html.EscapeString(ticketNumber), Monospace: true},
		{Label: "Nama Katalog", ValueHTML: html.EscapeString(storeTitle)},
	}
	if strings.TrimSpace(caseNumber) != "" {
		rows = append(rows, emailLedgerRow{Label: "Referensi Kasus", ValueHTML: "#" + html.EscapeString(strings.TrimPrefix(caseNumber, "#")), Monospace: true})
	}
	rows = append(rows,
		emailLedgerRow{Label: "Estimasi Peninjauan", ValueHTML: "Maksimal 2x24 jam kerja", ValueColor: "#1d4ed8"},
		emailLedgerRow{Label: "Status Saat Ini", ValueHTML: "Diterima - Menunggu Peninjauan Tim Kepatuhan", ValueColor: "#b45309"},
	)

	ticketURL := fmt.Sprintf("/admin/help?ticket=%s", ticketNumber)
	if strings.TrimSpace(storeSlug) != "" {
		ticketURL = fmt.Sprintf("/%s/admin/help?ticket=%s", storeSlug, ticketNumber)
	}

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Pengajuan banding kepatuhan untuk katalog <strong>%s</strong> telah berhasil kami catat dalam sistem dan diteruskan ke antrean Tim Kepatuhan Catavor.</p>

	%s

	%s
	`,
		html.EscapeString(displayName),
		html.EscapeString(storeTitle),
		buildEmailLedgerCard(rows),
		buildEmailCalloutBox("info", "Alur Peninjauan Banding",
			"Tim Kepatuhan akan meninjau klarifikasi dan bukti yang Anda kirimkan dalam estimasi <strong>2x24 jam kerja</strong>. Selama banding aktif, katalog Anda tidak akan terkena eskalasi otomatis. Keputusan resmi akan dikirim melalui email dan notifikasi dashboard."),
	)

	bodyHTML = wrapEmailLayout("BANDING DITERIMA", "#0284c7", title, subtitle, mainContent, "Pantau Status Banding", ticketURL)
	return
}

// BuildAppealRejectedEmail notifies a merchant when their compliance appeal is formally rejected.
func BuildAppealRejectedEmail(recipientName, storeTitle, ticketNumber, caseNumber, officialReason, storeSlug string, decidedAt time.Time, suspendedUntil *time.Time, suspendDaysRemaining int) (subject string, bodyHTML string) {
	subject = fmt.Sprintf("[Catavor Kepatuhan] Keputusan Banding #%s: Permohonan Ditolak", ticketNumber)
	title := "Keputusan Banding Kepatuhan: Ditolak"
	subtitle := fmt.Sprintf("Pemberitahuan Resmi Hasil Evaluasi Banding #%s", ticketNumber)

	displayName := strings.TrimSpace(recipientName)
	if displayName == "" {
		displayName = "Pengelola " + storeTitle
	}
	reasonText := strings.TrimSpace(officialReason)
	if reasonText == "" {
		reasonText = "Klarifikasi atau bukti yang dilampirkan belum memenuhi persyaratan pemulihan berdasarkan Pedoman Komunitas Catavor."
	}
	if decidedAt.IsZero() {
		decidedAt = time.Now().UTC()
	}
	decidedWIB := FormatTimestampInTimezone(decidedAt, DefaultStoreTimezone, "02 Jan 2006, 15:04")

	sanctionPeriodLabel := "Penangguhan masih berlaku (lihat status terbaru di Pusat Kepatuhan)"
	if suspendedUntil != nil && !suspendedUntil.IsZero() {
		untilStr := FormatTimestampInTimezone(*suspendedUntil, DefaultStoreTimezone, "02 Jan 2006, 15:04")
		if suspendDaysRemaining > 0 {
			sanctionPeriodLabel = fmt.Sprintf("Tersisa %d hari (s/d %s)", suspendDaysRemaining, untilStr)
		} else {
			sanctionPeriodLabel = fmt.Sprintf("Berakhir %s", untilStr)
		}
	} else if suspendDaysRemaining > 0 {
		sanctionPeriodLabel = fmt.Sprintf("Tersisa %d hari masa penangguhan", suspendDaysRemaining)
	}

	rows := []emailLedgerRow{
		{Label: "Nomor Tiket Banding", ValueHTML: "#" + html.EscapeString(ticketNumber), Monospace: true},
		{Label: "Nama Katalog", ValueHTML: html.EscapeString(storeTitle)},
	}
	if strings.TrimSpace(caseNumber) != "" {
		rows = append(rows, emailLedgerRow{Label: "Referensi Kasus", ValueHTML: "#" + html.EscapeString(strings.TrimPrefix(caseNumber, "#")), Monospace: true})
	}
	rows = append(rows,
		emailLedgerRow{Label: "Keputusan Banding", ValueHTML: "DITOLAK", ValueColor: "#be123c"},
		emailLedgerRow{Label: "Waktu Keputusan", ValueHTML: html.EscapeString(decidedWIB)},
		emailLedgerRow{Label: "Sisa Masa Sanksi", ValueHTML: html.EscapeString(sanctionPeriodLabel)},
		emailLedgerRow{Label: "Alasan Resmi", ValueHTML: fmt.Sprintf(`<em>"%s"</em>`, html.EscapeString(reasonText))},
	)

	ticketURL := fmt.Sprintf("/admin/help?ticket=%s", ticketNumber)
	if strings.TrimSpace(storeSlug) != "" {
		ticketURL = fmt.Sprintf("/%s/admin/help?ticket=%s", storeSlug, ticketNumber)
	}

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Setelah meninjau pernyataan dan dokumen pendukung pada pengajuan banding <strong>#%s</strong> untuk katalog <strong>%s</strong>, Tim Kepatuhan menetapkan bahwa <strong>permohonan banding belum dapat disetujui</strong>.</p>

	%s

	%s
	`,
		html.EscapeString(displayName),
		html.EscapeString(ticketNumber),
		html.EscapeString(storeTitle),
		buildEmailLedgerCard(rows),
		buildEmailCalloutBox("warning", "Langkah Selanjutnya & Batasan Pengajuan Ulang",
			`<ul style="margin: 4px 0 0 0; padding-left: 18px; line-height: 1.65;">
				<li style="margin-bottom: 4px;">Status penangguhan katalog Anda tetap berlaku sesuai jadwal sanksi di atas.</li>
				<li style="margin-bottom: 4px;"><strong>Ketentuan Pengajuan Ulang:</strong> Anda dapat mengajukan klarifikasi baru setelah masa tunggu <strong>24 jam</strong> (maksimal <strong>2 kali banding</strong> pada satu episode penangguhan).</li>
				<li>Pastikan Anda menyertakan bukti perbaikan yang konkret agar evaluasi berikutnya dapat diproses lebih cepat.</li>
			</ul>`),
	)

	bodyHTML = wrapEmailLayout("KEPUTUSAN BANDING", "#be123c", title, subtitle, mainContent, "Lihat Riwayat Banding", ticketURL)
	return
}

// BuildTicketCreatedEmail confirms creation of a merchant support ticket.
func BuildTicketCreatedEmail(recipientName, storeTitle, ticketNumber, ticketSubject, categoryLabel, storeSlug string) (subject string, bodyHTML string) {
	subject = fmt.Sprintf("[Catavor Bantuan] Tiket #%s Berhasil Dibuat: %s", ticketNumber, ticketSubject)
	title := "Tiket Bantuan Anda Berhasil Dibuat"
	subtitle := fmt.Sprintf("Konfirmasi Penerimaan Tiket Layanan Pelanggan #%s", ticketNumber)

	displayName := strings.TrimSpace(recipientName)
	if displayName == "" {
		displayName = "Pengelola " + storeTitle
	}
	ticketURL := fmt.Sprintf("/admin/help?ticket=%s", ticketNumber)
	if strings.TrimSpace(storeSlug) != "" {
		ticketURL = fmt.Sprintf("/%s/admin/help?ticket=%s", storeSlug, ticketNumber)
	}

	rows := []emailLedgerRow{
		{Label: "Nomor Tiket", ValueHTML: "#" + html.EscapeString(ticketNumber), Monospace: true},
		{Label: "Subjek", ValueHTML: html.EscapeString(ticketSubject)},
		{Label: "Kategori", ValueHTML: html.EscapeString(categoryLabel)},
		{Label: "Waktu Dibuat", ValueHTML: FormatIndonesianDateTime(time.Now().UTC(), DefaultStoreTimezone)},
		{Label: "Status", ValueHTML: "Menunggu Tanggapan Tim Support", ValueColor: "#1d4ed8"},
	}

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Terima kasih telah menghubungi Tim Dukungan Pelanggan Catavor. Tiket bantuan Anda untuk katalog <strong>%s</strong> telah kami terima dengan rincian berikut:</p>

	%s

	<p style="margin: 0 0 10px 0; font-size: 12.5px; color: #475569;">Tim kami akan segera meninjau dan membalas pesan Anda. Anda dapat memantau percakapan atau menambahkan lampiran kapan saja melalui tombol di bawah ini.</p>
	`,
		html.EscapeString(displayName),
		html.EscapeString(storeTitle),
		buildEmailLedgerCard(rows),
	)

	bodyHTML = wrapEmailLayout("TIKET BANTUAN", "#4f46e5", title, subtitle, mainContent, "Buka Ruang Tiket", ticketURL)
	return
}

// BuildAdditionalStoreWelcomeEmail welcomes an existing merchant who created an additional catalog profile.
func BuildAdditionalStoreWelcomeEmail(ownerName, storeTitle, storeSlug, planName string, maxItems int) (subject string, bodyHTML string) {
	subject = fmt.Sprintf("[Catavor Selamat Datang] Katalog Tambahan '%s' Berhasil Dibuat", storeTitle)
	title := "Katalog Baru Anda Siap Digunakan"
	subtitle := fmt.Sprintf("Selamat datang untuk profil katalog tambahan '%s'", storeTitle)

	displayOwner := strings.TrimSpace(ownerName)
	if displayOwner == "" {
		displayOwner = "Pengelola Catavor"
	}
	if strings.TrimSpace(planName) == "" {
		planName = "Gratis Terbatas"
	}
	adminURL := fmt.Sprintf("/%s/admin", storeSlug)
	publicURL := fmt.Sprintf("%s/%s", getBaseURL(), storeSlug)

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Katalog tambahan Anda <strong>%s</strong> telah berhasil dibuat dan langsung aktif di akun Catavor Anda.</p>

	%s

	%s
	`,
		html.EscapeString(displayOwner),
		html.EscapeString(storeTitle),
		buildEmailLedgerCard([]emailLedgerRow{
			{Label: "Nama Katalog", ValueHTML: html.EscapeString(storeTitle)},
			{Label: "Tautan Publik", ValueHTML: html.EscapeString(publicURL), Monospace: true},
			{Label: "Paket Awal", ValueHTML: html.EscapeString(planName), ValueColor: "#1d4ed8"},
			{Label: "Kuota Item", ValueHTML: html.EscapeString(formatEmailQuotaItems(maxItems))},
		}),
		buildEmailCalloutBox("success", "Langkah Mulai Cepat",
			`<ul style="margin: 4px 0 0 0; padding-left: 18px; line-height: 1.65;">
				<li>Lengkapi profil, logo, dan informasi Tentang Kami untuk katalog baru ini.</li>
				<li>Tambahkan item pertama Anda dan bagikan tautan etalase publik ke pelanggan.</li>
				<li>Anda dapat berpindah antarkatalog kapan saja lewat menu daftar katalog di dashboard.</li>
			</ul>`),
	)

	bodyHTML = wrapEmailLayout("KATALOG BARU AKTIF", "#059669", title, subtitle, mainContent, "Kelola Katalog Baru", adminURL)
	return
}

// BuildPaymentRefundedEmail notifies a merchant when a subscription or ad payment has been refunded.
func BuildPaymentRefundedEmail(recipientName, storeTitle, orderNumber, itemLabel, amountFormatted, storeSlug string) (subject string, bodyHTML string) {
	subject = fmt.Sprintf("[Catavor Tagihan] Pengembalian Dana (Refund) untuk Invoice %s", orderNumber)
	title := "Konfirmasi Pengembalian Dana (Refund)"
	subtitle := fmt.Sprintf("Pembaruan Status Transaksi Invoice %s", orderNumber)

	displayName := strings.TrimSpace(recipientName)
	if displayName == "" {
		displayName = "Pengelola " + storeTitle
	}
	billingURL := subscriptionStoreAdminURL(storeSlug)

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Kami menginformasikan bahwa transaksi pada invoice <strong>%s</strong> untuk katalog <strong>%s</strong> telah diproses dengan status <strong>Pengembalian Dana (Refunded)</strong>.</p>

	%s

	%s
	`,
		html.EscapeString(displayName),
		html.EscapeString(orderNumber),
		html.EscapeString(storeTitle),
		buildEmailLedgerCard([]emailLedgerRow{
			{Label: "Nomor Invoice", ValueHTML: html.EscapeString(orderNumber), Monospace: true},
			{Label: "Layanan / Produk", ValueHTML: html.EscapeString(itemLabel)},
			{Label: "Nominal Refund", ValueHTML: html.EscapeString(amountFormatted), ValueColor: "#047857"},
			{Label: "Waktu Pembaruan", ValueHTML: FormatIndonesianDateTime(time.Now().UTC(), DefaultStoreTimezone)},
			{Label: "Status Transaksi", ValueHTML: "REFUNDED (DANA DIKEMBALIKAN)", ValueColor: "#0284c7"},
		}),
		buildEmailCalloutBox("info", "Penyesuaian Layanan & Estimasi Pencairan",
			"Status layanan atau paket terkait invoice ini telah disesuaikan secara otomatis. Estimasi dana masuk ke rekening atau metode pembayaran asal mengikuti ketentuan kanal pembayaran terkait (umumnya 1–7 hari kerja). Hubungi Pusat Bantuan bila memerlukan konfirmasi lebih lanjut."),
	)

	bodyHTML = wrapEmailLayout("REFUND DIPROSES", "#0284c7", title, subtitle, mainContent, "Lihat Riwayat Transaksi", billingURL)
	return
}
