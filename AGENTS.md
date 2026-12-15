# AGENTS.md — Panduan Kerja & Peta Proyek

## 1. Ringkasan Proyek
**Nusantara Purba: Kronik Sundaland** adalah simulator peradaban prasejarah 2D pixel-art isometrik (Bahasa Indonesia penuh).
- **Stack:** React 19, TypeScript (strict), Vite 8, Tailwind CSS v4, Lucide React, Web Audio API, HTML5 Canvas 2D.
- **Test & Lint:** Vitest 4 (`npm test`), TypeScript check (`npm run lint`), Security Rules ESLint (`npx eslint firestore.rules`).
- **Backend / Cloud:** Firebase Authentication (Google Sign-In) + Cloud Firestore pada proyek manual **`nusantara-purba-id`**.
- **Target Deploy:** Cloudflare Workers Static Assets (`wrangler.jsonc` + `worker/index.js`) pada domain produksi **`riqo.my.id`**.

## 2. Peta Lokasi File Aktual
Gunakan peta ini langsung—jangan menebak path file.

### Root & Infrastruktur
- `index.html` — Entry HTML, judul/meta, Google Fonts, favicon inline SVG.
- `package.json` — Script `dev`, `build`, `preview`, `clean`, `lint`, `test`, `test:watch`.
- `vite.config.ts` — Konfigurasi Vite (`base: './'`, Tailwind v4, copy `src/assets`).
- `wrangler.jsonc` — Konfigurasi deploy Cloudflare Workers (`./dist` + `run_worker_first` untuk `/__/auth/*` & `/__/firebase/*`).
- `worker/index.js` — Cloudflare Worker reverse proxy Firebase Auth custom domain (`riqo.my.id`).
- `firestore.rules` — Aturan keamanan Firestore v2 (wajib di-publish manual ke Firebase Console bila berubah).
- `firebase-blueprint.json` — Skema entitas (`UserProfile`, `CloudSave`) & batas validasi Firestore.
- `security_spec.md` — Spesifikasi keamanan & daftar uji *Dirty Dozen*.
- `firestore.rules.test.ts` — Unit test sinkronisasi `firestore.rules` dengan `firebase-blueprint.json`.
- `docs/ARCHITECTURE.md` — Referensi arsitektur lengkap, keputusan teknis, dan rencana refactor.
- `CHANGELOG.md` — Riwayat perubahan resmi proyek dan catatan langkah deploy manual.

### Aplikasi Inti (`src/`)
- `src/main.tsx` — Entry point (`ErrorBoundary` → `FirebaseProvider` → `App`).
- `src/App.tsx` — Koordinator state permainan, auto-save cloud, toast, dan panel/modal aktif.
- `src/firebase.ts` — Inisialisasi Firebase (`nusantara-purba-id`), auth persistence bertingkat, `initializeFirestore` (`experimentalAutoDetectLongPolling`), dan `handleFirestoreError`.
- `src/index.css` — Styling global & `@import "tailwindcss";`.

### Layanan Cloud, Data, & Rendering (`src/game/`)
- `src/game/types.ts` — Seluruh kontrak tipe TypeScript (`GameState`, `WorldTile`, dll.).
- `src/game/data.ts` — Katalog 5 Era, 24 Bangunan, 28 Teknologi, Bioma, Fauna, Cuaca, Klan, 8 Langkah Panduan.
- `src/game/content.ts` — Evolusi bangunan Lv. 1–3, 4 Situs Arkeologi, 6 Artefak, 10 Doktrin Adat, 4 Rute Ekspedisi, 3 Jalur Kemenangan.
- `src/game/storyData.ts` — Data 3 Zaman Besar, 15 Bab Hikayat, Dewan Tetua, Prolog/Epilog, metadata 8 Zona Peta.
- `src/game/cloudSave.ts` — Operasi Firebase Auth & Firestore (`ensureUserProfile`, `listCloudSavesWithCleanup`, `saveGameToCloud`, `deleteCloudSave`).
- `src/game/cloudSavePayload.ts` — Builder payload strict, sanitasi anti-`undefined`, `computeCloudSaveSignature`, `parseCloudSaveDoc` (skema v2).
- `src/game/authDomain.ts` — Resolver `authDomain` dinamis (`riqo.my.id` di produksi, `firebaseapp.com` di localhost/preview).
- `src/game/pixelSprites.ts` — Renderer sprite pixel-art isometrik bangunan, warga, hewan, perahu, dan landmark.
- `src/game/sound.ts` — Efek suara Web Audio & musik ambien pentatonik Slendro per era.
- `src/game/prasastiExport.ts` — Generator Kartu Prasasti `1200×630` PNG saat kemenangan/akhir permainan.

