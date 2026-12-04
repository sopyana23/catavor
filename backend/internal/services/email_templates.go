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
					break
				}
				if strings.HasPrefix(lower, "https://") || strings.HasPrefix(lower, "http://") {
					res.LogoURL = cand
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
	noticeHeading = fmt.Sprintf("Pemberitahuan Otomatis Sistem %s", brand)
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
	storeTitle, logoURL := ResolveEmailPlatformBranding()
	safeTitle := html.EscapeString(storeTitle)
	if logoURL != "" {
		safeLogo := html.EscapeString(logoURL)
		return fmt.Sprintf(`<td style="vertical-align: middle;"><img src="%s" alt="%s" height="32" style="height: 32px; width: auto; max-width: 170px; display: block; border: 0;" /></td>`, safeLogo, safeTitle)
	}
	return fmt.Sprintf(`<td style="vertical-align: middle;"><span style="font-size: 17px; font-weight: 900; letter-spacing: 0.06em; color: #38bdf8;">%s</span></td>`, strings.ToUpper(safeTitle))
}

// getBaseURL returns the configured application base URL (e.g., http://localhost:8000)
func getBaseURL() string {
	url := strings.TrimRight(os.Getenv("APP_URL"), "/")
	if url == "" {
		url = "http://localhost:8000"
	}
	return url
}

// wrapEmailLayout encapsulates email content within a modern, mobile-friendly responsive HTML container
func wrapEmailLayout(badgeText, badgeBgColor, title, subtitle, mainContent, ctaButtonLabel, ctaButtonURL string) string {
	baseURL := getBaseURL()
	currentYear := time.Now().Year()
	noticeHeading, copyrightLine := ResolveEmailPlatformFooter(currentYear)

	ctaHTML := ""
	if ctaButtonLabel != "" && ctaButtonURL != "" {
		if !strings.HasPrefix(ctaButtonURL, "http://") && !strings.HasPrefix(ctaButtonURL, "https://") {
			ctaButtonURL = baseURL + "/" + strings.TrimLeft(ctaButtonURL, "/")
		}
		ctaHTML = fmt.Sprintf(`
		<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="margin: 22px 0 6px 0;">
			<tr>
				<td align="center">
					<!--[if mso]>
					<v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="%s" style="height:44px;v-text-anchor:middle;width:280px;" arcsize="18%%" stroke="f" fillcolor="#2563eb">
					<w:anchorlock/>
					<center style="color:#ffffff;font-family:sans-serif;font-size:14px;font-weight:bold;">%s</center>
					</v:roundrect>
					<![endif]-->
					<!--[if !mso]><!-- -->
					<a href="%s" target="_blank" class="cta-btn" style="display: block; width: 100%%; max-width: 380px; box-sizing: border-box; text-align: center; background-color: #2563eb; color: #ffffff; text-decoration: none; padding: 13px 20px; border-radius: 8px; font-weight: 700; font-size: 13.5px; letter-spacing: 0.01em; box-shadow: 0 4px 12px rgba(37, 99, 235, 0.28);">
						%s
					</a>
					<!--<![endif]-->
				</td>
			</tr>
		</table>`, html.EscapeString(ctaButtonURL), html.EscapeString(ctaButtonLabel), html.EscapeString(ctaButtonURL), html.EscapeString(ctaButtonLabel))
	}

	return fmt.Sprintf(`<!DOCTYPE html>
<html lang="id" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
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
    @media only screen and (max-width: 600px) {
      .outer-wrap {
        padding: 6px 0 !important;
      }
      .card-wrap {
        width: 100%% !important;
        max-width: 100%% !important;
        border-radius: 8px !important;
      }
      .header-pad {
        padding: 20px 16px !important;
      }
      .body-pad {
        padding: 20px 16px !important;
      }
      .footer-pad {
        padding: 16px 16px !important;
      }
      .title-text {
        font-size: 17.5px !important;
        line-height: 1.35 !important;
      }
      .inner-card-pad {
        padding: 12px 12px !important;
      }
      .cta-btn {
        width: 100%% !important;
        max-width: 100%% !important;
        padding: 14px 16px !important;
      }
    }
  </style>
</head>
<body style="margin: 0; padding: 0; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased; color: #1e293b;">
  <!-- Outer Table Container -->
  <table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" class="outer-wrap" style="background-color: #f1f5f9; padding: 12px 4px; margin: 0; width: 100%%;">
    <tr>
      <td align="center" style="padding: 0;">
        <!-- Main Card Container -->
        <table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" class="card-wrap" style="max-width: 580px; width: 100%%; margin: 0 auto; background-color: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #cbd5e1; box-shadow: 0 4px 16px -2px rgba(15, 23, 42, 0.06);">
          
          <!-- Header Branding -->
          <tr>
            <td class="header-pad" style="background-color: #0f172a; padding: 22px 20px; border-bottom: 2px solid #1e293b;">
              <table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="padding-bottom: 16px;">
                    <table role="presentation" border="0" cellpadding="0" cellspacing="0">
                      <tr>
                        `+BuildEmailHeaderBrandCell()+`
                        <td style="vertical-align: middle; padding-left: 10px;">
                          <span style="font-size: 11px; color: #94a3b8; font-weight: 500; border-left: 1px solid #334155; padding-left: 10px; line-height: 1; white-space: nowrap;">Platform Katalog Digital</span>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td>
                    <div style="margin-bottom: 10px;">
                      <span style="display: inline-block; background-color: %s; color: #ffffff; font-size: 10px; font-weight: 800; letter-spacing: 0.04em; text-transform: uppercase; padding: 4px 9px; border-radius: 4px;">
                        %s
                      </span>
                    </div>
                    <h1 class="title-text" style="margin: 0 0 6px 0; font-size: 18px; font-weight: 800; color: #ffffff; line-height: 1.35; letter-spacing: -0.01em;">%s</h1>
                    <p style="margin: 0; font-size: 12.5px; color: #94a3b8; line-height: 1.45;">%s</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Content Body -->
          <tr>
            <td class="body-pad" style="padding: 22px 20px 20px 20px; font-size: 13.5px; line-height: 1.65; color: #334155;">
              %s
              %s
            </td>
          </tr>

          <!-- Footer Security & Disclaimers -->
          <tr>
            <td class="footer-pad" style="background-color: #f8fafc; padding: 18px 20px; border-top: 1px solid #e2e8f0; font-size: 11.5px; color: #64748b; line-height: 1.55;">
              <table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <p style="margin: 0 0 4px 0; font-weight: 700; color: #475569;">%s</p>
                    <p style="margin: 0 0 8px 0;">Email ini dikirimkan secara resmi terkait status akun atau tiket dukungan Anda. Harap tidak membalas email ini secara langsung.</p>
                    <p style="margin: 0; font-size: 11px; color: #94a3b8;">%s</p>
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
</html>`, html.EscapeString(title), badgeBgColor, html.EscapeString(badgeText), html.EscapeString(title), html.EscapeString(subtitle), mainContent, ctaHTML, html.EscapeString(noticeHeading), copyrightLine)
}

