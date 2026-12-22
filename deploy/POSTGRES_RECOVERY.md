# Pemulihan dan migrasi dengan akun PostgreSQL terpisah

Berlaku untuk VPS Linux Catavor, database `catavor` pada PostgreSQL 17. Ini prosedur operator, tanpa aktivasi otomatis. **Tahan perubahan produksi** sampai semua bukti prasyarat tersedia. Lakukan penataan artefak, peralihan akun, migrasi DDL dan rilis aplikasi pada jendela berbeda. Jangan gabungkan dengan reboot, Redis, TLS atau perubahan firewall.

## 1. Bukti yang diperlukan sebelum pengalihan

1. Catat operator aplikasi, DBA, pemegang kunci pemulihan, akses konsol cadangan, waktu mulai dan batas pembatalan. Tetapkan batas kehilangan data (RPO), lama pemulihan (RTO) dan toleransi latensi atau kegagalan. Tanpa kesepakatan atau tanpa hasil latihan yang memenuhi batas, tunda. Pertahankan dua sesi operator independen. Bekukan deploy, perubahan hak, konfigurasi dan penjadwalan lain selama operasi.
2. Bandingkan `system_identifier`, database, versi, mode primary dan TLS dengan inventaris tepercaya. Catat SHA commit dan biner server serta CLI, checksum aset tiga perangkat, riwayat migrasi, pemilik, ACL, hak bawaan, ekstensi dan hash HBA. Amankan unit, drop-in, konfigurasi dan metadata akses asli secara terenkripsi di luar repositori. Jangan memasukkan nilai rahasia ke tiket, argv, log atau paket.
3. Pastikan pemantauan, backup, cron, pipeline dan setiap pembaca env punya identitas yang tetap bekerja sesudah akun lama ditutup. Uji notifikasi sampai penerima uji. Rekam PID, latensi, tingkat kesalahan, antrean, jumlah sesi per akun, TLS, masa tunggu lock, kondisi staging dan puncak koneksi bersama.
4. Pada contoh 100 koneksi dengan tiga khusus dan nol cadangan lain, anggaran biasa 97. Jika staging memakai 20 slot, runtime produksi memakai 50 termasuk CLI, dan migrator memakai 3, tersisa 24 slot untuk konsumen lain dan cadangan operasional. Saat jatah runtime 50 terpakai penuh, CLI runtime atau backup bisa kehabisan slot meski cluster belum penuh. Ukur puncak, kurangi permintaan atau tunda. Hitung ulang untuk akun lama yang masih aktif, replika dan jadwal backup. Jangan menjalankan dua kumpulan worker.
5. Ambil cadangan sebelum perubahan. Latih pemulihan pada host terpisah dengan akses kunci mandiri dan tanpa rute keluar ke pelanggan. Uji HBA, unit systemd, reboot lab dan pengembalian aplikasi. Catat cakupan, penyimpangan dan waktu hingga bisnis dapat melayani kembali. Simulasi pada mesin yang sama belum memenuhi gerbang ini.

## 2. Menyiapkan artefak dan konfigurasi

- Di jendela tersendiri, inventarisasi pemilik, mode, ACL, jenis berkas, mount dan checksum akar instalasi, `bin`, `public`, dua biner serta tiga SPA. Simpan versi aktif beserta metadata dan versi pasangan server/CLI dari commit yang sama. Periksa ulang sebelum penggantian. Jangan mengubah pohon secara rekursif atau menggunakan berkas yang bisa ditulis layanan sebagai perintah root.
- Siapkan pohon pengganti di direktori operator tepercaya pada filesystem yang sama. Direktori dan biner 0755, aset statis 0644, pemilik operator rilis, tanpa izin tulis grup/lain, symlink atau berkas khusus. Cocokkan hash, versi arsitektur dan isi ketiga `index.html`. Pertahankan lokasi serta izin media publik dan privat yang terpisah. Tinjau jalur lain di bawah instalasi agar tidak tertinggal. Hentikan jika ada selisih yang belum dipahami.
- Latih pergantian pohon dan pemulihan pohon lama beserta metadata di replika. Gunakan isolasi trafik dan hentikan penulis sesuai jadwal. Pastikan restart terkontrol, akses aset, worker dan kedua probe sehat sebelum menerima perubahan. Untuk kegagalan instalasi, kembalikan artefak terverifikasi dan konfigurasi semula. Jangan memulihkan data hanya untuk mengganti biner.
- Siapkan `ENV_FILE` rilis secara atomik di lokasi privat operator, mode 0600 atau 0400, tanpa symlink. Isinya **konfigurasi efektif lengkap** dari sumber rahasia terkelola, termasuk Redis dan storage dengan satu definisi per kunci. Verifikasi kecocokan dengan unit efektif tanpa mencetak rahasia. Berkas dasar milik layanan atau overlay database saja tidak memenuhi syarat. Hindari `source` dan penelusuran perintah shell. Jaga rahasia lama dalam penyimpanan rollback terbatas.

