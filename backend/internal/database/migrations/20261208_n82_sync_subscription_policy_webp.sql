-- N-82: Sync unmodified legacy v2.0 default `subscription` policy row in `policy_versions`
-- from outdated storage-centric tiers ("10 produk / 50 MB", "100 produk / 500 MB",
-- "Enterprise / multi-gigabyte") to the current value-based tiers (Free 15 item, Pro Starter
-- 150 item, Pro Bisnis Unlimited) with automatic WebP HD optimization & Fair Usage Policy.
-- Guarded with relation existence/type checks AND legacy-content predicate so fresh DBs boot
-- cleanly and any admin-customized policy text is never overwritten. Idempotent.

DO $$
BEGIN
    IF to_regclass('public.policy_versions') IS NOT NULL
       AND (SELECT relkind FROM pg_class WHERE oid = to_regclass('public.policy_versions')) = 'r' THEN
        UPDATE policy_versions
        SET summary_of_changes = 'Pembaruan matriks kuota paket Free / Pro Starter / Pro Bisnis, optimasi foto WebP HD otomatis & Fair Usage Policy, aturan siklus penagihan, kebijakan non-refundable, proteksi downgrade, dan Store Dormancy Engine.',
            content = $md$# Ketentuan Langganan Merchant, Kuota & Masa Aktif Toko

> **Ringkasan Eksekutif:** Ketentuan paket berlangganan merchant, batas kuota produk, optimasi media WebP & kebijakan penggunaan wajar (Fair Usage), mekanisme pembayaran resmi, kebijakan non-refundable, serta prosedur Store Dormancy bagi toko tidak aktif.

---

### Pasal 1: Tingkatan Paket Langganan, Batas Produk, & Optimasi Media

Catavor menyediakan pilihan tingkatan paket langganan bagi pengelola profil katalog merchant guna mengakomodasi skala bisnis yang beragam. Seluruh foto produk yang diunggah otomatis dioptimalkan ke format WebP HD untuk kecepatan muat etalase yang maksimal.

**Ketentuan Pokok & Poin Kepatuhan:**
- Paket Gratis Terbatas (Free): Ditujukan untuk bisnis perintis dengan batas hingga 15 item aktif dan hingga 10 foto HD per item (kompresi WebP otomatis).
- Paket Pro Starter (Bisnis Berkembang): Menyediakan kapasitas hingga 150 item aktif, 10 foto HD per item, lencana Pro terverifikasi, prioritas pencarian, dan 100% bebas iklan sponsor.
- Paket Pro Bisnis (Skala Besar): Menawarkan kuota produk tanpa batas (Unlimited), integrasi Custom Domain pribadi, dukungan prioritas VIP, serta kebijakan penggunaan wajar media (Fair Usage Policy) demi menjaga stabilitas infrastruktur platform.

### Pasal 2: Siklus Penagihan, Metode Pembayaran Resmi, & Kebijakan Non-Refundable

Langganan paket berbayar diaktifkan melalui pembayaran berkala (bulanan atau tahunan) menggunakan saluran pembayaran resmi yang disediakan oleh platform.

**Ketentuan Pokok & Poin Kepatuhan:**
- Metode pembayaran sah mencakup integrasi Payment Gateway Aulaa (QRIS instan, Virtual Account, E-Wallet) atau verifikasi transfer bank manual resmi platform.
- Kebijakan Non-Refundable: Biaya langganan paket yang telah dibayarkan dan telah aktif digunakan bersifat final dan tidak dapat dikembalikan (non-refundable) kecuali terjadi kesalahan penagihan ganda dari pihak platform.
- Pengelola bertanggung jawab menyelesaikan tagihan perpanjangan sebelum tanggal jatuh tempo guna menghindari penghentian otomatis fitur premium.

### Pasal 3: Berakhirnya Masa Langganan (Downgrade) & Perlindungan Over-Quota

Apabila masa langganan paket berbayar berakhir dan tidak diperpanjang, status akun profil katalog akan otomatis disesuaikan ke Paket Free.

**Ketentuan Pokok & Poin Kepatuhan:**
- Perlindungan Data: Produk yang telah diunggah sebelumnya tidak akan dihapus seketika dari database, namun produk yang melebihi batas kuota Free akan disembunyikan sementara (draft/hidden) dari etalase publik.
- Pengelola tidak dapat menambah produk aktif baru hingga jumlah item berada di bawah ambang batas paket aktif.
- Reaktivasi paket berbayar akan otomatis memulihkan kembali seluruh produk dan media yang tersembunyi.

### Pasal 4: Mesin Keaktifan Toko (Store Dormancy Engine) & Perpanjangan Aktivitas

Guna menjaga kualitas direktori publik dari toko-toko mati yang tidak lagi melayani pembeli, Catavor menerapkan sistem Store Dormancy Engine otomatis.