// BuildBannedEmail creates a high-end corporate compliance notice when a single store catalog is permanently banned.
func BuildBannedEmail(storeTitle, reasonLabel, adminNotes, reportNumber, userEmail string) (subject string, bodyHTML string) {
	subject = fmt.Sprintf("[Catavor Kepatuhan] Keputusan Penonaktifan Permanen Profil Katalog '%s' - #%s", storeTitle, reportNumber)
	title := "Penonaktifan Permanen Profil Katalog"
	subtitle := fmt.Sprintf("Surat Keputusan Resmi Tim Kepatuhan & Keamanan #%s", reportNumber)

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo Rekan Pengelola <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Berdasarkan peninjauan menyeluruh dan audit kepatuhan atas laporan nomor <strong>#%s</strong>, Tim Kepatuhan Catavor memutuskan untuk <strong>menonaktifkan secara permanen</strong> profil katalog di bawah ini:</p>

	<!-- Case Breakdown Card -->
	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #f8fafc; border-radius: 8px; border: 1px solid #e2e8f0; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 12px 14px;">
				<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="font-size: 12.5px; line-height: 1.6;">
					<tr>
						<td width="33%%" style="padding: 6px 0; color: #64748b; font-size: 12px; font-weight: 600; vertical-align: top; border-bottom: 1px solid #e2e8f0;">Nomor Berkas</td>
						<td width="67%%" style="padding: 6px 0 6px 10px; color: #0f172a; font-size: 12.5px; font-weight: 700; vertical-align: top; border-bottom: 1px solid #e2e8f0;">#%s</td>
					</tr>
					<tr>
						<td style="padding: 6px 0; color: #64748b; font-size: 12px; font-weight: 600; vertical-align: top; border-bottom: 1px solid #e2e8f0;">Nama Katalog</td>
						<td style="padding: 6px 0 6px 10px; color: #0f172a; font-size: 12.5px; font-weight: 700; vertical-align: top; border-bottom: 1px solid #e2e8f0;">%s</td>
					</tr>
					<tr>
						<td style="padding: 6px 0; color: #64748b; font-size: 12px; font-weight: 600; vertical-align: top; border-bottom: 1px solid #e2e8f0;">Pelanggaran</td>
						<td style="padding: 6px 0 6px 10px; color: #b91c1c; font-size: 12.5px; font-weight: 700; vertical-align: top; border-bottom: 1px solid #e2e8f0;">%s</td>
					</tr>
					<tr>
						<td style="padding: 6px 0; color: #64748b; font-size: 12px; font-weight: 600; vertical-align: top; border-bottom: 1px solid #e2e8f0;">Catatan Resmi</td>
						<td style="padding: 6px 0 6px 10px; color: #334155; font-size: 12px; font-style: italic; vertical-align: top; border-bottom: 1px solid #e2e8f0;">"%s"</td>
					</tr>
					<tr>
						<td style="padding: 6px 0; color: #64748b; font-size: 12px; font-weight: 600; vertical-align: top;">Status</td>
						<td style="padding: 6px 0 6px 10px; color: #be123c; font-size: 12.5px; font-weight: 800; vertical-align: top;">DITUTUP PERMANEN (BANNED)</td>
					</tr>
				</table>
			</td>
		</tr>
	</table>

	<!-- Multi-Store Account Protection Notice (CRITICAL BEST PRACTICE) -->
	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #eff6ff; border-radius: 8px; border-left: 4px solid #3b82f6; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 12px 14px; font-size: 12.5px; line-height: 1.55; color: #1e40af;">
				<strong style="display: block; margin-bottom: 4px; color: #1d4ed8; font-size: 13px;">Pemberitahuan Status Akun & Profil Lain Anda:</strong>
				Sanksi penonaktifan ini <strong>berlaku khusus untuk profil katalog "%s"</strong>. Akun kepemilikan Anda (<em>%s</em>) serta <strong>seluruh profil katalog bisnis Anda yang lain tetap aman, aktif, dan dapat dikelola normal</strong> tanpa hambatan di platform Catavor.
			</td>
		</tr>
	</table>

	<p style="margin: 0 0 10px 0; font-size: 12.5px; color: #475569;">Nama slug katalog ini telah dinonaktifkan dari akses publik demi menjaga integritas ekosistem komunitas. Jika Anda memiliki pertanyaan atau memerlukan klarifikasi, Anda dapat mengakses menu Pusat Bantuan di Portal Pengelola.</p>
	`, html.EscapeString(storeTitle), html.EscapeString(reportNumber), html.EscapeString(reportNumber), html.EscapeString(storeTitle), html.EscapeString(reasonLabel), html.EscapeString(adminNotes), html.EscapeString(storeTitle), html.EscapeString(userEmail))

	bodyHTML = wrapEmailLayout("KEPUTUSAN KEPATUHAN", "#be123c", title, subtitle, mainContent, "Buka Portal Katalog Catavor", "/catalogs")
	return
}

// BuildSuspendedEmail creates an urgent notification when a store catalog is temporarily suspended.
func BuildSuspendedEmail(storeTitle, reasonLabel, adminNotes, reportNumber, storeSlug string) (subject string, bodyHTML string) {
	subject = fmt.Sprintf("[Catavor Kepatuhan] Pemberitahuan Penangguhan Operasional Katalog '%s' - #%s", storeTitle, reportNumber)
	title := "Penangguhan Operasional Profil Katalog"
	subtitle := fmt.Sprintf("Tindakan Penonaktifan Sementara Laporan Kepatuhan #%s", reportNumber)

	appealURL := fmt.Sprintf("/%s/admin/help", storeSlug)

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo Pengelola Katalog <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Kami menginformasikan bahwa profil katalog Anda saat ini sedang <strong>dinonaktifkan sementara (Suspended)</strong> oleh Tim Kepatuhan Catavor guna menindaklanjuti laporan nomor <strong>#%s</strong>.</p>

	<!-- Details Card -->
	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #fffbeb; border-radius: 8px; border: 1px solid #fde68a; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 12px 14px;">
				<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="font-size: 12.5px; line-height: 1.6;">
					<tr>
						<td width="33%%" style="padding: 6px 0; color: #92400e; font-size: 12px; font-weight: 600; vertical-align: top; border-bottom: 1px solid #fef3c7;">Nomor Berkas</td>
						<td width="67%%" style="padding: 6px 0 6px 10px; color: #0f172a; font-size: 12.5px; font-weight: 700; vertical-align: top; border-bottom: 1px solid #fef3c7;">#%s</td>
					</tr>
					<tr>
						<td style="padding: 6px 0; color: #92400e; font-size: 12px; font-weight: 600; vertical-align: top; border-bottom: 1px solid #fef3c7;">Nama Katalog</td>
						<td style="padding: 6px 0 6px 10px; color: #0f172a; font-size: 12.5px; font-weight: 700; vertical-align: top; border-bottom: 1px solid #fef3c7;">%s</td>
					</tr>
					<tr>
						<td style="padding: 6px 0; color: #92400e; font-size: 12px; font-weight: 600; vertical-align: top; border-bottom: 1px solid #fef3c7;">Alasan</td>
						<td style="padding: 6px 0 6px 10px; color: #b45309; font-size: 12.5px; font-weight: 700; vertical-align: top; border-bottom: 1px solid #fef3c7;">%s</td>
					</tr>
					<tr>
						<td style="padding: 6px 0; color: #92400e; font-size: 12px; font-weight: 600; vertical-align: top;">Catatan</td>
						<td style="padding: 6px 0 6px 10px; color: #451a03; font-size: 12px; font-style: italic; vertical-align: top;">"%s"</td>
					</tr>
				</table>
			</td>
		</tr>
	</table>

	<!-- Impact Points -->
	<p style="margin: 0 0 8px 0; font-weight: 700; color: #0f172a; font-size: 13px;">Batasan yang berlaku selama penangguhan sementara:</p>
	<ul style="margin: 0 0 16px 0; padding-left: 18px; font-size: 12.5px; color: #475569; line-height: 1.65;">
		<li style="margin-bottom: 6px;">Etalase publik Anda dinonaktifkan sementara dari akses publik & mesin pencari.</li>
		<li style="margin-bottom: 6px;">Seluruh data item dan informasi katalog Anda <strong>tetap tersimpan aman</strong> di sistem.</li>
		<li style="margin-bottom: 6px;">Anda memiliki <strong>hak penuh untuk mengajukan banding kepatuhan</strong> resmi dengan melampirkan klarifikasi atau bukti perbaikan.</li>
	</ul>
	`, html.EscapeString(storeTitle), html.EscapeString(reportNumber), html.EscapeString(reportNumber), html.EscapeString(storeTitle), html.EscapeString(reasonLabel), html.EscapeString(adminNotes))

	bodyHTML = wrapEmailLayout("PENANGGUHAN OPERASIONAL", "#c2410c", title, subtitle, mainContent, "Ajukan Banding Kepatuhan Resmi →", appealURL)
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

	<!-- Success Box -->
	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #ecfdf5; border-radius: 8px; border: 1px solid #a7f3d0; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 14px 16px; font-size: 12.5px; color: #065f46; line-height: 1.65;">
				<strong style="display: block; font-size: 13.5px; margin-bottom: 8px; color: #047857;">Status Katalog Anda: AKTIF & NORMAL</strong>
				• Etalase katalog Anda telah kembali dapat diakses oleh publik.<br>
				• Seluruh fitur pengelolaan item dan operasional katalog dapat digunakan kembali sepenuhnya.<br>
				• Terima kasih atas komitmen Anda dalam menjaga integritas ekosistem komunitas Catavor.
			</td>
		</tr>
	</table>
	`, html.EscapeString(storeTitle), html.EscapeString(reportNumber))

	bodyHTML = wrapEmailLayout("PEMULIHAN SELESAI", "#059669", title, subtitle, mainContent, "Buka Dashboard Katalog Saya →", catalogURL)
	return
}

// BuildWarningEmail creates an official warning notification for content policy infractions.
func BuildWarningEmail(storeTitle, targetEntityName, reasonLabel, adminNotes, reportNumber, storeSlug string) (subject string, bodyHTML string) {
	subject = fmt.Sprintf("[Catavor Kepatuhan] Peringatan Resmi Pelanggaran Konten - #%s", reportNumber)
	title := "Peringatan Resmi Kepatuhan Konten"
	subtitle := fmt.Sprintf("Surat Peringatan Penyesuaian Konten Berkas #%s", reportNumber)

	reviewURL := fmt.Sprintf("/%s/admin/items", storeSlug)

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo Pengelola <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Tim Kepatuhan Catavor telah meninjau laporan masyarakat dan menemukan indikasi ketidaksesuaian konten pada entitas: <strong>%s</strong>.</p>

	<!-- Warning Details -->
	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #fffbeb; border-radius: 8px; border: 1px solid #fef08a; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 12px 14px; font-size: 12.5px; line-height: 1.65;">
				<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0">
					<tr>
						<td width="33%%" style="padding: 5px 0; color: #854d0e; font-size: 12px; font-weight: 600; vertical-align: top; border-bottom: 1px solid #fef9c3;">Entitas</td>
						<td width="67%%" style="padding: 5px 0 5px 10px; color: #0f172a; font-size: 12.5px; font-weight: 700; vertical-align: top; border-bottom: 1px solid #fef9c3;">%s</td>
					</tr>
					<tr>
						<td style="padding: 5px 0; color: #854d0e; font-size: 12px; font-weight: 600; vertical-align: top; border-bottom: 1px solid #fef9c3;">Kategori Isu</td>
						<td style="padding: 5px 0 5px 10px; color: #0f172a; font-size: 12.5px; font-weight: 700; vertical-align: top; border-bottom: 1px solid #fef9c3;">%s</td>
					</tr>
					<tr>
						<td style="padding: 5px 0; color: #854d0e; font-size: 12px; font-weight: 600; vertical-align: top;">Catatan</td>
						<td style="padding: 5px 0 5px 10px; color: #713f12; font-size: 12px; font-style: italic; vertical-align: top;">"%s"</td>
					</tr>
				</table>
			</td>
		</tr>
	</table>

	<p style="margin: 0 0 12px 0; font-size: 12.5px; color: #475569;">Peringatan ini merupakan teguran resmi pembinaan kepatuhan tanpa penonaktifan item ataupun pembekuan profil katalog. Item dan profil katalog Anda tetap aktif normal. Mohon lakukan peninjauan mandiri terhadap materi gambar, deskripsi, atau spesifikasi item terkait agar senantiasa selaras dengan Pedoman Komunitas Platform Catavor guna mencegah penjatuhan sanksi di masa mendatang.</p>
	`, html.EscapeString(storeTitle), html.EscapeString(targetEntityName), html.EscapeString(targetEntityName), html.EscapeString(reasonLabel), html.EscapeString(adminNotes))

	bodyHTML = wrapEmailLayout("PERINGATAN RESMI", "#a16207", title, subtitle, mainContent, "Tinjau Item di Inventaris →", reviewURL)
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

	<!-- Ticket Meta Box -->
	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #f8fafc; border-radius: 8px; border: 1px solid #e2e8f0; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 12px 14px; font-size: 12.5px; line-height: 1.6;">
				<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0">
					<tr>
						<td width="30%%" style="padding: 5px 0; color: #64748b; font-size: 12px; font-weight: 600; vertical-align: top; border-bottom: 1px solid #e2e8f0;">Nomor Tiket</td>
						<td width="70%%" style="padding: 5px 0 5px 10px; color: #0f172a; font-size: 12.5px; font-weight: 700; vertical-align: top; border-bottom: 1px solid #e2e8f0;">#%s</td>
					</tr>
					<tr>
						<td style="padding: 5px 0; color: #64748b; font-size: 12px; font-weight: 600; vertical-align: top; border-bottom: 1px solid #e2e8f0;">Subjek Kendala</td>
						<td style="padding: 5px 0 5px 10px; color: #0f172a; font-size: 12.5px; font-weight: 700; vertical-align: top; border-bottom: 1px solid #e2e8f0;">%s</td>
					</tr>
					<tr>
						<td style="padding: 5px 0; color: #64748b; font-size: 12px; font-weight: 600; vertical-align: top;">Petugas CS</td>
						<td style="padding: 5px 0 5px 10px; color: #2563eb; font-size: 12.5px; font-weight: 700; vertical-align: top;">%s</td>
					</tr>
				</table>
			</td>
		</tr>
	</table>

	<!-- Agent Message Quote Box -->
	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #f1f5f9; border-radius: 8px; border-left: 4px solid #4f46e5; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 14px 16px; font-size: 13px; line-height: 1.65; color: #1e293b;">
				<strong style="display: block; font-size: 11.5px; color: #4338ca; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 6px;">Pesan Balasan CS:</strong>
				%s
			</td>
		</tr>
	</table>

	<p style="margin: 0 0 10px 0; font-size: 12.5px; color: #475569;">Jika Anda membutuhkan penjelasan tambahan atau ingin melampirkan berkas bukti, silakan klik tombol di bawah ini untuk membuka dan membalas langsung di ruang tiket.</p>
	`, html.EscapeString(recipientName), html.EscapeString(ticketNumber), html.EscapeString(ticketSubject), html.EscapeString(agentName), nl2br(html.EscapeString(agentMessage)))

	bodyHTML = wrapEmailLayout("LAYANAN PELANGGAN", "#4f46e5", title, subtitle, mainContent, "Buka & Balas Tiket Bantuan →", ticketURL)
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

	<!-- Report Summary Box -->
	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #f8fafc; border-radius: 8px; border: 1px solid #e2e8f0; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 12px 14px; font-size: 12.5px; line-height: 1.6;">
				<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0">
					<tr>
						<td width="34%%" style="padding: 5px 0; color: #64748b; font-size: 12px; font-weight: 600; vertical-align: top; border-bottom: 1px solid #e2e8f0;">Nomor Tiket</td>
						<td width="66%%" style="padding: 5px 0 5px 10px; color: #0f172a; font-size: 12.5px; font-weight: 700; vertical-align: top; border-bottom: 1px solid #e2e8f0;">#%s</td>
					</tr>
					<tr>
						<td style="padding: 5px 0; color: #64748b; font-size: 12px; font-weight: 600; vertical-align: top; border-bottom: 1px solid #e2e8f0;">Objek Terlapor</td>
						<td style="padding: 5px 0 5px 10px; color: #0f172a; font-size: 12.5px; font-weight: 700; vertical-align: top; border-bottom: 1px solid #e2e8f0;">%s <span style="font-size: 11px; color: #64748b; font-weight: normal;">(%s)</span></td>
					</tr>
					<tr>
						<td style="padding: 5px 0; color: #64748b; font-size: 12px; font-weight: 600; vertical-align: top; border-bottom: 1px solid #e2e8f0;">Dugaan Pelanggaran</td>
						<td style="padding: 5px 0 5px 10px; color: #dc2626; font-size: 12.5px; font-weight: 700; vertical-align: top; border-bottom: 1px solid #e2e8f0;">%s</td>
					</tr>
					<tr>
						<td style="padding: 5px 0; color: #64748b; font-size: 12px; font-weight: 600; vertical-align: top; border-bottom: 1px solid #e2e8f0;">Waktu Laporan</td>
						<td style="padding: 5px 0 5px 10px; color: #334155; font-size: 12px; font-weight: 600; vertical-align: top; border-bottom: 1px solid #e2e8f0;">%s</td>
					</tr>
					<tr>
						<td style="padding: 5px 0; color: #64748b; font-size: 12px; font-weight: 600; vertical-align: top;">Status Tiket</td>
						<td style="padding: 5px 0 5px 10px; color: #0284c7; font-size: 12.5px; font-weight: 700; vertical-align: top;">Sedang Dalam Antrean Peninjauan</td>
					</tr>
				</table>
			</td>
		</tr>
	</table>

	<!-- Privacy Guarantee Box -->
	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #f0fdf4; border-radius: 8px; border-left: 4px solid #16a34a; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 12px 14px; font-size: 12.5px; line-height: 1.6; color: #166534;">
				<strong style="display: block; font-size: 12px; margin-bottom: 4px; color: #15803d;">Jaminan Perlindungan Privasi Pelapor:</strong>
				Identitas dan alamat email Anda sepenuhnya dirahasiakan oleh sistem. Kami tidak akan pernah membagikan data pribadi Anda kepada pihak yang dilaporkan.
			</td>
		</tr>
	</table>

	<p style="margin: 0 0 10px 0; font-size: 12.5px; color: #475569; line-height: 1.6;">
		Tim Trust & Safety Catavor akan segera meneliti laporan ini secara objektif dalam waktu <strong>1x24 jam kerja</strong>. Anda akan menerima email pembaruan resmi ketika status pemeriksaan telah ditetapkan.
	</p>
	`, html.EscapeString(reportNumber), entityContext, targetTypeLabel, html.EscapeString(reasonLabel), html.EscapeString(reportedAt))

	bodyHTML = wrapEmailLayout("TANDA TERIMA LAPORAN", "#0284c7", title, subtitle, mainContent, "", "")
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

		<!-- Outcome Result Box -->
		<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #f0fdf4; border-radius: 8px; border-left: 4px solid #16a34a; margin-bottom: 18px;">
			<tr>
				<td class="inner-card-pad" style="padding: 14px 16px; font-size: 13px; line-height: 1.65; color: #14532d;">
					<strong style="display: block; font-size: 12px; text-transform: uppercase; letter-spacing: 0.04em; color: #166534; margin-bottom: 6px;">Hasil Peninjauan Tim Kepatuhan:</strong>
					Setelah melalui pemeriksaan bukti dan investigasi menyeluruh, laporan Anda <strong>terbukti melanggar Pedoman Komunitas Catavor</strong>. Saat ini, <strong>%s</strong>.
				</td>
			</tr>
		</table>

		<!-- Summary Meta Box -->
		<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #f8fafc; border-radius: 8px; border: 1px solid #e2e8f0; margin-bottom: 18px;">
			<tr>
				<td class="inner-card-pad" style="padding: 12px 14px; font-size: 12.5px; line-height: 1.6;">
					<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0">
						<tr>
							<td width="34%%" style="padding: 5px 0; color: #64748b; font-size: 12px; font-weight: 600; vertical-align: top; border-bottom: 1px solid #e2e8f0;">Nomor Tiket</td>
							<td width="66%%" style="padding: 5px 0 5px 10px; color: #0f172a; font-size: 12.5px; font-weight: 700; vertical-align: top; border-bottom: 1px solid #e2e8f0;">#%s</td>
						</tr>
						<tr>
							<td style="padding: 5px 0; color: #64748b; font-size: 12px; font-weight: 600; vertical-align: top; border-bottom: 1px solid #e2e8f0;">Kategori Laporan</td>
							<td style="padding: 5px 0 5px 10px; color: #0f172a; font-size: 12.5px; font-weight: 700; vertical-align: top; border-bottom: 1px solid #e2e8f0;">%s</td>
						</tr>
						<tr>
							<td style="padding: 5px 0; color: #64748b; font-size: 12px; font-weight: 600; vertical-align: top;">Status Akhir</td>
							<td style="padding: 5px 0 5px 10px; color: #16a34a; font-size: 12.5px; font-weight: 700; vertical-align: top;">Selesai - Sanksi Telah Diberlakukan</td>
						</tr>
					</table>
				</td>
			</tr>
		</table>

		<p style="margin: 0 0 10px 0; font-size: 12.5px; color: #334155; line-height: 1.6;">
			Kami mengucapkan terima kasih yang sebesar-besarnya atas kepedulian Anda. Partisipasi Anda sangat berharga dalam menjaga ekosistem informasi dan interaksi di Catavor tetap aman, jujur, dan tepercaya bagi seluruh masyarakat.
		</p>
		`, targetTypeLabel, entityName, html.EscapeString(reportNumber), actionDesc, html.EscapeString(reportNumber), html.EscapeString(reasonLabel))

		bodyHTML = wrapEmailLayout("TINDAKAN DIAMBIL", "#059669", title, subtitle, mainContent, "", "")
		return
	}

	// Skenario B: Selesai Tanpa Sanksi / Tidak Ditemukan Pelanggaran / Otomatis Ditutup
	subject = fmt.Sprintf("[Catavor Integritas] Pembaruan Laporan #%s: Hasil Peninjauan Selesai", reportNumber)
	title := "Hasil Peninjauan Laporan Komunitas"
	subtitle := fmt.Sprintf("Pemberitahuan Resmi atas Laporan Komunitas #%s", reportNumber)

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo Pengguna Komunitas Catavor,</p>
	<p style="margin: 0 0 16px 0;">Kami telah menyelesaikan peninjauan menyeluruh terhadap laporan Anda terkait %s <strong>%s</strong> (Tiket <strong>#%s</strong>).</p>

	<!-- Outcome Result Box -->
	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #f8fafc; border-radius: 8px; border-left: 4px solid #64748b; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 14px 16px; font-size: 13px; line-height: 1.65; color: #1e293b;">
				<strong style="display: block; font-size: 12px; text-transform: uppercase; letter-spacing: 0.04em; color: #475569; margin-bottom: 6px;">Catatan Peninjauan:</strong>
				Berdasarkan bukti yang tersedia dan hasil audit kepatuhan, laporan Anda telah ditinjau dan diselesaikan tanpa penerapan sanksi administratif langsung terhadap konten atau profil terlapor karena tidak ditemukan bukti pelanggaran yang cukup, atau telah diselaraskan oleh sistem otomatis integritas platform.
			</td>
		</tr>
	</table>

	<!-- Summary Meta Box -->
	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #f8fafc; border-radius: 8px; border: 1px solid #e2e8f0; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 12px 14px; font-size: 12.5px; line-height: 1.6;">
				<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0">
					<tr>
						<td width="34%%" style="padding: 5px 0; color: #64748b; font-size: 12px; font-weight: 600; vertical-align: top; border-bottom: 1px solid #e2e8f0;">Nomor Tiket</td>
						<td width="66%%" style="padding: 5px 0 5px 10px; color: #0f172a; font-size: 12.5px; font-weight: 700; vertical-align: top; border-bottom: 1px solid #e2e8f0;">#%s</td>
					</tr>
					<tr>
						<td style="padding: 5px 0; color: #64748b; font-size: 12px; font-weight: 600; vertical-align: top; border-bottom: 1px solid #e2e8f0;">Kategori Laporan</td>
						<td style="padding: 5px 0 5px 10px; color: #0f172a; font-size: 12.5px; font-weight: 700; vertical-align: top; border-bottom: 1px solid #e2e8f0;">%s</td>
					</tr>
					<tr>
						<td style="padding: 5px 0; color: #64748b; font-size: 12px; font-weight: 600; vertical-align: top;">Status Tiket</td>
						<td style="padding: 5px 0 5px 10px; color: #64748b; font-size: 12.5px; font-weight: 700; vertical-align: top;">Selesai - Tanpa Sanksi Administratif</td>
					</tr>
				</table>
			</td>
		</tr>
	</table>

	<p style="margin: 0 0 10px 0; font-size: 12.5px; color: #334155; line-height: 1.6;">
		Meskipun tidak ada penindakan langsung yang diambil saat ini, laporan Anda tetap dicatat dalam basis data sistem kepatuhan kami sebagai bahan pemantauan berkala. Terima kasih atas partisipasi aktif Anda dalam menjaga kualitas dan keamanan komunitas Catavor.
	</p>
	`, targetTypeLabel, entityName, html.EscapeString(reportNumber), html.EscapeString(reportNumber), html.EscapeString(reasonLabel))

	bodyHTML = wrapEmailLayout("HASIL PENINJAUAN", "#475569", title, subtitle, mainContent, "", "")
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

	typeRow := ""
	if itemTypeLabel != "" {
		typeRow = fmt.Sprintf(`<tr>
			<td style="padding: 5px 0; color: #92400e; font-size: 12px; font-weight: 600; vertical-align: top; border-bottom: 1px solid #fef3c7;">Tipe Katalog</td>
			<td style="padding: 5px 0 5px 10px; color: #0f172a; font-size: 12.5px; font-weight: 700; vertical-align: top; border-bottom: 1px solid #fef3c7;">%s</td>
		</tr>`, html.EscapeString(itemTypeLabel))
	}

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo Pengelola <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Berdasarkan peninjauan Tim Kepatuhan Catavor terhadap laporan masyarakat, item katalog Anda berikut ini telah <strong>dinonaktifkan sementara dari akses publik</strong> dan memerlukan perbaikan informasi:</p>

	<!-- Details Box -->
	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #fffbeb; border-radius: 8px; border: 1px solid #fde68a; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 12px 14px; font-size: 12.5px; line-height: 1.65;">
				<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0">
					<tr>
						<td width="33%%" style="padding: 5px 0; color: #92400e; font-size: 12px; font-weight: 600; vertical-align: top; border-bottom: 1px solid #fef3c7;">Nama Item</td>
						<td width="67%%" style="padding: 5px 0 5px 10px; color: #0f172a; font-size: 12.5px; font-weight: 700; vertical-align: top; border-bottom: 1px solid #fef3c7;">%s</td>
					</tr>
					%s
					<tr>
						<td style="padding: 5px 0; color: #92400e; font-size: 12px; font-weight: 600; vertical-align: top; border-bottom: 1px solid #fef3c7;">Kategori Dugaan</td>
						<td style="padding: 5px 0 5px 10px; color: #0f172a; font-size: 12.5px; font-weight: 700; vertical-align: top; border-bottom: 1px solid #fef3c7;">%s</td>
					</tr>
					<tr>
						<td style="padding: 5px 0; color: #92400e; font-size: 12px; font-weight: 600; vertical-align: top;">Arahan Moderator</td>
						<td style="padding: 5px 0 5px 10px; color: #78350f; font-size: 12px; font-weight: 600; vertical-align: top;">"%s"</td>
					</tr>
				</table>
			</td>
		</tr>
	</table>

	<!-- Action Guidance -->
	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #f8fafc; border-radius: 8px; border-left: 4px solid #f59e0b; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 12px 14px; font-size: 12.5px; line-height: 1.6; color: #1e293b;">
				<strong style="color: #b45309; display: block; margin-bottom: 4px;">Langkah Penyelesaian & Opsi Anda:</strong>
				1. <strong>Edit & Ajukan Ulang</strong>: Buka menu Inventaris, perbaiki foto/deskripsi/spesifikasi sesuai arahan di atas, lalu tekan <em>Simpan & Ajukan Tinjauan Ulang</em>.<br>
				2. <strong>Hapus Item</strong>: Jika Anda tidak berniat menampilkan item ini lagi, Anda dapat langsung menghapusnya.<br>
				3. <strong>Batas Waktu</strong>: Anda memiliki waktu <strong>30 hari</strong> untuk melakukan perbaikan sebelum item dibersihkan otomatis oleh sistem.
			</td>
		</tr>
	</table>
	`, html.EscapeString(storeTitle), html.EscapeString(targetEntityName), typeRow, html.EscapeString(reasonLabel), html.EscapeString(adminNotes))

	bodyHTML = wrapEmailLayout("PERLU PERBAIKAN", "#d97706", title, subtitle, mainContent, "Perbaiki Item Sekarang →", itemsURL)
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

	typeRow := ""
	if itemTypeLabel != "" {
		typeRow = fmt.Sprintf(`<tr>
			<td style="padding: 5px 0; color: #991b1b; font-size: 12px; font-weight: 600; vertical-align: top; border-bottom: 1px solid #fee2e2;">Tipe Katalog</td>
			<td style="padding: 5px 0 5px 10px; color: #0f172a; font-size: 12.5px; font-weight: 700; vertical-align: top; border-bottom: 1px solid #fee2e2;">%s</td>
		</tr>`, html.EscapeString(itemTypeLabel))
	}

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo Pengelola <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Item katalog Anda berikut ini telah <strong>dinonaktifkan dan dikunci</strong> oleh Tim Kepatuhan Catavor sehubungan dengan indikasi pelanggaran kebijakan komoditas atau standar integritas komunitas:</p>

	<!-- Details Box -->
	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #fef2f2; border-radius: 8px; border: 1px solid #fecaca; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 12px 14px; font-size: 12.5px; line-height: 1.65;">
				<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0">
					<tr>
						<td width="33%%" style="padding: 5px 0; color: #991b1b; font-size: 12px; font-weight: 600; vertical-align: top; border-bottom: 1px solid #fee2e2;">Nama Item</td>
						<td width="67%%" style="padding: 5px 0 5px 10px; color: #0f172a; font-size: 12.5px; font-weight: 700; vertical-align: top; border-bottom: 1px solid #fee2e2;">%s</td>
					</tr>
					%s
					<tr>
						<td style="padding: 5px 0; color: #991b1b; font-size: 12px; font-weight: 600; vertical-align: top; border-bottom: 1px solid #fee2e2;">Kategori Pelanggaran</td>
						<td style="padding: 5px 0 5px 10px; color: #0f172a; font-size: 12.5px; font-weight: 700; vertical-align: top; border-bottom: 1px solid #fee2e2;">%s</td>
					</tr>
					<tr>
						<td style="padding: 5px 0; color: #991b1b; font-size: 12px; font-weight: 600; vertical-align: top;">Alasan Moderator</td>
						<td style="padding: 5px 0 5px 10px; color: #7f1d1d; font-size: 12px; font-style: italic; vertical-align: top;">"%s"</td>
					</tr>
				</table>
			</td>
		</tr>
	</table>

	<!-- Locked Notice & Rights -->
	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #f8fafc; border-radius: 8px; border-left: 4px solid #ef4444; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 12px 14px; font-size: 12.5px; line-height: 1.6; color: #1e293b;">
				<strong style="color: #991b1b; display: block; margin-bottom: 4px;">Status Item & Opsi Penyelesaian:</strong>
				1. <strong>Fitur Edit Dinonaktifkan</strong>: Pengeditan item dikunci untuk mencegah peredaran materi yang melanggar.<br>
				2. <strong>Hak Banding Resmi (Right to Appeal)</strong>: Jika Anda memiliki dokumen keabsahan resmi (sertifikat keaslian merek, izin edar resmi, dsb.) atau terjadi kekeliruan deteksi, Anda berhak mengajukan klarifikasi banding.<br>
				3. <strong>Hapus Item</strong>: Anda dapat menghapus item dari daftar inventaris untuk menjaga skor kepatuhan profil katalog.
			</td>
		</tr>
	</table>
	`, html.EscapeString(storeTitle), html.EscapeString(targetEntityName), typeRow, html.EscapeString(reasonLabel), html.EscapeString(adminNotes))

	bodyHTML = wrapEmailLayout("ITEM DIKUNCI", "#dc2626", title, subtitle, mainContent, "Ajukan Banding Kepatuhan →", helpURL)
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

	<!-- Success Notice Box -->
	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #f0fdf4; border-radius: 8px; border: 1px solid #bbf7d0; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 14px 16px; font-size: 12.5px; line-height: 1.6; color: #166534;">
				<strong style="color: #14532d; display: block; margin-bottom: 4px;">Status Saat Ini:</strong>
				Item Anda kini sudah aktif kembali dan dapat diakses serta dicari oleh publik melalui tautan katalog digital Anda. Berkas peninjauan #%s telah ditutup.
			</td>
		</tr>
	</table>
	`, html.EscapeString(storeTitle), html.EscapeString(targetEntityName), html.EscapeString(reportNumber))

	bodyHTML = wrapEmailLayout("PERBAIKAN DISETUJUI", "#16a34a", title, subtitle, mainContent, "Lihat Item di Katalog →", catalogURL)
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

	typeRow := ""
	if itemTypeLabel != "" {
		typeRow = fmt.Sprintf(`<tr>
			<td style="padding: 5px 0; color: #991b1b; font-size: 12px; font-weight: 600; vertical-align: top; border-bottom: 1px solid #fee2e2;">Tipe Item</td>
			<td style="padding: 5px 0 5px 10px; color: #0f172a; font-size: 12.5px; font-weight: 700; vertical-align: top; border-bottom: 1px solid #fee2e2;">%s</td>
		</tr>`, html.EscapeString(itemTypeLabel))
	}

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo Pengelola <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Item katalog Anda berikut ini telah <strong>diblokir secara permanen dan dihapus seketika</strong> dari profil katalog Anda oleh Tim Kepatuhan Catavor sehubungan dengan pelanggaran fatal pedoman platform / regulasi komoditas terlarang:</p>

	<!-- Details Box -->
	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #fef2f2; border-radius: 8px; border: 1px solid #fecaca; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 12px 14px; font-size: 12.5px; line-height: 1.65;">
				<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0">
					<tr>
						<td width="33%%" style="padding: 5px 0; color: #991b1b; font-size: 12px; font-weight: 600; vertical-align: top; border-bottom: 1px solid #fee2e2;">Nama Item</td>
						<td width="67%%" style="padding: 5px 0 5px 10px; color: #0f172a; font-size: 12.5px; font-weight: 700; vertical-align: top; border-bottom: 1px solid #fee2e2;">%s</td>
					</tr>
					%s
					<tr>
						<td style="padding: 5px 0; color: #991b1b; font-size: 12px; font-weight: 600; vertical-align: top; border-bottom: 1px solid #fee2e2;">Kategori Pelanggaran</td>
						<td style="padding: 5px 0 5px 10px; color: #0f172a; font-size: 12.5px; font-weight: 700; vertical-align: top; border-bottom: 1px solid #fee2e2;">%s</td>
					</tr>
					<tr>
						<td style="padding: 5px 0; color: #991b1b; font-size: 12px; font-weight: 600; vertical-align: top;">Catatan Peninjau</td>
						<td style="padding: 5px 0 5px 10px; color: #7f1d1d; font-size: 12px; font-style: italic; vertical-align: top;">"%s"</td>
					</tr>
				</table>
			</td>
		</tr>
	</table>

	<!-- Final Decision & Status Notice -->
	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #f8fafc; border-radius: 8px; border-left: 4px solid #b91c1c; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 12px 14px; font-size: 12.5px; line-height: 1.6; color: #1e293b;">
				<strong style="color: #991b1b; display: block; margin-bottom: 4px;">Konsekuensi Penegakan Kepatuhan:</strong>
				1. <strong>Penghapusan Item</strong>: Item telah dihapus dari etalase inventaris katalog Anda dan tidak dapat diakses publik. Profil katalog Anda tetap beroperasi normal untuk item lainnya.<br>
				2. <strong>Pemulihan Kuota & Storage</strong>: Beban kuota item aktif dan kapasitas storage pada akun katalog Anda telah langsung dibebaskan kembali (0 byte terhitung).<br>
				3. <strong>Keputusan Bersifat Final</strong>: Sesuai Kebijakan Platform dan UU ITE, sanksi pemblokiran atas pelanggaran komoditas terlarang bersifat tetap dan tidak tersedia opsi sanggahan banding.<br>
				4. <strong>Retensi Bukti Hukum</strong>: Data arsip digital disimpan secara pasif di brankas bukti hukum platform selama 90 hari untuk pemenuhan kepatuhan perundang-undangan (PP 71/2019) sebelum pemusnahan total.
			</td>
		</tr>
	</table>
	`, html.EscapeString(storeTitle), html.EscapeString(targetEntityName), typeRow, html.EscapeString(reasonLabel), html.EscapeString(adminNotes))

	bodyHTML = wrapEmailLayout("BANNED PERMANEN", "#b91c1c", title, subtitle, mainContent, "", "")
	return
}