## 3. Cadangan dan latihan pemulihan

**Sebelum setiap DDL**, catat waktu UTC, LSN, timeline, titik pemulihan dan versi aplikasi. Jeda penulis termasuk worker dengan prosedur yang disetujui dan sinkronkan titik transaksi dengan inventaris media. Konfirmasikan base backup utuh, arsip WAL sampai titik target dan pemulihan yang telah diuji. Simpan snapshot logis format custom, konfigurasi, globals, daftar pemilik dan ACL, media lokal publik dan privat serta inventaris dan versi objek R2. Gunakan lokasi terenkripsi, hash dari saluran terpisah, retensi teruji dan akses kunci dari luar mesin sumber. Jika ada perubahan setelah snapshot, hitung selisih sebelum memutuskan pemulihan.

Snapshot `pre_cutover_*` dari skrip rilis bersifat lokal, tanpa enkripsi bawaan. Pada jalur runtime snapshot itu dibuat setelah tahap migrasi terpisah. Gunakan volume terenkripsi, akses operator saja dan jadwal retensi. Arsip `pg_dump -Fc --no-owner --no-acl` tidak membawa semua otorisasi. Simpan bukti independen sebelum DDL. Lihat [pg_dump 17](https://www.postgresql.org/docs/17/app-pgdump.html).

| Jalur | Prosedur pemulihan terisolasi |
|---|---|
| Fisik, PITR | Pulihkan base backup dan rangkaian WAL pada instance kosong tanpa koneksi ke layanan aktif. Tahan replikasi, pengiriman WAL ke repositori aktif, timer dan integrasi eksternal. Verifikasi target, timeline, seluruh database dan status recovery sebelum promosi terisolasi. Klaster memuat staging juga. Jangan memundurkan klaster bersama untuk memulihkan satu aplikasi. Pulihkan konfigurasi dari salinan tersendiri sesuai [PITR PostgreSQL 17](https://www.postgresql.org/docs/17/continuous-archiving.html). |
| Logis, satu database | Periksa keaslian arsip, hash, ruang dan daftar isi sebelum dekripsi atau pemulihan. Gunakan salinan tepercaya yang didekripsi ke volume privat. Buat target baru, cocokkan locale dan ekstensi. Siapkan pemilik terbatas, schema public dan `pg_trgm` milik DBA sesuai inventaris. Tinjau daftar `pg_restore --list` dan kecualikan hanya objek yang sudah dipasang identik. Jangan memutar ulang globals tanpa pemeriksaan. |
| Media | Verifikasi hash, versi dan cakupan berkas publik serta privat ke lokasi baru, cocokkan referensi database, ACL dan pemisahan tenant. Uji sampel berkas dan akses privat lewat aplikasi tanpa memublikasikannya. Tahan penulisan saat rekonsiliasi. |

Contoh untuk sesi DBA pada target **baru dan kosong**, koneksi lokal sudah dipastikan terisolasi. Verifikasi identitas target dari inventaris terpisah sebelum perintah pemulihan. Tinjau `restore.list` secara manual setelah membuat daftar isi.

```sh
pg_restore --list database.dump > restore.list
```

```sh
pg_restore --exit-on-error --single-transaction --no-owner --no-privileges \
  --role=catavor_app --use-list=restore.list --dbname=catavor database.dump
```

[Transaksi tunggal pg_restore](https://www.postgresql.org/docs/17/app-pgrestore.html) menghindari hasil setengah terpasang jika SQL gagal. Pastikan kapasitas lock dan ruang mencukupi. Hindari `--clean` dan pemulihan ke database aktif. Bangun kembali izin yang disetujui dan periksa secara eksplisit. Verifikasi jumlah serta checksum migrasi, skema, constraint, sequence, data penanda, kuorum MFA, media dan akses TLS. Validasi koneksi baru setelah pemulihan. Ukur waktu hingga layanan dan worker sehat, bandingkan dengan RTO, hitung kesenjangan terhadap RPO. Jika ada selisih, isolasi target dan pertahankan sumber.

## 4. Pengalihan hak saja

Gunakan kit DBA yang checksum-nya sudah dicocokkan terpisah. Paket acuan memeriksa skema 41 migrasi, 67 tabel, 58 sequence dan satu view. Bila ada perubahan, buat dan latih ulang pemeriksaan berdasarkan tinjauan perubahan. Jangan melonggarkan pemeriksaan. Jangan jalankan seluruh berkas dalam satu perintah.

Gunakan `psql -X -v ON_ERROR_STOP=1` di sesi DBA yang bersih dan terikat target. Untuk setiap fase tulis sertakan `-v expected_cluster="$EXPECTED_CLUSTER" -v phase="$PHASE"` sesuai `RUNBOOK.md` dalam kit. Isi pengenal dari inventaris independen. Setiap fase mengelola transaksi sendiri. Catat hasil commit, periksa keadaan aktual jika koneksi terputus.

1. Jalankan 00 baca-saja. Setelah sesuai, 01 membuat runtime NOLOGIN. Siapkan SCRAM baru dan HBA TLS loopback dari contoh kit. Pastikan tiga aturan pertama benar, nol error dan tak ada konfigurasi tertunda lain sebelum reload PostgreSQL. Verifikasi log muat dan kesehatan staging. Jangan restart klaster.
2. Siapkan overlay khusus database `/etc/catavor/runtime-postgres.env` milik root 0600, berisi `DB_USER=catavor_runtime`, rahasia baru, target loopback produksi, port dan nama database terverifikasi, `DB_SSLMODE=require`, `SKIP_DB_MIGRATE=true` serta `DB_AUTO_MIGRATE=false`. Fase 02 membuka runtime. Uji identitas, TLS, pembacaan dan CLI ketat. Tutup sesi uji.
3. Cocokkan urutan EnvironmentFile dan pasang hanya drop-in `90-database-runtime.conf` menurut kit. Muat konfigurasi systemd setelah verifikasi, lalu restart hanya aplikasi produksi pada jendela yang telah disetujui. Verifikasi PID stabil, `/healthz` serta `/readyz` berulang kali 200, worker, antrean, latensi, staging dan semua sesi aplikasi baru memakai runtime melalui TLS. Tunggu sesi pemilik lama kosong secara alami, kemudian fase 03 menutup login pemilik dan 04 memeriksa hasil.
4. Pastikan pembaca env lama sudah dialihkan. Setelah jendela rollback selesai, singkirkan akses layanan ke rahasia lama dan atur rotasi tersendiri. Pantau satu siklus pekerjaan berkala dan backup.

## 5. Migrasi terpisah pada rilis mendatang

1. Jika tidak ada SQL baru, lewati pembuatan migrator. Jika ada, tinjau kompatibilitas dua versi aplikasi, durasi, kebutuhan lock dan izin objek baru. Uji kegagalan dan pengulangan pada salinan terisolasi. Perubahan destruktif atau tidak kompatibel perlu rencana pemulihan khusus. Siapkan pemeriksaan skema baru sebelum eksekusi. Bekukan konkurensi antarproses DDL dan rilis. Pastikan backup bagian 3 tersedia sebelum fase 40.
2. Setelah 04 lulus, fase 40 membuat migrator NOLOGIN. Beri sandi SCRAM sementara melalui jalur privat DBA. Fase 41 membuka akses tiga koneksi, sandi berlaku 15 menit. Jalankan hanya CLI terverifikasi dari commit kandidat sebagai pengguna terpisah tanpa hak root. Gunakan lingkungan sementara privat dengan `SKIP_DOTENV=true`, `DB_USER=catavor_migrator`, `DB_AUTO_MIGRATE=false` dan `SKIP_DB_MIGRATE=false`. CLI membaca konfigurasi aplikasi saat mulai. Gunakan `APP_ENV=production` eksplisit untuk produksi, `ALLOWED_ORIGINS` HTTPS nonlokal, `JWT_SECRET` yang memenuhi validasi dan kunci MFA terpisah sesuai kebijakan. Isi juga parameter koneksi database dan TLS dari sumber privat. Periksa kontrak konfigurasi versi kandidat di lab dan jangan mengimpor rahasia produksi ke lab. Verifikasi target, TLS, `session_user=catavor_migrator` dan `current_user=catavor_app` pada koneksi baru sebelum `catavor-admin-cli -migrate`. Jangan memasangnya di systemd aplikasi atau `ENV_FILE` rilis.
3. **Sukses atau gagal**, segera lakukan 42 untuk NOLOGIN dan menghapus sandi. Akhiri proses CLI, tunggu seluruh sesi migrator selesai, lalu 43 untuk melepas keanggotaan dan menghapus role. Verifikasi tidak ada role dan konfigurasi sementara. [Masa berlaku sandi PostgreSQL](https://www.postgresql.org/docs/17/sql-createrole.html) tidak mengakhiri sesi yang sudah aktif. Jika penutupan gagal, tahan rilis dan pertahankan isolasi.
4. Bila SQL gagal, cocokkan keadaan aktual dan `schema_migrations`. Berkas sebelumnya bisa sudah commit. Hindari pengulangan buta, pengeditan riwayat dan pemberian hak menyeluruh. Verifikasi kepemilikan, grant minimum dan pemeriksaan skema baru. Jalankan CLI runtime `-check-go-live -require-mfa-enrolled` dalam mode baca-saja. CLI saja belum membuktikan kompatibilitas dengan skema yang mempunyai migrasi tambahan.
5. Untuk rilis skrip VPS gunakan `ENV_FILE` efektif lengkap, `BOOTSTRAP_EMPTY_DB=0` dan konfigurasi runtime bagian 4. Jika overlay atau drop-in terdeteksi, preflight menolak identitas lain. Skrip memeriksa CLI aktif, membuat snapshot, memeriksa kandidat dan menjalankan pemeriksaan akhir. Dalam mode runtime, skrip melewati `-migrate`. Verifikasi pengguna efektif layanan setelah restart dan sebelum membuka trafik.

## 6. Batas penghentian dan pemulihan balik

| Keadaan | Tindakan |
|---|---|
| Kesiapan, hak, TLS, antrean, latensi atau worker memburuk | Tahan trafik dan promosi. Pertahankan jalur sehat, catat fase, sesi dan keadaan transaksi. Hindari pemutusan sesi paksa. |
| Runtime belum digunakan dan pemilik masih aktif | Lewati 90. Pulihkan konfigurasi sebelumnya bila perlu. Lakukan 91 hanya jika runtime LOGIN dan sudah bebas sesi. |
| Runtime sudah digunakan, pemilik masih LOGIN (setelah 02, sebelum 03) | Lewati 90. Hentikan promosi. Verifikasi login lama via TLS dan tutup sesi uji. Cocokkan hash konfigurasi awal, pulihkan berkas aplikasi semula dan lepas hanya drop-in yang dibuat dalam perubahan ini. Periksa unit, jalankan `systemctl daemon-reload` dan restart hanya `catavor.service` dalam jendela operasi. Pastikan PID stabil, kedua probe 200, worker normal, koneksi TLS pemilik aktif dan seluruh sesi runtime selesai secara alami. Baru jalankan 91. Bila verifikasi gagal, pertahankan login yang masih melayani dan hentikan pembersihan. |
| Pemilik sudah NOLOGIN | Jika ada migrator, selesaikan 42 dan 43. Jalankan 90, uji login lama melalui TLS, kembalikan konfigurasi tervalidasi dan lepas hanya drop-in perubahan ini. Periksa unit, jalankan `systemctl daemon-reload` dan restart hanya `catavor.service` dalam jendela operasi. Pastikan kedua probe 200, worker sehat, pemilik lama kembali melayani melalui TLS dan sesi runtime nol sebelum 91. Bila jalur lama gagal, pertahankan akses runtime. |
| Pembersihan | Amankan lalu lepaskan overlay yang baru setelah tidak dipakai. Fase 92 opsional, hanya jika tidak ada dependensi. Kembalikan HBA dan metadata awal jika hash cocok dan tidak menimpa perubahan pihak lain. Reload terkontrol. Verifikasi probe, MFA, media, kedua layanan dan worker. Ulangi 00 setelah 92 berhasil dan kedua role baru tidak ada. Bila 92 ditunda, dokumentasikan sisa role NOLOGIN dan pertahankan pemantauan. |
| Artefak tidak cocok | `ROLLBACK_COMPATIBLE=1` hanya setelah kompatibilitas versi lama dengan skema aktual terbukti. Rollback otomatis skrip sebatas artefak. Tahan trafik bila gagal dan validasi ulang. |
| Masalah data atau skema | Jangan memulihkan dump untuk kesalahan hak. Untuk kehilangan data, pertahankan sumber dan WAL, hentikan penulis, pulihkan ke target baru, rekonsiliasi transaksi dan media, lalu putuskan perpindahan setelah verifikasi terpisah. |

Catat waktu UTC, identitas operator, hash masukan, target, hasil setiap gerbang, durasi, penyimpangan, keputusan pembukaan trafik serta bukti penerimaan alarm. Jangan catat sandi, isi env atau data pribadi.
