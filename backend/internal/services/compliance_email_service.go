package services

import (
	"fmt"
	"html"
	"strings"
	"time"
)

// SendSingleCatalogBannedEmail dispatches an official compliance notification email to the merchant
// when a single catalog profile is permanently banned, confirming that their account identity
// and any other catalog profiles remain completely unaffected and active.
func SendSingleCatalogBannedEmail(toEmail, catalogTitle, catalogSlug, reportNumber, reasonLabel, adminNotes string) {
	toEmail = strings.TrimSpace(toEmail)
	if toEmail == "" {
		return
	}

	if catalogTitle == "" {
		catalogTitle = catalogSlug
	}
	if reportNumber == "" {
		reportNumber = fmt.Sprintf("MOD-%d", time.Now().Unix())
	}
	if reasonLabel == "" {
		reasonLabel = "Pelanggaran Ketentuan Layanan & Pedoman Komunitas Platform"
	}
	if adminNotes == "" {
		adminNotes = "Penonaktifan permanen atas pertimbangan keamanan dan kepatuhan platform."
	}

	safeTitle := html.EscapeString(catalogTitle)
	safeSlug := html.EscapeString(catalogSlug)
	safeReportNumber := html.EscapeString(reportNumber)
	safeReason := html.EscapeString(reasonLabel)
	safeNotes := html.EscapeString(adminNotes)

	baseURL := getBaseURL()
	hostLabel := strings.TrimPrefix(strings.TrimPrefix(baseURL, "https://"), "http://")

	subject := fmt.Sprintf("[Catavor Kepatuhan] Keputusan Final: Penonaktifan Permanen Profil Katalog '%s' - #%s", safeTitle, safeReportNumber)
	headline := "Pemberitahuan Penonaktifan Permanen Profil Katalog"
	subtitle := fmt.Sprintf("Keputusan Resmi Tim Trust & Safety - Berkas #%s", safeReportNumber)

	bodyContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Halo Pengelola <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Berdasarkan hasil investigasi mendalam Tim Kepatuhan &amp; Keamanan Platform Catavor (Trust &amp; Safety), kami memberitahukan bahwa profil katalog berikut telah <strong>ditutup dan dinonaktifkan secara permanen</strong>:</p>

	%s

	%s

	<p style="margin: 0 0 12px 0; font-size: 12.5px; color: #475569; line-height: 1.6;">Seluruh data media dan informasi yang terkait dengan profil katalog yang ditutup telah dibersihkan secara aman dari server publik dan nama tautan (slug) telah dimasukkan ke dalam daftar terlarang sistem demi perlindungan ekosistem platform.</p>
	<p style="margin: 0; font-size: 12.5px; color: #334155;">Hormat kami,<br><strong>Tim Kepatuhan &amp; Keamanan Platform Catavor (Trust &amp; Safety)</strong></p>
	`,
		safeTitle,
		buildEmailLedgerCard([]emailLedgerRow{
			{Label: "Nama Profil Katalog", ValueHTML: safeTitle},
			{Label: "Tautan Katalog", ValueHTML: fmt.Sprintf("%s/%s", html.EscapeString(hostLabel), safeSlug), Monospace: true},
			{Label: "Nomor Tiket Berkas", ValueHTML: "#" + safeReportNumber, Monospace: true},
			{Label: "Kategori Pelanggaran", ValueHTML: safeReason, ValueColor: "#b91c1c"},
			{Label: "Catatan Kepatuhan", ValueHTML: fmt.Sprintf(`<em>"%s"</em>`, safeNotes)},
		}),
		buildEmailCalloutBox("success", "Pemberitahuan Status Akun & Profil Katalog Lain", fmt.Sprintf(
			`Sanksi penonaktifan ini <strong>hanya berlaku khusus untuk profil katalog di atas</strong>. Identitas akun pengguna Anda beserta <strong>seluruh profil katalog Anda yang lain tetap aman, berstatus aktif, dan tidak terdampak</strong>. Anda dapat terus mengelola profil lainnya melalui <a href="%s/catalogs" style="color: #047857; font-weight: 700; text-decoration: underline;">Portal Katalog Catavor</a>.`,
			html.EscapeString(baseURL),
		)),
	)

	sendHTMLEmail(toEmail, subject, headline, subtitle, bodyContent, "Buka Portal Katalog Catavor", "/catalogs")
}

// SendIdentityBannedEmail dispatches an official compliance notification email to the user
// when their entire account identity and all related catalog profiles are permanently terminated.
func SendIdentityBannedEmail(toEmail, userName, reportNumber, reasonLabel, adminNotes string) {
	toEmail = strings.TrimSpace(toEmail)
	if toEmail == "" {
		return
	}

	if userName == "" {
		userName = "Pengguna Platform"
	}
	if reportNumber == "" {
		reportNumber = fmt.Sprintf("IDENTITY-%d", time.Now().Unix())
	}
	if reasonLabel == "" {
		reasonLabel = "Pelanggaran Fatal / Kejahatan Terencana Terhadap Ketentuan Layanan"
	}
	if adminNotes == "" {
		adminNotes = "Pemutusan akses permanen sehubungan dengan pelanggaran fatal platform."
	}

	safeName := html.EscapeString(userName)
	safeEmail := html.EscapeString(toEmail)
	safeReportNumber := html.EscapeString(reportNumber)
	safeReason := html.EscapeString(reasonLabel)
	safeNotes := html.EscapeString(adminNotes)

	subject := fmt.Sprintf("[Catavor Kepatuhan] KEPUTUSAN FINAL: Pemutusan Akses & Penutupan Akun Permanen - #%s", safeReportNumber)
	headline := "Pemutusan Layanan & Pemblokiran Identitas Penuh"
	subtitle := fmt.Sprintf("Keputusan Final Penegakan Kepatuhan Platform - Berkas #%s", safeReportNumber)

	bodyContent := fmt.Sprintf(`
	<p style="margin: 0 0 14px 0;">Yth. <strong>%s</strong>,</p>
	<p style="margin: 0 0 16px 0;">Berdasarkan hasil audit menyeluruh dan penegakan kepatuhan atas pelanggaran berat terhadap Syarat Layanan dan Kebijakan Keamanan Platform Catavor, kami menyampaikan keputusan final penutupan akses akun:</p>

	%s

	%s

	<p style="margin: 0 0 12px 0; font-size: 12.5px; color: #475569; line-height: 1.6;">Keputusan ini bersifat final dan mengikat demi menjaga keamanan seluruh pelaku usaha dan masyarakat dalam ekosistem platform Catavor.</p>
	<p style="margin: 0; font-size: 12.5px; color: #334155;">Hormat kami,<br><strong>Direktorat Kepatuhan &amp; Keamanan Platform Catavor (Trust &amp; Safety)</strong></p>
	`,
		safeName,
		buildEmailCalloutBox("danger", "Dampak Keputusan Pemblokiran Identitas (Identity Ban)", fmt.Sprintf(
			`<ol style="margin: 4px 0 0 0; padding-left: 18px; line-height: 1.65;">
				<li style="margin-bottom: 4px;"><strong>Penutupan Seluruh Profil Katalog:</strong> Seluruh profil katalog yang terdaftar di bawah akun email Anda telah ditutup dan dinonaktifkan secara permanen.</li>
				<li style="margin-bottom: 4px;"><strong>Pencabutan Sesi &amp; Akses Login:</strong> Seluruh hak akses dan sesi login akun Anda telah dicabut secara permanen di seluruh sistem.</li>
				<li><strong>Pendaftaran Daftar Hitam (Blacklist):</strong> Alamat email Anda (%s) telah didaftarkan ke daftar hitam platform secara permanen dan tidak diizinkan mendaftar akun baru di masa mendatang.</li>
			</ol>`,
			safeEmail,
		)),
		buildEmailLedgerCard([]emailLedgerRow{
			{Label: "Nomor Berkas", ValueHTML: "#" + safeReportNumber, Monospace: true},
			{Label: "Alasan Penindakan", ValueHTML: safeReason, ValueColor: "#b91c1c"},
			{Label: "Catatan Resmi Penegakan", ValueHTML: fmt.Sprintf(`<em>"%s"</em>`, safeNotes)},
		}),
	)

	sendHTMLEmail(toEmail, subject, headline, subtitle, bodyContent, "", "")
}

// sendHTMLEmail executes SMTP delivery via persistent queue.
func sendHTMLEmail(toEmail, subject, headline, subtitle, bodyContent, ctaLabel, ctaURL string) {
	htmlMessage := wrapEmailLayout("KEPUTUSAN KEPATUHAN", "#be123c", headline, subtitle, bodyContent, ctaLabel, ctaURL)
	_, _ = EnqueueEmail(toEmail, "", "Catavor Trust & Safety", subject, htmlMessage, "compliance_banned", "")
}