// BuildItemRetentionReminderEmail creates an H-7 deadline warning before automated soft-deletion.
func BuildItemRetentionReminderEmail(storeTitle, targetEntityName, reportNumber, storeSlug string, remainingDays int) (subject string, bodyHTML string) {
	subject = fmt.Sprintf("[Catavor Peringatan] Item '%s' Akan Dihapus Otomatis dalam %d Hari (#%s)", targetEntityName, remainingDays, reportNumber)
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

	<!-- Reminder Box -->
	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #fffbeb; border-radius: 8px; border: 1px solid #fde047; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 14px 16px; font-size: 12.5px; line-height: 1.6; color: #854d0e;">
				<strong style="color: #713f12; display: block; margin-bottom: 4px;">Perhatian:</strong>
				Jika item ini masih memerlukan peninjauan kembali atau Anda telah melengkapi berkas legalitas, mohon segera ajukan klarifikasi melalui formulir Tiket Bantuan sebelum batas waktu retensi berakhir.
			</td>
		</tr>
	</table>

	<p style="margin: 0 0 10px 0; font-size: 12px; color: #64748b;">Apabila Anda memang tidak berniat menampilkan item ini lagi, Anda dapat mengabaikan email ini dan sistem akan membersihkan item dari katalog Anda secara tertib.</p>
	`, html.EscapeString(storeTitle), html.EscapeString(targetEntityName), remainingDays)

	bodyHTML = wrapEmailLayout("PENGINGAT BATAS WAKTU", "#d97706", title, subtitle, mainContent, "Buka Pusat Bantuan CS →", helpURL)
	return
}

// BuildItemRetentionSoftDeletedEmail notifies merchant that the item has been auto-purged from inventory.
func BuildItemRetentionSoftDeletedEmail(storeTitle, targetEntityName, reportNumber, storeSlug string) (subject string, bodyHTML string) {
	subject = fmt.Sprintf("[Catavor Sistem] Item '%s' Telah Otomatis Dibersihkan dari Katalog (#%s)", targetEntityName, reportNumber)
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

	<!-- Auto-Deleted Notice Box -->
	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #f8fafc; border-radius: 8px; border-left: 4px solid #64748b; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 14px 16px; font-size: 12.5px; line-height: 1.6; color: #334155;">
				<strong style="color: #1e293b; display: block; margin-bottom: 4px;">Informasi Pengelolaan:</strong>
				Item tersebut kini telah dibersihkan dari daftar inventaris aktif Anda sehingga kuota item katalog Anda tetap optimal. Berkas nomor <strong>#%s</strong> telah ditutup secara permanen.
			</td>
		</tr>
	</table>
	`, html.EscapeString(storeTitle), html.EscapeString(targetEntityName), html.EscapeString(reportNumber))

	bodyHTML = wrapEmailLayout("PEMBERSIHAN SISTEM", "#475569", title, subtitle, mainContent, "Lihat Inventaris Katalog →", itemsURL)
	return
}

