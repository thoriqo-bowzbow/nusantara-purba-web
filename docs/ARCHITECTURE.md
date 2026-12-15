# Arsitektur Teknis — Nusantara Purba: Kronik Sundaland

Dokumen ini menjadi referensi teknis utama mengenai struktur kode, konfigurasi produksi, skema data, keputusan desain mekanik, serta daftar utang teknis (*tech debt*) dan rencana refactor ke depan.

---

## 1. Pemisahan Engine vs UI

Aplikasi menerapkan pemisahan tegas antara **logika simulasi murni** dan **lapisan antarmuka React**:

1. **Lapisan Engine (`src/game/engine/`)**
   - Terdiri dari 14 modul bertipe TypeScript ketat tanpa dependensi React/DOM (grafik impor asiklik/DAG), seluruhnya diekspor ulang melalui facade tunggal `src/game/engine/index.ts`.
   - Seluruh aksi permainan (`gatherFromTile`, `placeBuilding`, `upgradeBuilding`, `repairBuilding`, `exploreTile`, `executeHunt`, `executeBarterDeal`, `launchExpedition`, `researchTech`, `resolveTurn`, dll.) bersifat deterministik/terisolasi sehingga mudah diuji lewat Vitest tanpa browser.
   - Data statis permainan dipisahkan ke `src/game/data.ts` (era, bangunan, teknologi, bioma, fauna, cuaca, klan, panduan), `src/game/content.ts` (level bangunan, situs arkeologi, artefak, doktrin, rute ekspedisi, jalur kemenangan), dan `src/game/storyData.ts` (zaman besar, 15 bab Hikayat, dewan tetua, 8 zona peta).

2. **Lapisan Layanan & Utilitas (`src/game/` + `src/firebase.ts`)**
   - `src/firebase.ts`: inisialisasi SDK Firebase (`auth`, `db`, `googleProvider`) serta helper `handleFirestoreError` yang mempertahankan `code` dan metadata auth.
   - `src/game/cloudSave.ts` & `src/game/cloudSavePayload.ts`: enkapsulasi baca/tulis/hapus Cloud Save, pembersihan legacy v1, sanitasi deep anti-`undefined`, dan fingerprint perubahan state (`computeCloudSaveSignature`).
   - `src/game/pixelSprites.ts`, `src/game/sound.ts`, `src/game/prasastiExport.ts`: renderer kanvas 2D pixel-art, sintesis Web Audio + ambien Slendro, dan generator Kartu Prasasti PNG `1200×630`.

3. **Lapisan UI (`src/components/` + `src/App.tsx`)**
   - `src/main.tsx` membungkus aplikasi dengan `ErrorBoundary` → `FirebaseProvider` → `App`.
   - `src/components/FirebaseProvider.tsx` mengelola siklus autentikasi Google, hidrasi awal Cloud Save, serialisasi antrean tulis (`hydratePromiseRef` & `inFlightSaveRef`), dan penerjemahan error Firebase ke Bahasa Indonesia.
   - `src/App.tsx` berperan sebagai koordinator utama state `GameState`, pemanggil fungsi engine, debounced auto-save ke cloud, manajemen toast, serta pembuka/penutup panel & modal.
   - `src/components/` berisi 21 komponen UI (kanvas isometrik, HUD atas, dock bawah, inspektor petak, drawer bangun, tutorial interaktif, dan modal fitur).

---

## 2. Keputusan Teknis & Konfigurasi Aktif

### A. Dunia & Simulasi Peta 24×24
- **Ukuran Peta:** `GRID_SIZE = 24` (**576 petak**), pusat permukiman awal di `START_CENTER = { x: 11, y: 10 }`.
- **Zonasi Geografis:** 8 zona tematik (`PERUMAHAN`, `LADANG`, `SUNGAI`, `LAUT`, `PESISIR`, `RIMBA`, `BUKIT`, `RAWA`) yang mengatur distribusi bioma, kesuburan, fauna, sungai, pesisir, dan 4 situs arkeologi tersembunyi.
- **Sistem Waktu:** Mode **Per Hari** (`TURN_BASED`, `Hari ke-N` dengan fase Pagi/Siang/Sore/Malam). Mode percepatan real-time 1×/2× sudah dinonaktifkan dari alur utama dan save lama otomatis dinormalisasi ke `TURN_BASED`.
- **Animasi Warga & Kanvas:** `IsometricCanvas.tsx` merender peta isometrik, jalur perjalanan warga berbasis daratan, animasi pekerja/perbaikan di lokasi aksi, perahu cadik berlayar (skala hingga 10 perahu mengikuti armada aktif), dan minimap interaktif.

