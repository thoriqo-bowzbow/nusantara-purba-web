# Changelog — Nusantara Purba: Kronik Sundaland

Seluruh perubahan penting pada fitur, skema data, konfigurasi, aturan keamanan, dan kebersihan proyek dicatat di sini.

Format entri:
- **Tanggal / Sesi**
- **Kategori:** `Added`, `Changed`, `Fixed`, `Cleaned`
- **File Terdampak**
- **Catatan Deploy Manual** (jika ada tindakan di luar kode)

---

## [Baseline] — 2026-12-15 (Audit Kebersihan & Fondasi Dokumentasi)

### Added
- **Sistem Dokumentasi Proyek:** Membangun 3 dokumen acuan resmi (`AGENTS.md`, `docs/ARCHITECTURE.md`, `CHANGELOG.md`) dengan peta lokasi file aktual, keputusan arsitektur v2, rencana refactor, serta SOP kerja standar.
- **Penanda Bangunan Baru (`NEW`):** Melacak bangunan yang baru terbuka dari riset teknologi melalui `newlyUnlockedBuildings` pada `GameState`, `ActionDock`, dan `BuildDrawer`.
- **Skalabilitas Armada Pelayaran Berbasis Dermaga:** Setiap bangunan dermaga pesisir (`dermaga_barter` & `galangan_cadik`) memberikan `+2` kapasitas armada bersamaan (`FLEETS_PER_DOCK = 2`), dengan dukungan multi-armada pada rute yang sama.
- **Peta 24×24 (576 Petak) & Sistem Harian:** Dunia diperluas dari 16×16 menjadi 24×24 dengan 8 zona geografis, 24 bangunan, 28 teknologi, 15 bab Hikayat, animasi warga/perbaikan lebih realistis, serta pergantian waktu berbasis **Per Hari** (`TURN_BASED`).

### Changed
- **Penyederhanaan HUD & Kanvas:**
  - Menghapus label nama suku di tengah peta dan pil status kanan bawah di `IsometricCanvas.tsx`.
  - Meringkas bilah overlay peta (`Normal`, `Zona`, `Banjir`, `Hangat`, `Kesuburan`) menjadi satu tombol ikon `Layers` yang terbuka saat diklik.
  - Memperlebar area identitas, Era, dan cuaca pada `TopHud.tsx` agar tidak terpotong.
  - Mengurutkan daftar bangunan di `BuildDrawer.tsx` secara deterministik berdasarkan label `NEW`, status terbuka/terkunci, tingkat Era (`Era I`–`Era V`), dan prasyarat teknologi.
- **Tutorial Interaktif 8 Langkah:** Menyusun ulang tampilan tutorial menjadi bilah ramping di atas-tengah dan modal panduan terpusat agar tidak bertumpuk dengan panel inspektor petak.
- **Sinkronisasi Blueprint & Spesifikasi Keamanan:** Memperbarui deskripsi peta pada `firebase-blueprint.json` dan `security_spec.md` dari 256 petak (16×16) menjadi 576 petak (24×24).

### Fixed
- **Cloud Save v2 & Stabilitas Firestore:**
  - Mengaktifkan `experimentalAutoDetectLongPolling: true` di `src/firebase.ts` dan menyertakan `code` error Firestore pada `handleFirestoreError`.
  - Memperbaiki `FirebaseProvider.tsx` agar menunggu hidrasi cloud awal (`hydratePromiseRef`) sebelum menulis dan menampilkan pesan error Firestore asli (`permission-denied`, `invalid-argument`, `unauthenticated`, `unavailable`) alih-alih menyamarkannya sebagai error koneksi.
  - Menambahkan pemulihan otomatis di `src/game/cloudSave.ts` untuk menghapus & menulis ulang slot legacy v1 (`schemaVersion < 2`) yang bentrok saat update.
  - Menaikkan batas hidrasi ekspedisi aktif di `src/game/engine/save.ts` dari 4 menjadi 20 agar tidak terpotong saat memiliki banyak dermaga.
- **Dukungan Login di Preview AI Studio & Produksi:** Menambahkan rantai auth persistence bertingkat, `browserPopupRedirectResolver`, serta custom auth domain proxy (`worker/index.js` + `src/game/authDomain.ts`) untuk `riqo.my.id`.

### Cleaned
- Menghapus file screenshot lampiran chat tak terpakai di `public/assets/aistudio/image_e9239909.png` (251 KB, tidak direferensikan di kode mana pun).
- Memverifikasi seluruh modul `src/` bebas dari file yatim (*orphan files*) dan tidak mengubah struktur/nama file inti di `src/`.

### File Terdampak
- Dokumentasi baru: `AGENTS.md`, `docs/ARCHITECTURE.md`, `CHANGELOG.md`
- Aset dihapus: `public/assets/aistudio/image_e9239909.png`
- Modul inti terdampak pada baseline v2: `src/firebase.ts`, `src/components/FirebaseProvider.tsx`, `src/game/cloudSave.ts`, `src/game/cloudSavePayload.ts`, `src/game/engine/save.ts`, `src/game/engine/expeditions.ts`, `src/components/IsometricCanvas.tsx`, `src/components/TopHud.tsx`, `src/components/BuildDrawer.tsx`, `src/components/VoyageModal.tsx`, `src/App.tsx`, `firestore.rules`, `firebase-blueprint.json`, `security_spec.md`.

### Catatan Deploy Manual
- **Firebase Console (`nusantara-purba-id`):** Setiap perubahan pada `firestore.rules` (termasuk aturan peta 24×24 / 576 petak) wajib di-publish manual di **Firestore Database → Rules** (sudah di-publish oleh pemilik proyek pada sesi ini).
- **Cloudflare Workers (`riqo.my.id`):** Deploy aplikasi web dengan `npm run build` lalu `npx wrangler deploy`.