func nl2br(text string) string {
	return strings.ReplaceAll(text, "\n", "<br>")
}

// BuildPasswordChangedSecurityEmail creates a transactional security alert when an account's password is created or updated.
func BuildPasswordChangedSecurityEmail(userName, userEmail, deviceName, ipAddress string) (subject string, bodyHTML string) {
	subject = "[Pemberitahuan Keamanan] Kata Sandi Akun Catavor Anda Telah Berhasil Diperbarui"
	title := "Kata Sandi Akun Anda Berhasil Diperbarui"
	subtitle := "Pemberitahuan resmi aktivitas keamanan kredensial akun pengelola Catavor"

	wibLocation := time.FixedZone("WIB", 7*3600)
	timeStr := time.Now().In(wibLocation).Format("02 January 2006, 15:04 WIB")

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

	<!-- Details Card -->
	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #f8fafc; border-radius: 8px; border: 1px solid #e2e8f0; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 14px 16px; font-size: 13px; line-height: 1.6; color: #334155;">
				<div style="margin-bottom: 8px;"><strong>Waktu Perubahan:</strong> %s</div>
				<div style="margin-bottom: 8px;"><strong>Perangkat / Peramban:</strong> %s</div>
				<div><strong>Alamat IP:</strong> <code style="background: #e2e8f0; padding: 2px 6px; border-radius: 4px; font-size: 12px;">%s</code></div>
			</td>
		</tr>
	</table>

	<!-- Warning Box -->
	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #fef2f2; border-radius: 8px; border-left: 4px solid #ef4444; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 14px 16px; font-size: 12.5px; line-height: 1.6; color: #991b1b;">
				<strong style="display: block; margin-bottom: 4px; font-size: 13px;">Bukan Anda yang melakukan perubahan ini?</strong>
				Jika Anda tidak merasa mengganti kata sandi atau menyetel kata sandi ini, akun Anda mungkin telah diakses oleh pihak yang tidak bertanggung jawab. Segera amankan akun Anda sekarang juga dengan mereset kata sandi melalui tombol di bawah.
			</td>
		</tr>
	</table>

	<p style="margin: 0 0 10px 0; font-size: 12px; color: #64748b;">Seluruh sesi login lama pada perangkat lain telah otomatis dicabut demi menjaga keamanan data katalog dan transaksi katalog Anda.</p>
	`, html.EscapeString(userName), html.EscapeString(userEmail), timeStr, html.EscapeString(deviceName), html.EscapeString(ipAddress))

	bodyHTML = wrapEmailLayout("KEAMANAN KREDENSIAL", "#dc2626", title, subtitle, mainContent, "Amankan Akun Saya →", secureAccountURL)
	return
}

// BuildNewDeviceLoginSecurityEmail creates a transactional security alert when an account logs in from an unrecognized device or browser.
func BuildNewDeviceLoginSecurityEmail(userName, userEmail, deviceName, ipAddress string) (subject string, bodyHTML string) {
	subject = "[Pemberitahuan Keamanan] Login Baru Terdeteksi pada Akun Catavor Anda"
	title := "Aktivitas Login Baru Terdeteksi"
	subtitle := "Sistem mendeteksi sesi masuk dari peramban atau perangkat baru"

	wibLocation := time.FixedZone("WIB", 7*3600)
	timeStr := time.Now().In(wibLocation).Format("02 January 2006, 15:04 WIB")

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

	<!-- Details Card -->
	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #f8fafc; border-radius: 8px; border: 1px solid #e2e8f0; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 14px 16px; font-size: 13px; line-height: 1.6; color: #334155;">
				<div style="margin-bottom: 8px;"><strong>Waktu Masuk:</strong> %s</div>
				<div style="margin-bottom: 8px;"><strong>Perangkat / Peramban:</strong> %s</div>
				<div><strong>Alamat IP:</strong> <code style="background: #e2e8f0; padding: 2px 6px; border-radius: 4px; font-size: 12px;">%s</code></div>
			</td>
		</tr>
	</table>

	<!-- Notice Box -->
	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #eff6ff; border-radius: 8px; border-left: 4px solid #3b82f6; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 14px 16px; font-size: 12.5px; line-height: 1.6; color: #1e40af;">
				<strong style="display: block; margin-bottom: 4px; font-size: 13px;">Apakah ini Anda?</strong>
				Jika aktivitas ini dilakukan oleh Anda, Anda dapat mengabaikan email ini dengan tenang.<br>
				Jika Anda <strong>tidak merasa melakukan login ini</strong>, segera periksa pengaturan akun Anda dan ganti kata sandi demi keamanan katalog Anda.
			</td>
		</tr>
	</table>
	`, html.EscapeString(userName), html.EscapeString(userEmail), timeStr, html.EscapeString(deviceName), html.EscapeString(ipAddress))

	bodyHTML = wrapEmailLayout("LOGIN PERANGKAT BARU", "#2563eb", title, subtitle, mainContent, "Periksa Keamanan Akun →", adminSettingsURL)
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
	subject = fmt.Sprintf("[Catavor Langganan] Jadwal Perubahan Paket ke %s untuk Toko '%s'", targetPlanName, storeTitle)
	title := "Jadwal Perubahan Paket Disimpan"
	subtitle := fmt.Sprintf("Penyesuaian paket langganan untuk profil katalog '%s'", storeTitle)
	adminSubURL := subscriptionStoreAdminURL(storeSlug)

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo Pengelola <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Permintaan perubahan paket langganan Anda telah berhasil dijadwalkan pada sistem pembayaran prabayar Catavor.</p>

	<!-- Transition Summary Card -->
	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #f8fafc; border-radius: 8px; border: 1px solid #e2e8f0; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 14px 16px; font-size: 13px; line-height: 1.6; color: #334155;">
				<div style="margin-bottom: 8px;"><strong>Paket Tujuan:</strong> <span style="color: #2563eb; font-weight: 700;">%s</span></div>
				<div style="margin-bottom: 8px;"><strong>Biaya Siklus Depan:</strong> %s</div>
				<div><strong>Tanggal Berlaku Efektif:</strong> %s</div>
			</td>
		</tr>
	</table>

	<!-- Protection Highlights -->
	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #f0fdf4; border-radius: 8px; border-left: 4px solid #10b981; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 14px 16px; font-size: 12.5px; line-height: 1.6; color: #166534;">
				<strong style="display: block; margin-bottom: 6px; font-size: 13px;">Jaminan Hak &amp; Perlindungan Data:</strong>
				• <strong>Sisa Hari Aman:</strong> Seluruh fitur paket aktif Anda saat ini tetap dapat digunakan 100%% penuh hingga tanggal berlaku efektif tanpa diputus di tengah jalan.<br>
				• <strong>Proteksi Produk:</strong> Seluruh data produk dan foto katalog Anda tetap tersimpan aman di database.<br>
				• <strong>Bebas Dibatalkan:</strong> Anda dapat membatalkan jadwal perubahan paket ini kapan saja sebelum tanggal efektif melalui Dashboard Merchant.
			</td>
		</tr>
	</table>
	`, html.EscapeString(storeTitle), html.EscapeString(targetPlanName), html.EscapeString(targetPlanPrice), html.EscapeString(effectiveDateStr))

	bodyHTML = wrapEmailLayout("PERUBAHAN TERJADWAL", "#f59e0b", title, subtitle, mainContent, "Buka Pengaturan Langganan →", adminSubURL)
	return
}

// BuildSubscriptionDowngradeCancelledEmail creates an email notification when a merchant cancels their scheduled downgrade.
func BuildSubscriptionDowngradeCancelledEmail(storeTitle, currentPlanName, effectiveDateStr, storeSlug string) (subject string, bodyHTML string) {
	subject = fmt.Sprintf("[Catavor Langganan] Jadwal Perubahan Paket Dibatalkan untuk Toko '%s'", storeTitle)
	title := "Jadwal Perubahan Paket Telah Dibatalkan"
	subtitle := fmt.Sprintf("Langganan '%s' tetap dilanjutkan untuk '%s'", currentPlanName, storeTitle)
	adminSubURL := subscriptionStoreAdminURL(storeSlug)

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo Pengelola <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Jadwal perubahan paket langganan Anda telah berhasil dibatalkan. Profil katalog Anda tetap melanjutkan paket <strong>%s</strong> hingga <strong>%s</strong>.</p>

	<!-- Notice Box -->
	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #f8fafc; border-radius: 8px; border-left: 4px solid #10b981; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 14px 16px; font-size: 12.5px; line-height: 1.6; color: #334155;">
				Seluruh fitur premium dan kuota produk Anda tetap aktif normal seperti biasa. Anda dapat meninjau detail langganan Anda kapan saja melalui dashboard admin.
			</td>
		</tr>
	</table>
	`, html.EscapeString(storeTitle), html.EscapeString(currentPlanName), html.EscapeString(effectiveDateStr))

	bodyHTML = wrapEmailLayout("JADWAL DIBATALKAN", "#10b981", title, subtitle, mainContent, "Kelola Langganan Toko →", adminSubURL)
	return
}