### B. Skema Cloud Save v2 & Migrasi dari v1
- **Versi Skema:** `CLOUD_SAVE_SCHEMA_VERSION = 2` (di `src/game/cloudSavePayload.ts`).
- **Jumlah Slot:** 3 slot tetap (`slot-1`, `slot-2`, `slot-3`) pada path `/users/{uid}/saves/{slotId}`.
- **Format Penyimpanan:** Disimpan sebagai **native Firestore Map & List** (tanpa `JSON.stringify` untuk payload `state`). Seluruh `undefined` dibersihkan lewat `stripUndefinedDeep`, dan angka non-finite dinormalisasi ke `0`.
- **Migrasi / Pembersihan Otomatis v1:**
  - Save lama v1 (format peta 16×16 / 256 petak atau `schemaVersion < 2`) ditolak oleh `parseCloudSaveDoc` dan dibersihkan otomatis saat login di `listCloudSavesWithCleanup`.
  - Jika dokumen v1 masih tertinggal saat menulis slot baru, `saveGameToCloud` mendeteksi `schemaVersion < 2`, menghapus dokumen lama (`deleteDoc`), lalu membuat ulang dokumen v2 bersih (`setDoc`).
- **Efisiensi Kuota & Anti-Race:**
  - `App.tsx` men-debounce auto-save (1.8 detik) dan `FirebaseProvider.tsx` membandingkan `computeCloudSaveSignature(state)` agar penulisan no-op dilewati.
  - `saveToCloudSlot` menunggu `hydratePromiseRef` dan `inFlightSaveRef` selesai agar tidak terjadi bentrokan `create` vs `update`.
  - Jika penyimpanan gagal, auto-save otomatis dijeda sementara (`autoSavePausedRef`) sampai pemain menekan tombol simpan manual atau menyegarkan data.

### C. Konfigurasi Firebase (`nusantara-purba-id`)
- **Proyek Firebase:** Proyek eksternal manual **`nusantara-purba-id`** (dikonfigurasi langsung di `src/firebase.ts`, **bukan** menggunakan `firebase-applet-config.json` terkelola AI Studio).
- **Transport Firestore:** `initializeFirestore(app, { experimentalAutoDetectLongPolling: true })` dengan fallback `getFirestore(app)` untuk stabilitas di jaringan ketat/proxy.
- **Auth Persistence:** Rantai fallback `[indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence, inMemoryPersistence]` + `browserPopupRedirectResolver` agar login Google tetap bekerja di browser biasa maupun iframe preview AI Studio.
- **Auth Domain Dinamis (`src/game/authDomain.ts`):**
  - Pada host produksi `riqo.my.id` / `www.riqo.my.id` → memakai custom domain itu sendiri (melalui proxy Worker).
  - Pada `localhost` dan domain preview AI Studio → memakai `nusantara-purba-id.firebaseapp.com`.
- **Aturan Keamanan (`firestore.rules` & `firebase-blueprint.json`):**
  - Default-deny global; wajib `email_verified == true` untuk seluruh tulis/hapus.
  - **Master Gate:** akses `/users/{userId}/saves/{slotId}` mensyaratkan dokumen induk `/users/{userId}` sudah ada dengan `uid == request.auth.uid`.
  - Validasi peta ketat: `st.gridSize == 24`, `st.tiles.size() == 576`, `st.tribes.size() <= 10`, `st.unlockedTechs.size() <= 60`, `st.chronicle.size() <= 60`.
  - **Catatan Penting Deploy:** Karena `nusantara-purba-id` adalah proyek manual, setiap perubahan pada `firestore.rules` **harus di-publish manual** di Firebase Console → Firestore Database → Rules (Cloudflare Workers tidak mengunggah aturan Firestore).

