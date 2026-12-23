package database

import (
	"catavor-backend/internal/models"

	"github.com/rs/zerolog/log"
	"gorm.io/gorm"
)

// DefaultPlatformFAQs returns starter FAQ items using dynamic tokens so brand/company renames propagate cleanly.
func DefaultPlatformFAQs() []models.PlatformFAQ {
	return []models.PlatformFAQ{
		{
			Question:  "Apakah saya perlu menyewa hosting atau membeli domain terpisah?",
			Answer:    "Tidak perlu sama sekali! {{brand_name}} adalah platform SaaS lengkap. Begitu Anda mendaftar, link katalog Anda langsung aktif seketika di atas infrastruktur cloud kami yang cepat dan aman tanpa biaya server tambahan.",
			Category:  "platform",
			SortOrder: 1,
			IsActive:  true,
		},
		{
			Question:  "Bagaimana alur pelanggan memesan produk di katalog saya?",
			Answer:    "Pelanggan cukup membuka link katalog Anda di ponsel atau komputer, memilih produk yang disukai, lalu menekan tombol \"Pesan via WhatsApp\". Sistem secara otomatis membuat draf pesan WhatsApp yang terstruktur rapi per kategori produk sehingga penjual bisa langsung memproses pesanan dengan cepat.",
			Category:  "operasional",
			SortOrder: 2,
			IsActive:  true,
		},
		{
			Question:  "Apa itu fitur {{rekber_partner_name}} di platform {{brand_name}}?",
			Answer:    "{{rekber_partner_name}} adalah fasilitas Rekening Bersama berprinsip Syariah untuk menjembatani transaksi yang aman, adil, dan transparan antara pembeli dan penjual. Dana pembeli diamankan terlebih dahulu hingga produk atau layanan diterima dengan baik.",
			Category:  "keamanan",
			SortOrder: 3,
			IsActive:  true,
		},
		{
			Question:  "Apakah ada potongan komisi atau biaya transaksi per penjualan?",
			Answer:    "0% Komisi! {{brand_name}} tidak memotong sepeser pun dari nominal penjualan Anda. Seluruh pembayaran dari pembeli dan data pelanggan 100% menjadi milik Anda seutuhnya.",
			Category:  "biaya",
			SortOrder: 4,
			IsActive:  true,
		},
		{
			Question:  "Apa keunggulan 8 format katalog di {{brand_name}} dibanding biolink biasa?",
			Answer:    "Biolink biasa hanya berupa daftar tautan teks statis. {{brand_name}} menyediakan formulir atribut khusus sesuai industrinya: bobot & bahan untuk barang fisik, masa simpan & suhu untuk kuliner, jam layanan & jangkauan untuk jasa, spesifikasi file & lisensi untuk produk digital, taksonomi latin untuk hewan & tanaman hias, legalitas sertifikat & luas tanah/bangunan untuk properti, serta spesifikasi kendaraan, surat, dan skema jual/sewa untuk otomotif.",
			Category:  "fitur",
			SortOrder: 5,
			IsActive:  true,
		},
		{
			Question:  "Apakah saya bisa mengubah foto, harga, atau menambah produk kapan saja?",
			Answer:    "Tentu! Anda memiliki akses penuh ke Dashboard Admin untuk menambah item baru, mengedit harga promo, mengganti foto produk dengan kompresi WebP otomatis, hingga mengatur jam operasional toko kapan saja.",
			Category:  "operasional",
			SortOrder: 6,
			IsActive:  true,
		},
	}
}

func seedDefaultPlatformFAQs(db *gorm.DB) {
	if db == nil {
		return
	}
	var count int64
	if err := db.Model(&models.PlatformFAQ{}).Count(&count).Error; err != nil {
		log.Warn().Err(err).Msg("Gagal memeriksa tabel platform_faqs saat seeding awal")
		return
	}
	if count > 0 {
		return
	}
	defaults := DefaultPlatformFAQs()
	for i := range defaults {
		if err := db.Create(&defaults[i]).Error; err != nil {
			log.Warn().Err(err).Msg("Gagal menambahkan item default Master FAQ")
			return
		}
	}
	log.Info().Int("count", len(defaults)).Msg("Master FAQ default seeded successfully")
}