**Ketentuan Pokok & Poin Kepatuhan:**
- Toko paket Free yang tidak memiliki aktivitas atau pembaruan katalog akan menerima Peringatan Awal pada hari ke-30 dan Peringatan Terakhir pada hari ke-38.
- Jika tetap tidak aktif sampai hari ke-45, katalog toko dinonaktifkan sementara (Dormant/Suspended) dan disembunyikan dari publik guna menjaga kualitas direktori.
- Pengelola memiliki masa tenggang 15 hari (hingga hari ke-60) untuk mengaktifkan kembali tokonya secara instan tanpa biaya melalui tautan reaktivasi email atau tombol Perpanjang Masa Aktif di dashboard admin sebelum data dan media dihapus permanen.$md$,
            sections = $json${
  "category": "Model Layanan Bisnis & Keberlanjutan Sistem",
  "badge": "Ketentuan Komersial Merchant",
  "icon_key": "file-text",
  "summary": "Ketentuan paket berlangganan merchant, batas kuota produk, optimasi media WebP & kebijakan penggunaan wajar (Fair Usage), mekanisme pembayaran resmi, kebijakan non-refundable, serta prosedur Store Dormancy bagi toko tidak aktif.",
  "articles": [
    {
      "number": "Pasal 1",
      "heading": "Tingkatan Paket Langganan, Batas Produk, & Optimasi Media",
      "content": "Catavor menyediakan pilihan tingkatan paket langganan bagi pengelola profil katalog merchant guna mengakomodasi skala bisnis yang beragam. Seluruh foto produk yang diunggah otomatis dioptimalkan ke format WebP HD untuk kecepatan muat etalase yang maksimal.",
      "highlights": [
        "Paket Gratis Terbatas (Free): Ditujukan untuk bisnis perintis dengan batas hingga 15 item aktif dan hingga 10 foto HD per item (kompresi WebP otomatis).",
        "Paket Pro Starter (Bisnis Berkembang): Menyediakan kapasitas hingga 150 item aktif, 10 foto HD per item, lencana Pro terverifikasi, prioritas pencarian, dan 100% bebas iklan sponsor.",
        "Paket Pro Bisnis (Skala Besar): Menawarkan kuota produk tanpa batas (Unlimited), integrasi Custom Domain pribadi, dukungan prioritas VIP, serta kebijakan penggunaan wajar media (Fair Usage Policy) demi menjaga stabilitas infrastruktur platform."
      ]
    },
    {
      "number": "Pasal 2",
      "heading": "Siklus Penagihan, Metode Pembayaran Resmi, & Kebijakan Non-Refundable",
      "content": "Langganan paket berbayar diaktifkan melalui pembayaran berkala (bulanan atau tahunan) menggunakan saluran pembayaran resmi yang disediakan oleh platform.",
      "highlights": [
        "Metode pembayaran sah mencakup integrasi Payment Gateway Aulaa (QRIS instan, Virtual Account, E-Wallet) atau verifikasi transfer bank manual resmi platform.",
        "Kebijakan Non-Refundable: Biaya langganan paket yang telah dibayarkan dan telah aktif digunakan bersifat final dan tidak dapat dikembalikan (non-refundable) kecuali terjadi kesalahan penagihan ganda dari pihak platform.",
        "Pengelola bertanggung jawab menyelesaikan tagihan perpanjangan sebelum tanggal jatuh tempo guna menghindari penghentian otomatis fitur premium."
      ]
    },
    {
      "number": "Pasal 3",
      "heading": "Berakhirnya Masa Langganan (Downgrade) & Perlindungan Over-Quota",
      "content": "Apabila masa langganan paket berbayar berakhir dan tidak diperpanjang, status akun profil katalog akan otomatis disesuaikan ke Paket Free.",
      "highlights": [
        "Perlindungan Data: Produk yang telah diunggah sebelumnya tidak akan dihapus seketika dari database, namun produk yang melebihi batas kuota Free akan disembunyikan sementara (draft/hidden) dari etalase publik.",
        "Pengelola tidak dapat menambah produk aktif baru hingga jumlah item berada di bawah ambang batas paket aktif.",
        "Reaktivasi paket berbayar akan otomatis memulihkan kembali seluruh produk dan media yang tersembunyi."
      ]
    },
    {
      "number": "Pasal 4",
      "heading": "Mesin Keaktifan Toko (Store Dormancy Engine) & Perpanjangan Aktivitas",
      "content": "Guna menjaga kualitas direktori publik dari toko-toko mati yang tidak lagi melayani pembeli, Catavor menerapkan sistem Store Dormancy Engine otomatis.",
      "highlights": [
        "Toko paket Free yang tidak memiliki aktivitas atau pembaruan katalog akan menerima Peringatan Awal pada hari ke-30 dan Peringatan Terakhir pada hari ke-38.",
        "Jika tetap tidak aktif sampai hari ke-45, katalog toko dinonaktifkan sementara (Dormant/Suspended) dan disembunyikan dari publik guna menjaga kualitas direktori.",
        "Pengelola memiliki masa tenggang 15 hari (hingga hari ke-60) untuk mengaktifkan kembali tokonya secara instan tanpa biaya melalui tautan reaktivasi email atau tombol Perpanjang Masa Aktif di dashboard admin sebelum data dan media dihapus permanen."
      ]
    }
  ]
}$json$::jsonb,
            updated_at = NOW()
        WHERE type = 'subscription'
          AND is_active = TRUE
          AND (
              content LIKE '%50 MB%'
              OR content LIKE '%500 MB%'
              OR content LIKE '%multi-gigabyte%'
              OR sections::text LIKE '%50 MB%'
              OR sections::text LIKE '%500 MB%'
              OR sections::text LIKE '%multi-gigabyte%'
          );
    END IF;
END $$;