### Engine Simulasi Modular (`src/game/engine/`)
Semua fungsi publik diekspor ulang lewat `src/game/engine/index.ts`:
- `core.ts` — Konstanta global (`GRID_SIZE = 24`, `START_CENTER = { x: 11, y: 10 }`), helper petak/tenaga/kuota.
- `worldGen.ts` — Generator peta Sundaland 24×24 (576 petak), penempatan zona & situs, gelombang Banjir Sundaland.
- `economy.ts` — Simulasi harian (`computeVillageSimulation`, `calculateTurnProjection`, `resolveTurn`), cuaca & predator.
- `village.ts` — Aksi petak & bangunan (kumpul, bangun, upgrade, perbaiki, bongkar, jelajah kabut, klaim situs, obat herbal).
- `tech.ts` — Riset teknologi, transisi era, pelacakan penanda bangunan `NEW`.
- `expeditions.ts` — Ekspedisi Perahu Cadik (`FLEETS_PER_DOCK = 2`, `getDockCount`, `getMaxConcurrentExpeditions`).
- `hunting.ts` — Kalkulasi peluang & eksekusi perburuan fauna.
- `barter.ts` — Valuasi suku, spread anti-arbitrase, barter, kafilah darurat, bingkisan diplomasi.
- `doctrines.ts` — Validasi & penerapan 10 Doktrin Hukum Adat per era.
- `events.ts` — 25 event historis per era + 5 event berantai 2 tahap.
- `story.ts` — Prolog/epilog era, ujian peralihan era, pemicu & resolusi bab Hikayat.
- `victory.ts` — Evaluasi & progres 3 jalur kemenangan (`MONUMEN`, `MARITIM`, `LUMBUNG`).
- `save.ts` — `validateAndHydrateGameState` (validasi ketat peta 24×24 & sanitasi state).

### Komponen UI (`src/components/`)
- **Auth & Wrapper:** `FirebaseProvider.tsx`, `ErrorBoundary.tsx`, `LoginScreen.tsx`, `TitleScreen.tsx`, `ClanEmblem.tsx`.
- **Peta & HUD:** `IsometricCanvas.tsx`, `TopHud.tsx`, `ActionDock.tsx`, `TileInspector.tsx`, `BuildDrawer.tsx`, `TutorialOverlay.tsx`.
- **Modal Gameplay:** `HuntModal.tsx`, `TechTreeModal.tsx`, `BarterModal.tsx`, `VoyageModal.tsx`, `SurvivalPanel.tsx`, `HikayatModal.tsx`, `StoryChapterModal.tsx`, `EraCutsceneModal.tsx`, `EventModal.tsx`, `EndScreen.tsx`.

### Unit Test (`src/game/__tests__/` & root)
- `src/game/__tests__/`: `economy.test.ts`, `hunting.test.ts`, `barter.test.ts`, `flood-and-tech.test.ts`, `events-and-save.test.ts`, `upgrades-v2.test.ts`, `storyAndWorld24.test.ts`, `cloud-save.test.ts`.
- Root: `firestore.rules.test.ts`.

## 3. SOP Wajib Setiap Tugas
1. **Baca Dokumentasi Dulu:** Selalu baca `AGENTS.md` dan `docs/ARCHITECTURE.md` sebelum mencari atau memodifikasi file lain.
2. **Tanpa Perintah `git`:** Jangan pernah menjalankan perintah `git` (workspace ini bukan repositori git).
3. **Jaga Kebersihan `public/`:** Jangan membiarkan screenshot lampiran chat menumpuk di `public/assets/aistudio/` jika tidak dipakai sebagai aset game di kode.
4. **Wajib Update Dokumentasi:** Setiap perubahan fitur, skema data, konfigurasi, atau aturan keamanan WAJIB memperbarui `CHANGELOG.md` (dan `docs/ARCHITECTURE.md` bila arsitektur/konfigurasi berubah).
5. **Catat Langkah Manual:** Selalu jelaskan secara eksplisit bila ada langkah manual di luar kode (misalnya publish ulang `firestore.rules` di Firebase Console atau konfigurasi Authorized Domains).
6. **Verifikasi Sebelum Selesai:** Selalu jalankan `npm test`, `npm run lint`, dan verifikasi build (`npm run build` / `compile_applet`) sebelum menutup tugas. Jika mengubah `firestore.rules`, jalankan juga `npx eslint firestore.rules`.
