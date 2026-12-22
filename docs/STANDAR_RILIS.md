# Standar rilis Catavor untuk agen

Gunakan panduan ini saat menyiapkan atau menjalankan rilis. Izin mengikuti permintaan pengguna. Permintaan audit, perbaikan lokal, atau push ke staging saja tidak mencakup deploy production. Laporkan tahap terakhir yang benar-benar berhasil.

## Aturan yang berlaku

Acuan pemeriksaan ialah GitHub dan konfigurasi pada `origin/main` per `fff7446e`. Verifikasi ulang sebelum rilis karena aturan dapat berubah. Checkout lama dapat memiliki workflow yang berbeda.

| Target | Proteksi GitHub yang terverifikasi | Tindakan agen |
| --- | --- | --- |
| `dev` | Penghapusan dan non-fast-forward diblokir | Jalankan kedua workflow dan tunggu sukses sebelum promosi. |
| `staging` | Proteksi yang sama serta pemeriksaan ketat `CI OK` dan `Gitleaks Secret Scanner` | Uji paket di staging dan tunggu kedua workflow staging sukses sebelum promosi. |
| `main` | Sama dengan staging | Tunggu kedua workflow main sukses sebelum aktivasi production. Verifikasi layanan setelah aktivasi. |

Dua workflow yang diperiksa ialah [CI](../.github/workflows/ci.yml) dan [Security & Secret Leak Audit](../.github/workflows/security-audit.yml). Periksa aturan efektif melalui GitHub Rules atau API `GET /repos/{owner}/{repo}/rules/branches/{branch}`. Periksa juga pembatasan lain yang ditampilkan GitHub. Jangan menonaktifkan proteksi, memakai akses bypass, atau melakukan force-push.

[Release](../.github/workflows/release.yml) merupakan jalur image lewat tag versi atau pemicu manual. Gunakan hanya bila rilis memang memakai jalur tersebut. Push ke main dan publikasi image belum membuktikan VPS sudah diperbarui.

## 1. Tetapkan kandidat

- Konfirmasi cakupan perubahan, lingkungan tujuan dan batas gangguan yang disetujui. Gunakan satu pelaksana deploy per lingkungan. Jika ada rilis bersamaan, koordinasikan sebelum mengubah target.
- Jalankan pemeriksaan berikut di root repo. Hentikan promosi jika fetch gagal, ada konflik, atau perubahan di luar cakupan belum dipisahkan. Gunakan worktree terpisah bila perlu. Jangan membersihkan pekerjaan agen lain dengan reset, clean, atau stash otomatis.

```sh
git status --short --branch
git worktree list
git fetch origin dev staging main
git rev-parse HEAD origin/dev origin/staging origin/main
git log --oneline origin/main..HEAD
git diff --stat origin/main...HEAD
git diff --check origin/main...HEAD
```

- Bandingkan setiap tujuan dengan kandidat, termasuk commit yang sudah ada di dev atau staging dan belum disetujui untuk production. Periksa seluruh diff, berkas baru dan isi staging area Git. Mulai dari basis terbaru dan ambil hanya perubahan yang diminta. Jangan menyertakan kredensial, konfigurasi lokal, backup, log, data pengguna, atau indeks Graphify.
- Jalankan tes yang relevan, lint, dan build ketiga frontend sesuai AGENTS.md. Untuk perbaikan bug, catat reproduksi sebelum perbaikan dan bukti setelahnya. Gunakan data sintetis dan lingkungan uji terisolasi. Ikuti [checklist keamanan](../SECURITY_CHECKLIST.md) serta aturan audit proyek.
- Catat SHA lengkap kandidat. Periksa ulang SHA branch remote sebelum setiap promosi. Bila target berubah, bandingkan ulang dan hentikan promosi otomatis. Jika diperlukan merge commit atau resolusi konflik, uji SHA hasilnya kembali dari dev sampai staging sebelum production.

## 2. Promosikan satu SHA

1. Push kandidat ke dev melalui fast-forward bila diizinkan. Jika aturan mewajibkan PR, ikuti aturan itu. Pastikan SHA remote benar.
2. Di GitHub Actions, cocokkan cabang, SHA lengkap, pemicu push, nama workflow, status selesai dan hasil sukses untuk kedua workflow. Periksa hasil job backend, ketiga frontend, keamanan, E2E, CI OK dan Gitleaks. Buka log tes regresi yang relevan dan pastikan skenario benar-benar dijalankan. Catat tautan run dan percobaan.
3. Promosikan SHA yang lulus ke staging. Siapkan backup staging, aktifkan paket dan uji langsung. Sebelum meneruskan ke main, wajib ada bukti uji layanan staging serta hasil kedua workflow untuk push staging.
4. Promosikan SHA yang sama ke main. Ulangi pemeriksaan Actions untuk push main. Pastikan SHA yang diuji di staging, main dan paket yang akan dipasang cocok. Untuk paket yang sama, bandingkan SHA-256 dengan paket staging. Jika perlu build ulang, verifikasi kembali paket tersebut di staging.
5. Jika hasil masih antre, gagal, dibatalkan, hilang, atau tes wajib dilewati, tahan promosi. Periksa log, fixture, dan kemungkinan bug. Ulangi job bila ada alasan yang tercatat. Jangan mengulang sampai hijau tanpa diagnosis. Bila produk atau tes berubah, mulai lagi untuk SHA baru. Ikuti batas dua percobaan pada AGENTS.md.