// BuildSubscriptionRenewalReminderH3Email creates an advance billing reminder email 3 days before expiration.
func BuildSubscriptionRenewalReminderH3Email(storeTitle, targetPlanName, targetPlanPrice, expirationDateStr, storeSlug string) (subject string, bodyHTML string) {
	subject = fmt.Sprintf("[Catavor Pengingat] Masa Aktif Langganan Toko '%s' Berakhir dalam 3 Hari", storeTitle)
	title := "Masa Aktif Paket Berakhir dalam 3 Hari"
	subtitle := fmt.Sprintf("Persiapan siklus langganan berikutnya untuk '%s'", storeTitle)
	adminSubURL := subscriptionStoreAdminURL(storeSlug)

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo Pengelola <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Masa aktif paket langganan berbayar Anda akan berakhir pada <strong>%s</strong> (3 hari lagi).</p>

	<!-- Renewal Card -->
	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #f8fafc; border-radius: 8px; border: 1px solid #e2e8f0; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 14px 16px; font-size: 13px; line-height: 1.6; color: #334155;">
				<div style="margin-bottom: 8px;"><strong>Paket Siklus Berikutnya:</strong> <span style="color: #2563eb; font-weight: 700;">%s</span></div>
				<div style="margin-bottom: 8px;"><strong>Biaya Tagihan:</strong> %s</div>
				<div><strong>Jatuh Tempo:</strong> %s</div>
			</td>
		</tr>
	</table>

	<!-- Transparent Prepaid Disclaimer -->
	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #eff6ff; border-radius: 8px; border-left: 4px solid #3b82f6; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 14px 16px; font-size: 12.5px; line-height: 1.6; color: #1e40af;">
				<strong style="display: block; margin-bottom: 4px; font-size: 13px;">Ketentuan Pembayaran Prabayar Catavor:</strong>
				• <strong>Ingin Melanjutkan?</strong> Klik tombol di bawah untuk menyelesaikan pembayaran via QRIS Instan atau Transfer Bank.<br>
				• <strong>Tidak Ingin Melanjutkan?</strong> Anda tidak perlu melakukan apa pun. Platform Catavor tidak menggunakan auto-debit kartu. Toko Anda akan otomatis kembali ke paket Gratis Terbatas tanpa kehilangan data produk katalog.
			</td>
		</tr>
	</table>
	`, html.EscapeString(storeTitle), html.EscapeString(expirationDateStr), html.EscapeString(targetPlanName), html.EscapeString(targetPlanPrice), html.EscapeString(expirationDateStr))

	bodyHTML = wrapEmailLayout("PENGINGAT JATUH TEMPO", "#f59e0b", title, subtitle, mainContent, "Bayar Perpanjangan Langganan →", adminSubURL)
	return
}

// BuildSubscriptionTransitionExecutedEmail notifies when a plan transition or auto-downgrade to free is executed.
func BuildSubscriptionTransitionExecutedEmail(storeTitle, newPlanName string, maxItems int, archivedItemsCount int, storeSlug string) (subject string, bodyHTML string) {
	subject = fmt.Sprintf("[Catavor Langganan] Status Paket Toko '%s' Kini Berada di %s", storeTitle, newPlanName)
	title := fmt.Sprintf("Toko Kini Aktif di Paket %s", newPlanName)
	subtitle := fmt.Sprintf("Pembaruan siklus langganan untuk profil katalog '%s'", storeTitle)
	adminSubURL := subscriptionStoreAdminURL(storeSlug)

	maxItemsLabel := fmt.Sprintf("%d item", maxItems)
	if maxItems < 0 {
		maxItemsLabel = "Tanpa Batas (Unlimited)"
	}

	archivedNotice := ""
	if archivedItemsCount > 0 {
		archivedNotice = fmt.Sprintf(`
		<div style="margin-top: 10px; padding: 10px 12px; background: rgba(245, 158, 11, 0.12); border-radius: 6px; border: 1px solid rgba(245, 158, 11, 0.3); font-size: 12px; color: #92400e;">
			<strong>Proteksi Arsip Produk:</strong> Sebanyak <strong>%d produk</strong> terlama telah dipindahkan ke arsip (draft) agar sesuai dengan kuota paket baru. Foto dan spesifikasi produk Anda tetap aman dan dapat diaktifkan kembali sewaktu-waktu saat Anda melakukan upgrade.
		</div>`, archivedItemsCount)
	}

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo Pengelola <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Masa aktif paket sebelumnya telah berakhir. Profil katalog toko Anda kini telah beralih ke paket <strong>%s</strong>.</p>

	<!-- Plan Info Card -->
	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #f8fafc; border-radius: 8px; border: 1px solid #e2e8f0; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 14px 16px; font-size: 13px; line-height: 1.6; color: #334155;">
				<div style="margin-bottom: 8px;"><strong>Paket Aktif:</strong> %s</div>
				<div><strong>Batas Kuota Produk Aktif:</strong> %s</div>
				%s
			</td>
		</tr>
	</table>

	<p style="margin: 0 0 14px 0; font-size: 12.5px; color: #64748b;">
		Anda dapat melakukan upgrade paket kapan saja untuk menambah kuota produk, meningkatkan kapasitas penyimpanan, atau mengaktifkan fitur Custom Domain.
	</p>
	`, html.EscapeString(storeTitle), html.EscapeString(newPlanName), html.EscapeString(newPlanName), maxItemsLabel, archivedNotice)

	bodyHTML = wrapEmailLayout("STATUS DIPERBARUI", "#64748b", title, subtitle, mainContent, "Kelola Produk & Langganan →", adminSubURL)
	return
}