### D. Deployment Cloudflare Workers (`riqo.my.id`)
- `wrangler.jsonc` menyajikan hasil build statis `./dist` dengan `not_found_handling: "single-page-application"`.
- `run_worker_first` mencegat `/__/auth/*` dan `/__/firebase/*` menuju `worker/index.js`.
- `worker/index.js` mem-proxy permintaan autentikasi tersebut ke `https://nusantara-purba-id.firebaseapp.com`, menulis ulang header `Location` ke origin `riqo.my.id`, dan menghapus atribut `Domain=` pada `Set-Cookie` agar cookie sesi terikat rapi di domain kustom.

### E. Mekanik & Standar UX Utama Terbaru
- **Pelayaran Berbasis Dermaga (`src/game/engine/expeditions.ts` & `VoyageModal.tsx`):**
  - `FLEETS_PER_DOCK = 2`. Setiap bangunan dermaga pesisir (`dermaga_barter` atau `galangan_cadik`) menambah **+2 kapasitas armada bersamaan** (`getMaxConcurrentExpeditions = getDockCount * 2`).
  - Pemain dapat mengirim lebih dari satu armada ke rute yang sama selama kapasitas armada, awak, dan perbekalan mencukupi.
  - Hidrasi save (`src/game/engine/save.ts`) menyimpan hingga 20 ekspedisi aktif (`slice(0, 20)`).
- **Urutan & Penanda Bangunan (`src/components/BuildDrawer.tsx`):**
  - Daftar bangunan diurutkan deterministik: bangunan berlabel `NEW` → bangunan terbuka → bangunan terkunci, masing-masing diurutkan menurut tingkat Era (`Era I`–`Era V`), kedalaman prasyarat teknologi, biaya teknologi, lalu nama.
  - Penanda `NEW` dilacak di `GameState.newlyUnlockedBuildings` saat teknologi baru membuka bangunan.
- **Kebersihan HUD & Kanvas (`IsometricCanvas.tsx` & `TopHud.tsx`):**
  - Label nama suku di tengah peta dan pil status kanan bawah sudah dihapus.
  - Pilihan tampilan peta (`Normal`, `Zona`, `Banjir`, `Hangat`, `Kesuburan`) dilipat ke dalam satu tombol ikon `Layers` di bilah kontrol kamera.
  - Area identitas, Era, dan cuaca pada `TopHud.tsx` diperlebar agar tidak terpotong di ruang tengah.
  - Tutorial 8 langkah menggunakan bar ramping di atas-tengah + modal panduan terpusat agar tidak menumpuk dengan inspektor petak.

---

## 3. Tech Debt & Rencana Refactor (Masa Depan)

> Catatan: Refactor di bawah **belum** dieksekusi demi menjaga stabilitas import. Jadwalkan bertahap saat diperlukan.

1. **Pemecahan `src/components/IsometricCanvas.tsx` (~2.348 baris):**
   - Pisahkan renderer kanvas (draw tiles, overlays, warga, perahu, minimap) ke modul murni di `src/game/canvas/` dan ekstrak kontrol kamera/overlay ke subkomponen kecil.
2. **Pemecahan `src/App.tsx` (~1.139 baris):**
   - Ekstrak handler aksi gameplay (tile actions, building placement, turn progression, modal orchestration) ke custom hooks seperti `useGameActions` dan `useTutorialGuidance` agar `App.tsx` hanya fokus menyusun layout.
3. **Pengelompokan `src/components/` (21 file datar):**
   - Di masa depan dapat dikelompokkan menjadi `components/auth/`, `components/hud/`, `components/canvas/`, dan `components/modals/` sambil memperbarui seluruh import secara terkoordinasi.
4. **Pemecahan File Data Besar (`src/game/data.ts` ~1.520 baris, `events.ts` ~1.351 baris, `pixelSprites.ts` ~1.304 baris, `storyData.ts` ~1.208 baris):**
   - Pecah berdasarkan domain (misalnya `data/buildings.ts`, `data/technologies.ts`, `data/biomes.ts`) dengan barrel file tetap di `src/game/data.ts` agar impor eksternal tidak berubah.
5. **Audit Aksesibilitas & Uji Integrasi UI:**
   - Tambahkan tes komponen ringan untuk alur kritikal (`BuildDrawer` sorting/NEW badge, `VoyageModal` multi-armada, dan pemulihan error `FirebaseProvider`).