## 3. Siapkan aktivasi dan rollback

Catat versi aktif, kesehatan awal, ruang disk, target lingkungan, checksum, kepemilikan dan izin berkas. Pastikan backup dapat dibaca dan langkah pemulihan dapat dijalankan sebelum mengalihkan trafik. Pisahkan konfigurasi, database, media dan rahasia antarlingkungan. Jangan mencetak nilai rahasia atau menyertakannya dalam laporan.

| Jenis perubahan | Sebelum aktivasi | Jika perlu kembali |
| --- | --- | --- |
| Dokumentasi saja | Verifikasi diff dan hasil CI yang berlaku. | Gunakan revert Git bila perlu. Tidak perlu deploy aplikasi. |
| Aset frontend | Bangun desktop, tablet, mobile. Siapkan paket terpisah, verifikasi checksum, pertahankan aset lama yang masih dipakai tab terbuka. Alihkan direktori secara atomik setelah memeriksa target. | Kembalikan direktori sebelumnya dan uji ketiga aplikasi. Hindari restart bila server dapat membaca aset baru langsung. |
| Backend, CLI, worker atau konfigurasi | Verifikasi versi yang kompatibel, izin dan konfigurasi. Cadangkan artefak aktif. Uji penghentian dan restart di staging. Pilih waktu sepi sesuai izin. | Pulihkan artefak dan konfigurasi yang kompatibel, jalankan kembali layanan terdampak dan verifikasi. |
| Database atau media | Ikuti runbook pemulihan dari branch rilis terkini. Verifikasi backup, bukti uji pemulihan, kompatibilitas skema lama dan baru serta hak migrator terpisah. | Jangan menimpa data baru dengan restore otomatis. Ikuti prosedur pemulihan khusus, rekonsiliasi perubahan setelah backup dan eskalasi jika ada risiko kehilangan data. |

Rujukan operasional tersedia di [Go-Live Runbook](../deploy/GO_LIVE_RUNBOOK.md), [panduan deployment](deployment.md) dan `deploy/POSTGRES_RECOVERY.md` pada branch rilis terkini. Jika prosedur saling bertentangan, tahan tindakan berisiko sampai lingkungan dan prosedur yang benar terverifikasi.

## 4. Verifikasi hasil dan putuskan rollback

- Segera periksa layanan, HTTP `/health` pada origin, akses melalui domain tujuan, dan bukti versi aktif seperti hash aset setiap perangkat atau checksum biner. Periksa log 5xx, error JavaScript, worker dan alarm yang terdampak.
- Uji alur terkait pada desktop, tablet dan mobile. Gunakan data sintetis di staging. Di production gunakan uji baca-saja atau formulir tanpa submit kecuali tindakan nyata telah diizinkan. Bedakan tes CI, simulasi browser dan pengujian langsung.
- Bila setelah aktivasi layanan tidak sehat atau alur utama gagal, mulai rollback yang aman. Gunakan batas waktu yang disetujui untuk rilis itu. Batas 30 detik pernah disetujui untuk restart tertentu dan tidak otomatis berlaku untuk semua pekerjaan. Jangan menunggu tenggat bila kerusakan sudah jelas.
- Setelah rollback, verifikasi versi lama, kesehatan dan alur utama. Laporkan insiden serta perbedaan antara Git dan kondisi live. Jangan mengubah riwayat branch untuk menyamakan status.
- Nyatakan live hanya setelah verifikasi. Bila ada bukti yang belum tersedia, sebutkan yang belum teruji dan lingkungan yang masih memakai versi sebelumnya.

## Catatan serah terima

| Bukti | Isi yang perlu dicatat |
| --- | --- |
| Lingkup | Perubahan, jenis rilis, izin, batas gangguan dan waktu dengan zona waktu |
| Git dan CI | SHA sebelum dan sesudah, tautan kedua workflow per branch, hasil tes regresi serta alasan rerun |
| Staging | Versi aktif, checksum paket, perangkat, skenario dan hasil |
| Production | Versi aktual, waktu aktivasi, status health, alur yang diuji serta hasil pemeriksaan log |
| Pemulihan | Referensi backup nonrahasia, pemeriksaan integritas, pemicu rollback dan hasil jika digunakan |
| Status akhir | Tahap terakhir, risiko tersisa, hal yang belum diuji dan tindakan selanjutnya |