// BuildSubscriptionGracePeriodEmail notifies a merchant that their store has entered the 7-day grace period.
func BuildSubscriptionGracePeriodEmail(storeTitle, currentPlanName, graceUntilDateStr, storeSlug string) (subject string, bodyHTML string) {
	subject = fmt.Sprintf("[Catavor Peringatan] Toko '%s' Memasuki Masa Tenggang (Grace Period 7 Hari)", storeTitle)
	title := "Masa Langganan Berakhir: Masa Tenggang 7 Hari"
	subtitle := fmt.Sprintf("Fitur toko tetap aktif sampai %s", graceUntilDateStr)
	adminSubURL := subscriptionStoreAdminURL(storeSlug)

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo Pengelola <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Masa aktif langganan paket <strong>%s</strong> Anda telah berakhir. Untuk memastikan operasional bisnis Anda tidak terganggu mendadak, toko Anda telah memasuki <strong>Masa Tenggang (Grace Period) selama 7 hari</strong> hingga <strong>%s</strong>.</p>

	<!-- Grace Card -->
	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #fef2f2; border-radius: 8px; border: 1px solid #fecaca; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 14px 16px; font-size: 13px; line-height: 1.6; color: #991b1b;">
				<div style="margin-bottom: 8px;"><strong>Status Toko Saat Ini:</strong> Tetap aktif normal &amp; dapat diakses pembeli.</div>
				<div><strong>Batas Akhir Masa Tenggang:</strong> %s</div>
			</td>
		</tr>
	</table>

	<p style="margin: 0 0 14px 0; font-size: 12.5px; color: #334155;">
		Silakan selesaikan pembayaran perpanjangan sebelum masa tenggang berakhir agar seluruh fitur dan produk Anda tetap aktif. Jika masa tenggang berakhir tanpa pembayaran, toko Anda akan otomatis disesuaikan ke paket Gratis Terbatas tanpa kehilangan data.
	</p>
	`, html.EscapeString(storeTitle), html.EscapeString(currentPlanName), html.EscapeString(graceUntilDateStr), html.EscapeString(graceUntilDateStr))

	bodyHTML = wrapEmailLayout("MASA TENGGANG AKTIF", "#ef4444", title, subtitle, mainContent, "Perpanjang Langganan Sekarang →", adminSubURL)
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
	rows := fmt.Sprintf(`
				<div style="margin-bottom: 6px;"><strong>Nomor Invoice:</strong> %s</div>
				<div style="margin-bottom: 6px;"><strong>Paket Tujuan:</strong> <span style="color: #2563eb; font-weight: 700;">%s</span></div>`,
		html.EscapeString(order.OrderNumber),
		html.EscapeString(targetPlanName),
	)
	if order.ProrationCreditAmount.IsPositive() {
		rows += fmt.Sprintf(`<div style="margin-bottom: 6px;"><strong>Kredit Prorasi Siklus Berjalan:</strong> -%s</div>`,
			html.EscapeString(formatEmailRupiah(order.ProrationCreditAmount)))
	}
	if order.DiscountAmount.IsPositive() {
		couponSuffix := ""
		if strings.TrimSpace(order.CouponCode) != "" {
			couponSuffix = fmt.Sprintf(" (%s)", html.EscapeString(order.CouponCode))
		}
		rows += fmt.Sprintf(`<div style="margin-bottom: 6px;"><strong>Diskon Kupon%s:</strong> -%s</div>`,
			couponSuffix,
			html.EscapeString(formatEmailRupiah(order.DiscountAmount)))
	}
	if order.UniqueCode > 0 {
		rows += fmt.Sprintf(`<div style="margin-bottom: 6px;"><strong>Kode Unik Transfer:</strong> +%s</div>`,
			html.EscapeString(formatEmailRupiah(security.MoneyFromRupiah(int64(order.UniqueCode)))))
	}
	rows += fmt.Sprintf(`
				<div style="margin-bottom: 6px;"><strong>Total Tagihan:</strong> <strong>%s</strong></div>
				<div><strong>Status Transaksi:</strong> %s</div>`,
		html.EscapeString(formatEmailRupiah(order.FinalAmount)),
		html.EscapeString(orderPaymentStatusLabel(order)),
	)
	return fmt.Sprintf(`
	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #f8fafc; border-radius: 8px; border: 1px solid #e2e8f0; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 14px 16px; font-size: 13px; line-height: 1.6; color: #334155;">
				%s
			</td>
		</tr>
	</table>`, rows)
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
	ctaLabel := "Buka Dashboard Toko →"
	ctaURL := dashboardURL

	var bodySection string
	if pendingOrder != nil {
		subject = fmt.Sprintf("[Catavor] Selamat Datang & Status Pembayaran Paket %s Toko '%s'", targetPlanName, storeTitle)
		badgeText = "MENUNGGU VERIFIKASI"
		badgeColor = "#f59e0b"
		subtitle = fmt.Sprintf("Pendaftaran toko '%s' selesai; pesanan paket %s sedang diproses", storeTitle, targetPlanName)
		ctaLabel = "Pantau Status Pembayaran →"
		ctaURL = subscriptionStoreAdminURL(storeSlug)

		bodySection = fmt.Sprintf(`
		<p style="margin: 0 0 14px 0;">Halo <strong>%s</strong>,</p>
		<p style="margin: 0 0 16px 0;">Selamat datang di Catavor! Katalog digital <strong>%s</strong> telah berhasil dibuat dan sudah dapat Anda kelola langsung sekarang.</p>
		%s
		<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #fffbeb; border-radius: 8px; border-left: 4px solid #f59e0b; margin-bottom: 18px;">
			<tr>
				<td class="inner-card-pad" style="padding: 14px 16px; font-size: 12.5px; line-height: 1.6; color: #92400e;">
					<strong style="display: block; margin-bottom: 4px; font-size: 13px;">Akses Sementara Selama Verifikasi:</strong>
					• Selama pembayaran paket <strong>%s</strong> dalam proses konfirmasi, toko Anda berjalan sementara pada paket <strong>%s</strong> (%s, %s storage).<br>
					• Anda sudah dapat melengkapi profil toko dan mengunggah produk pertama tanpa perlu menunggu.<br>
					• Begitu pembayaran disetujui Tim Finance, paket toko otomatis ditingkatkan ke <strong>%s</strong> dan pemberitahuan lanjutan akan dikirim via email dan notifikasi dashboard.
				</td>
			</tr>
		</table>`,
			html.EscapeString(safeOwner),
			html.EscapeString(storeTitle),
			buildOrderAmountSummaryHTML(pendingOrder, targetPlanName),
			html.EscapeString(targetPlanName),
			html.EscapeString(activePlanName),
			html.EscapeString(formatEmailQuotaItems(maxItems)),
			html.EscapeString(formatEmailStorageLimit(storageLimitBytes)),
			html.EscapeString(targetPlanName),
		)
	} else if cleanActiveCode == "pro_business" {
		subject = fmt.Sprintf("[Catavor] Selamat Datang Paket Pro Bisnis untuk Toko '%s'", storeTitle)
		badgeText = "PRO BISNIS AKTIF"
		badgeColor = "#0f766e"
		bodySection = fmt.Sprintf(`
		<p style="margin: 0 0 14px 0;">Halo <strong>%s</strong>,</p>
		<p style="margin: 0 0 16px 0;">Selamat bergabung di Catavor! Katalog <strong>%s</strong> kini aktif dengan paket tertinggi <strong>%s</strong>.</p>
		<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #f0fdfa; border-radius: 8px; border: 1px solid #99f6e4; margin-bottom: 18px;">
			<tr>
				<td class="inner-card-pad" style="padding: 14px 16px; font-size: 12.5px; line-height: 1.65; color: #115e59;">
					<strong style="display: block; margin-bottom: 6px; font-size: 13px;">Hak Akses Paket Pro Bisnis Anda:</strong>
					• <strong>Kuota Katalog:</strong> %s dengan penyimpanan media %s (hingga 10 foto HD per item).<br>
					• <strong>Pengalaman Pengunjung Premium:</strong> 100%% bebas iklan sponsor di seluruh halaman etalase toko Anda.<br>
					• <strong>Custom Domain &amp; Identitas:</strong> Hubungkan domain pribadi toko Anda dan dapatkan Lencana Terverifikasi resmi.<br>
					• <strong>Dukungan Prioritas VIP:</strong> Jalur penanganan prioritas melalui Pusat Bantuan dashboard.
				</td>
			</tr>
		</table>`,
			html.EscapeString(safeOwner),
			html.EscapeString(storeTitle),
			html.EscapeString(activePlanName),
			html.EscapeString(formatEmailQuotaItems(maxItems)),
			html.EscapeString(formatEmailStorageLimit(storageLimitBytes)),
		)
	} else if cleanActiveCode == "pro_starter" {
		subject = fmt.Sprintf("[Catavor] Selamat Datang Paket Pro Starter untuk Toko '%s'", storeTitle)
		badgeText = "PRO STARTER AKTIF"
		badgeColor = "#2563eb"
		bodySection = fmt.Sprintf(`
		<p style="margin: 0 0 14px 0;">Halo <strong>%s</strong>,</p>
		<p style="margin: 0 0 16px 0;">Selamat bergabung di Catavor! Katalog <strong>%s</strong> kini aktif menggunakan paket <strong>%s</strong>.</p>
		<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #eff6ff; border-radius: 8px; border: 1px solid #bfdbfe; margin-bottom: 18px;">
			<tr>
				<td class="inner-card-pad" style="padding: 14px 16px; font-size: 12.5px; line-height: 1.65; color: #1e40af;">
					<strong style="display: block; margin-bottom: 6px; font-size: 13px;">Hak Akses Paket Pro Starter Anda:</strong>
					• <strong>Kuota Katalog:</strong> %s dengan penyimpanan media %s (hingga 10 foto HD per item).<br>
					• <strong>Etalase Bersih:</strong> 100%% bebas iklan sponsor dan dilengkapi Lencana Terverifikasi.<br>
					• <strong>Visibilitas Lebih Baik:</strong> Prioritas kemunculan pada direktori pencarian platform Catavor.
				</td>
			</tr>
		</table>`,
			html.EscapeString(safeOwner),
			html.EscapeString(storeTitle),
			html.EscapeString(activePlanName),
			html.EscapeString(formatEmailQuotaItems(maxItems)),
			html.EscapeString(formatEmailStorageLimit(storageLimitBytes)),
		)
	} else {
		subject = fmt.Sprintf("[Catavor] Selamat Datang! Katalog '%s' Siap Digunakan", storeTitle)
		badgeText = "PAKET GRATIS AKTIF"
		badgeColor = "#2563eb"
		bodySection = fmt.Sprintf(`
		<p style="margin: 0 0 14px 0;">Halo <strong>%s</strong>,</p>
		<p style="margin: 0 0 16px 0;">Selamat datang di Catavor! Katalog digital <strong>%s</strong> kini telah aktif pada paket <strong>%s</strong>.</p>
		<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #f8fafc; border-radius: 8px; border: 1px solid #e2e8f0; margin-bottom: 18px;">
			<tr>
				<td class="inner-card-pad" style="padding: 14px 16px; font-size: 12.5px; line-height: 1.65; color: #334155;">
					<strong style="display: block; margin-bottom: 6px; font-size: 13px;">Ringkasan Paket &amp; Langkah Awal:</strong>
					• <strong>Kapasitas Saat Ini:</strong> %s dan penyimpanan %s (hingga 10 foto HD per item).<br>
					• <strong>Langkah 1:</strong> Lengkapi profil &amp; jam operasional di menu Pengaturan Tentang Kami.<br>
					• <strong>Langkah 2:</strong> Tambahkan produk pertama Anda beserta kontak WhatsApp pemesanan.<br>
					• <strong>Langkah 3:</strong> Bagikan tautan katalog atau poster QR Code bisnis Anda. Anda dapat meningkatkan paket ke Pro kapan saja tanpa kehilangan data.
				</td>
			</tr>
		</table>`,
			html.EscapeString(safeOwner),
			html.EscapeString(storeTitle),
			html.EscapeString(activePlanName),
			html.EscapeString(formatEmailQuotaItems(maxItems)),
			html.EscapeString(formatEmailStorageLimit(storageLimitBytes)),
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
	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #fffbeb; border-radius: 8px; border-left: 4px solid #f59e0b; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 14px 16px; font-size: 12.5px; line-height: 1.6; color: #92400e;">
				%s
			</td>
		</tr>
	</table>`,
		html.EscapeString(safeOwner),
		html.EscapeString(targetPlanName),
		html.EscapeString(storeTitle),
		buildOrderAmountSummaryHTML(order, targetPlanName),
		html.EscapeString(statusNote),
	)

	bodyHTML = wrapEmailLayout(badgeText, "#f59e0b", title, subtitle, mainContent, "Lihat Status Tagihan →", subscriptionStoreAdminURL(storeSlug))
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
	var storageBytes int64 = 2 * 1024 * 1024 * 1024
	hasCustomDomain := false
	hasPrioritySupport := false
	if plan != nil {
		if strings.TrimSpace(plan.Name) != "" {
			planName = plan.Name
		} else if strings.TrimSpace(plan.Code) != "" {
			planName = plan.Code
		}
		maxItems = plan.MaxItems
		if plan.StorageLimitBytes > 0 {
			storageBytes = plan.StorageLimitBytes
		}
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
	gatewayRefRow := ""
	paidAtLabel := ""
	if order != nil {
		if strings.TrimSpace(order.OrderNumber) != "" {
			orderNum = order.OrderNumber
		}
		amountPaid = formatEmailRupiah(order.FinalAmount)
		paymentChannel = FormatOrderPaymentChannelLabel(order.PaymentMode, order.PaymentMethod, order.GatewayProvider)
		if ref := strings.TrimSpace(order.GatewayReference); ref != "" {
			gatewayRefRow = fmt.Sprintf(`<div style="margin-bottom: 6px;"><strong>Referensi Gateway:</strong> <span style="font-family: monospace;">%s</span></div>`, html.EscapeString(ref))
		}
		if order.PaidAt != nil && !order.PaidAt.IsZero() {
			paidAtLabel = FormatTimestampInTimezone(*order.PaidAt, targetTz, "02 January 2006 15:04")
		}
	}
	paidAtRow := ""
	if paidAtLabel != "" {
		paidAtRow = fmt.Sprintf(`<div style="margin-bottom: 6px;"><strong>Waktu Pembayaran:</strong> %s</div>`, html.EscapeString(paidAtLabel))
	}

	extraBenefits := "&bull; Bebas iklan sponsor &amp; dilengkapi Lencana Terverifikasi resmi."
	if hasCustomDomain {
		extraBenefits += "<br>&bull; Akses Custom Domain pribadi untuk alamat katalog Anda."
	}
	if hasPrioritySupport {
		extraBenefits += "<br>&bull; Jalur dukungan prioritas VIP pada Pusat Bantuan."
	}

	subject = fmt.Sprintf("[Catavor] Pembayaran Selesai: Paket %s Toko '%s' Kini Aktif", planName, storeTitle)
	title := fmt.Sprintf("Paket %s Resmi Aktif", planName)
	subtitle := fmt.Sprintf("Pembayaran selesai &amp; terkonfirmasi untuk katalog '%s'", storeTitle)

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Pembayaran langganan untuk katalog <strong>%s</strong> telah berhasil kami terima dan proses aktivasi telah selesai. Paket toko Anda kini resmi meningkat menjadi <strong>Paket %s</strong>.</p>

	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #f8fafc; border-radius: 8px; border: 1px solid #e2e8f0; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 14px 16px; font-size: 13px; line-height: 1.65; color: #334155;">
				<div style="margin-bottom: 6px;"><strong>Nomor Invoice:</strong> %s</div>
				<div style="margin-bottom: 6px;"><strong>Status Pembayaran:</strong> <span style="color: #059669; font-weight: 700;">LUNAS &amp; TERVERIFIKASI</span></div>
				<div style="margin-bottom: 6px;"><strong>Metode Pembayaran:</strong> %s</div>
				%s%s<div style="margin-bottom: 6px;"><strong>Paket Aktif:</strong> <span style="color: #059669; font-weight: 700;">Paket %s</span></div>
				<div style="margin-bottom: 6px;"><strong>Total Dibayarkan:</strong> %s</div>
				<div><strong>Masa Aktif Hingga:</strong> %s</div>
			</td>
		</tr>
	</table>

	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #f0fdf4; border-radius: 8px; border-left: 4px solid #10b981; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 14px 16px; font-size: 12.5px; line-height: 1.65; color: #166534;">
				<strong style="display: block; margin-bottom: 6px; font-size: 13px;">Kapasitas &amp; Fitur Paket %s yang Terbuka:</strong>
				&bull; Kuota katalog: %s | Penyimpanan media: %s.<br>
				%s
			</td>
		</tr>
	</table>`,
		html.EscapeString(safeOwner),
		html.EscapeString(storeTitle),
		html.EscapeString(planName),
		html.EscapeString(orderNum),
		html.EscapeString(paymentChannel),
		gatewayRefRow,
		paidAtRow,
		html.EscapeString(planName),
		html.EscapeString(amountPaid),
		html.EscapeString(validUntil),
		html.EscapeString(planName),
		html.EscapeString(formatEmailQuotaItems(maxItems)),
		html.EscapeString(formatEmailStorageLimit(storageBytes)),
		extraBenefits,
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
	paidAtRow := ""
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
			paidAtRow = fmt.Sprintf(`<div style="margin-bottom: 6px;"><strong>Waktu Pembayaran:</strong> %s</div>`, html.EscapeString(FormatTimestampInTimezone(*adOrder.PaidAt, targetTz, "02 January 2006 15:04")))
		}
	}

	subject = fmt.Sprintf("[Catavor] Pembayaran Iklan Selesai: Kampanye '%s' Kini Aktif", safeCampaign)
	title := "Kampanye Iklan Resmi Tayang"
	subtitle := fmt.Sprintf("Pembayaran promosi selesai untuk katalog '%s'", storeTitle)

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Pembayaran sewa promosi Anda telah berhasil diverifikasi. Kampanye iklan <strong>%s</strong> untuk toko <strong>%s</strong> kini sudah aktif dan mulai tayang di etalase platform.</p>

	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #f8fafc; border-radius: 8px; border: 1px solid #e2e8f0; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 14px 16px; font-size: 13px; line-height: 1.65; color: #334155;">
				<div style="margin-bottom: 6px;"><strong>Nomor Invoice:</strong> %s</div>
				<div style="margin-bottom: 6px;"><strong>Status Pembayaran:</strong> <span style="color: #059669; font-weight: 700;">LUNAS &amp; AKTIF</span></div>
				<div style="margin-bottom: 6px;"><strong>Kampanye:</strong> %s (%s)</div>
				<div style="margin-bottom: 6px;"><strong>Durasi Tayang:</strong> %d Hari</div>
				<div style="margin-bottom: 6px;"><strong>Metode Pembayaran:</strong> %s</div>
				%s<div><strong>Total Dibayarkan:</strong> %s</div>
			</td>
		</tr>
	</table>`,
		html.EscapeString(safeOwner),
		html.EscapeString(safeCampaign),
		html.EscapeString(storeTitle),
		html.EscapeString(orderNum),
		html.EscapeString(safeCampaign),
		html.EscapeString(slotName),
		durationDays,
		html.EscapeString(paymentChannel),
		paidAtRow,
		html.EscapeString(amountPaid),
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

	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #fef2f2; border-radius: 8px; border-left: 4px solid #ef4444; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 14px 16px; font-size: 12.5px; line-height: 1.6; color: #991b1b;">
				<strong style="display: block; margin-bottom: 6px; font-size: 13px;">Alasan Penolakan:</strong>
				%s%s
			</td>
		</tr>
	</table>

	<p style="margin: 0 0 14px 0; font-size: 12.5px; color: #475569;">
		Silakan buat tagihan baru melalui menu Paket &amp; Langganan dan pastikan bukti transfer maupun nama rekening pengirim sesuai dengan nominal akhir pada invoice.
	</p>`,
		html.EscapeString(safeOwner),
		html.EscapeString(orderNum),
		html.EscapeString(targetPlanName),
		html.EscapeString(storeTitle),
		html.EscapeString(reason),
		couponLine,
	)

	bodyHTML = wrapEmailLayout("VERIFIKASI DITOLAK", "#ef4444", title, subtitle, mainContent, "Ajukan Pembayaran Ulang →", subscriptionStoreAdminURL(storeSlug))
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
	couponRow := ""
	if order != nil {
		if strings.TrimSpace(order.OrderNumber) != "" {
			orderNum = order.OrderNumber
		}
		if order.FinalAmount.IsPositive() {
			amountLabel = formatEmailRupiah(order.FinalAmount)
		}
		channelLabel = FormatOrderPaymentChannelLabel(order.PaymentMode, order.PaymentMethod, order.GatewayProvider)
		if strings.TrimSpace(order.CouponCode) != "" {
			couponRow = fmt.Sprintf(`<tr><td style="padding: 6px 0; color: #64748b; font-size: 12.5px;">Kuota Kupon</td><td align="right" style="padding: 6px 0; font-weight: 600; color: #059669; font-size: 12.5px;">Kupon %s telah dilepaskan otomatis</td></tr>`, html.EscapeString(order.CouponCode))
		}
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

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Tagihan langganan <strong>%s</strong> untuk peningkatan ke <strong>Paket %s</strong> pada toko <strong>%s</strong> telah melewati batas waktu pembayaran sehingga sesi transaksi ditutup otomatis sebagai kedaluwarsa.</p>

	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #f8fafc; border-radius: 10px; border: 1px solid #e2e8f0; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 16px 18px;">
				<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0">
					<tr><td style="padding: 6px 0; color: #64748b; font-size: 12.5px;">Nomor Invoice</td><td align="right" style="padding: 6px 0; font-weight: 700; color: #0f172a; font-size: 12.5px; font-family: monospace;">%s</td></tr>
					<tr><td style="padding: 6px 0; color: #64748b; font-size: 12.5px;">Status Transaksi</td><td align="right" style="padding: 6px 0; font-weight: 800; color: #64748b; font-size: 12.5px;">KEDALUWARSA</td></tr>
					<tr><td style="padding: 6px 0; color: #64748b; font-size: 12.5px;">Paket Tujuan</td><td align="right" style="padding: 6px 0; font-weight: 700; color: #0f172a; font-size: 12.5px;">Paket %s</td></tr>
					<tr><td style="padding: 6px 0; color: #64748b; font-size: 12.5px;">Nominal Tagihan</td><td align="right" style="padding: 6px 0; font-weight: 700; color: #0f172a; font-size: 12.5px;">%s</td></tr>
					<tr><td style="padding: 6px 0; color: #64748b; font-size: 12.5px;">Saluran Pembayaran</td><td align="right" style="padding: 6px 0; font-weight: 600; color: #334155; font-size: 12.5px;">%s</td></tr>
					%s
				</table>
			</td>
		</tr>
	</table>

	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #f0fdf4; border-radius: 8px; border-left: 4px solid #10b981; margin-bottom: 14px;">
		<tr>
			<td class="inner-card-pad" style="padding: 13px 16px; font-size: 12.5px; line-height: 1.6; color: #166534;">
				<strong>Katalog Anda Tetap Aman &amp; Aktif:</strong> Tidak ada saldo yang terpotong dari tagihan ini dan etalase toko Anda tetap berjalan normal sesuai paket aktif saat ini.
			</td>
		</tr>
	</table>
	%s`,
		html.EscapeString(safeOwner),
		html.EscapeString(orderNum),
		html.EscapeString(targetPlanName),
		html.EscapeString(storeTitle),
		html.EscapeString(orderNum),
		html.EscapeString(targetPlanName),
		html.EscapeString(amountLabel),
		html.EscapeString(channelLabel),
		couponRow,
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
	refRow := ""
	couponRow := ""
	if order != nil {
		if strings.TrimSpace(order.OrderNumber) != "" {
			orderNum = order.OrderNumber
		}
		if order.FinalAmount.IsPositive() {
			amountLabel = formatEmailRupiah(order.FinalAmount)
		}
		channelLabel = FormatOrderPaymentChannelLabel(order.PaymentMode, order.PaymentMethod, order.GatewayProvider)
		if ref := strings.TrimSpace(order.GatewayReference); ref != "" {
			refRow = fmt.Sprintf(`<tr><td style="padding: 6px 0; color: #64748b; font-size: 12.5px;">Referensi Gateway</td><td align="right" style="padding: 6px 0; font-weight: 600; color: #334155; font-size: 12.5px; font-family: monospace;">%s</td></tr>`, html.EscapeString(ref))
		}
		if strings.TrimSpace(order.CouponCode) != "" {
			couponRow = fmt.Sprintf(`<tr><td style="padding: 6px 0; color: #64748b; font-size: 12.5px;">Kuota Kupon</td><td align="right" style="padding: 6px 0; font-weight: 600; color: #059669; font-size: 12.5px;">Kupon %s telah dilepaskan otomatis</td></tr>`, html.EscapeString(order.CouponCode))
		}
	}

	nextStepHTML := `<p style="margin: 12px 0 0 0; font-size: 12.5px; line-height: 1.6; color: #334155;">Anda dapat mencoba mengajukan pembayaran kembali atau memilih saluran pembayaran lain melalui menu Paket &amp; Langganan.</p>`
	if len(manualMethodsLabel) > 0 && strings.TrimSpace(manualMethodsLabel[0]) != "" {
		nextStepHTML = fmt.Sprintf(`<p style="margin: 12px 0 0 0; font-size: 12.5px; line-height: 1.6; color: #334155;">Anda dapat mencoba ulang pembayaran otomatis di menu Langganan atau beralih ke metode <strong>Pembayaran Manual yang tersedia (%s)</strong>.</p>`, html.EscapeString(strings.TrimSpace(manualMethodsLabel[0])))
	}

	subject = fmt.Sprintf("[Catavor Tagihan] Pembayaran Invoice %s Gagal Diproses — Paket %s (%s)", orderNum, targetPlanName, storeTitle)
	title := "Pembayaran Tidak Berhasil Diproses"
	subtitle := fmt.Sprintf("Transaksi %s untuk Paket %s tidak dapat diselesaikan oleh penyedia pembayaran", orderNum, targetPlanName)

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Pembayaran untuk invoice <strong>%s</strong> (<strong>Paket %s</strong>) pada toko <strong>%s</strong> dinyatakan gagal oleh penyedia saluran pembayaran.</p>

	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #f8fafc; border-radius: 10px; border: 1px solid #e2e8f0; margin-bottom: 18px;">
		<tr>
			<td class="inner-card-pad" style="padding: 16px 18px;">
				<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0">
					<tr><td style="padding: 6px 0; color: #64748b; font-size: 12.5px;">Nomor Invoice</td><td align="right" style="padding: 6px 0; font-weight: 700; color: #0f172a; font-size: 12.5px; font-family: monospace;">%s</td></tr>
					<tr><td style="padding: 6px 0; color: #64748b; font-size: 12.5px;">Status Transaksi</td><td align="right" style="padding: 6px 0; font-weight: 800; color: #dc2626; font-size: 12.5px;">GAGAL DIPROSES</td></tr>
					<tr><td style="padding: 6px 0; color: #64748b; font-size: 12.5px;">Paket Tujuan</td><td align="right" style="padding: 6px 0; font-weight: 700; color: #0f172a; font-size: 12.5px;">Paket %s</td></tr>
					<tr><td style="padding: 6px 0; color: #64748b; font-size: 12.5px;">Nominal Tagihan</td><td align="right" style="padding: 6px 0; font-weight: 700; color: #0f172a; font-size: 12.5px;">%s</td></tr>
					<tr><td style="padding: 6px 0; color: #64748b; font-size: 12.5px;">Saluran Pembayaran</td><td align="right" style="padding: 6px 0; font-weight: 600; color: #334155; font-size: 12.5px;">%s</td></tr>
					%s
					%s
				</table>
			</td>
		</tr>
	</table>

	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #fef2f2; border-radius: 8px; border-left: 4px solid #dc2626; margin-bottom: 14px;">
		<tr>
			<td class="inner-card-pad" style="padding: 13px 16px; font-size: 12.5px; line-height: 1.6; color: #991b1b;">
				<strong>Keamanan Saldo &amp; Katalog:</strong> Katalog toko Anda tetap berjalan normal sesuai paket aktif saat ini. Apabila dana sempat terdebet pada rekening atau dompet digital Anda, sistem penyedia pembayaran umumnya melakukan pengembalian otomatis. Jika membutuhkan bantuan, hubungi Pusat Bantuan dengan menyertakan nomor invoice di atas.
			</td>
		</tr>
	</table>
	%s`,
		html.EscapeString(safeOwner),
		html.EscapeString(orderNum),
		html.EscapeString(targetPlanName),
		html.EscapeString(storeTitle),
		html.EscapeString(orderNum),
		html.EscapeString(targetPlanName),
		html.EscapeString(amountLabel),
		html.EscapeString(channelLabel),
		refRow,
		couponRow,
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
	subject = fmt.Sprintf("[Catavor Promosi] Invoice Iklan %s Kedaluwarsa (%s)", orderNum, storeTitle)
	leadSentence := fmt.Sprintf("Tagihan promosi <strong>%s</strong> untuk kampanye <strong>%s</strong> pada toko <strong>%s</strong> telah melewati batas waktu pembayaran sehingga kampanye ditutup otomatis.", html.EscapeString(orderNum), html.EscapeString(safeCampaign), html.EscapeString(storeTitle))
	if isFailed {
		bannerLabel = "PEMBAYARAN IKLAN GAGAL"
		bannerColor = "#dc2626"
		statusBadge = "GAGAL DIPROSES"
		title = "Pembayaran Promosi Iklan Gagal Diproses"
		subtitle = fmt.Sprintf("Transaksi %s untuk kampanye %s tidak berhasil diproses penyedia pembayaran", orderNum, safeCampaign)
		subject = fmt.Sprintf("[Catavor Promosi] Pembayaran Iklan %s Gagal Diproses (%s)", orderNum, storeTitle)
		leadSentence = fmt.Sprintf("Pembayaran promosi <strong>%s</strong> untuk kampanye <strong>%s</strong> pada toko <strong>%s</strong> dinyatakan gagal oleh penyedia saluran pembayaran.", html.EscapeString(orderNum), html.EscapeString(safeCampaign), html.EscapeString(storeTitle))
	}

	nextStepHTML := `<p style="margin: 12px 0 0 0; font-size: 12.5px; line-height: 1.6; color: #334155;">Anda dapat mengajukan kampanye promosi baru kapan saja melalui menu Promosi &amp; Iklan di dashboard toko Anda.</p>`
	if len(manualMethodsLabel) > 0 && strings.TrimSpace(manualMethodsLabel[0]) != "" {
		nextStepHTML = fmt.Sprintf(`<p style="margin: 12px 0 0 0; font-size: 12.5px; line-height: 1.6; color: #334155;">Anda dapat mengajukan kembali kampanye promosi melalui pembayaran otomatis atau menggunakan metode <strong>Pembayaran Manual yang tersedia (%s)</strong>.</p>`, html.EscapeString(strings.TrimSpace(manualMethodsLabel[0])))
	}

	mainContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">%s</p>

	<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0" style="background-color: #f8fafc; border-radius: 10px; border: 1px solid #e2e8f0; margin-bottom: 16px;">
		<tr>
			<td class="inner-card-pad" style="padding: 16px 18px;">
				<table role="presentation" width="100%%" border="0" cellpadding="0" cellspacing="0">
					<tr><td style="padding: 6px 0; color: #64748b; font-size: 12.5px;">Nomor Invoice</td><td align="right" style="padding: 6px 0; font-weight: 700; color: #0f172a; font-size: 12.5px; font-family: monospace;">%s</td></tr>
					<tr><td style="padding: 6px 0; color: #64748b; font-size: 12.5px;">Status Transaksi</td><td align="right" style="padding: 6px 0; font-weight: 800; color: %s; font-size: 12.5px;">%s</td></tr>
					<tr><td style="padding: 6px 0; color: #64748b; font-size: 12.5px;">Kampanye</td><td align="right" style="padding: 6px 0; font-weight: 700; color: #0f172a; font-size: 12.5px;">%s</td></tr>
					<tr><td style="padding: 6px 0; color: #64748b; font-size: 12.5px;">Nominal Tagihan</td><td align="right" style="padding: 6px 0; font-weight: 700; color: #0f172a; font-size: 12.5px;">%s</td></tr>
					<tr><td style="padding: 6px 0; color: #64748b; font-size: 12.5px;">Saluran Pembayaran</td><td align="right" style="padding: 6px 0; font-weight: 600; color: #334155; font-size: 12.5px;">%s</td></tr>
				</table>
			</td>
		</tr>
	</table>
	%s`,
		html.EscapeString(safeOwner),
		leadSentence,
		html.EscapeString(orderNum),
		bannerColor,
		statusBadge,
		html.EscapeString(safeCampaign),
		html.EscapeString(amountLabel),
		html.EscapeString(channelLabel),
		nextStepHTML,
	)

	bodyHTML = wrapEmailLayout(bannerLabel, bannerColor, title, subtitle, mainContent, "Kelola Promosi & Iklan", subscriptionStoreAdminURL(storeSlug))
	return
}
