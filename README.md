# Nusantara Purba: Kronik Sundaland

Simulator peradaban prasejarah Nusantara bergaya 2D pixel-art isometrik. Pimpin komunitas manusia purba melewati lima era arkeologis—dari **Zaman Es Pleistosen (Sundaland)** dan krisis **Banjir Besar Sundaland** bertahap hingga kejayaan **Kedatuan Nusantara Pertama**.

Game ini berjalan **100% di browser** tanpa memerlukan server backend, database, maupun API key.

---

## Prasyarat Lokal

- **Node.js** versi `20.19+` atau `22 LTS` (disarankan untuk Vite 8 & Vitest 4)
- **npm** (otomatis terpasang bersama Node.js) atau **Bun**

---

## Cara Menjalankan di Lokal

### 1. Instalasi Dependensi

```bash
npm install
```

### 2. Mode Pengembangan (Local Dev)

Menjalankan server pengembangan lokal pada port `3000` (dapat juga dibuka dari HP dalam satu jaringan Wi-Fi yang sama):

```bash
npm run dev
```

Lalu buka di browser: `http://localhost:3000`

### 3. Build Statis Siap Pakai (Produksi)

Menghasilkan paket statis ringan di dalam folder `dist/`:

```bash
npm run build
```

Untuk mencoba hasil build produksi secara lokal:

```bash
npm run preview
```

Folder `dist/` sudah menggunakan path relatif (`base: './'`) sehingga dapat langsung di-host di layanan statis apa pun (GitHub Pages, Netlify, Vercel, Cloudflare Pages, atau web server lokal seperti `npx serve dist`).

### 4. Pemeriksaan Tipe, Unit Test & Pembersihan Build

```bash
# Cek TypeScript strict tanpa menghasilkan file
npm run lint

# Jalankan seluruh unit test Vitest (ekonomi, perburuan, barter, banjir, event, save & fitur v2)
npm test

# Jalankan Vitest dalam mode watch saat pengembangan
npm run test:watch

# Hapus folder dist (kompatibel Windows, macOS, dan Linux)
npm run clean
```

---

## Fitur Utama

- **5 Era Arkeologis Nusantara**: Pleistosen (Sundaland) → Mesolitikum (Kjokkenmoddinger & Banjir Sundaland) → Neolitikum (Padi Gogo) → Megalitikum & Perundagian → Kedatuan Nusantara.
- **Krisis Banjir Besar Sundaland Bertahap**: memasuki Mesolitikum memicu hitung mundur **5 musim** dalam 3 gelombang (tepian luar, dataran rendah dalam, lalu puncak banjir) lengkap dengan spanduk peringatan jumlah bangunan terancam.
- **Overlay Taktis Peta & Sorotan Bangun**: beralih cepat antara tampilan **Normal**, **Banjir**, **Hangat**, dan **Kesuburan**. Saat membangun, petak valid disorot hijau zamrud dan petak dengan bonus kedekatan disorot emas.
- **Atmosfer & Game Feel**: pembatas kamera (*camera clamp*) pada drag mouse/sentuh/WASD/pinch-zoom, warga berjalan via BFS daratan anti-air plus pengiriman pekerja dengan kilau percikan saat aksi petak, evoluasi visual & nama bangunan `Lv. 2–3`, perahu cadik berlayar di laut setelah **Dermaga Barter** berdiri, serta audio Web Audio adaptif (cuaca, petir, dan motif pentatonik Slendro per era dengan tombol musik terpisah).
- **4 Situs Arkeologi Unik di Kabut**: *Ceruk Lukisan Maros*, *Bukit Kerang Kjokkenmoddinger*, *Fosil Stegodon Purba*, dan *Mata Air Belerang* dengan hadiah instan, relik, dan bonus pasif permanen.
- **Cabang Hukum Adat (10 Doktrin)**: dua pilihan adat saling eksklusif di setiap era untuk membentuk gaya bermain berburu, hunian, agraria, arsitektur, atau maritim.
- **Ekspedisi Perahu Cadik & Museum Arkeologi**: kirim awak melintasi 4 rute Nusantara pascabanjir untuk memburu 6 artefak legendaris (*Nekara Pejeng*, *Kapak Rote*, *Arca Pasemah*, *Belati Ngandong*, *Manik Buni*, *Lukisan Leang*).
- **25 Event Historis Per Era & 5 Kisah Berantai**: 5 event khas per era dengan konsekuensi lanjutan 2 tahap dan jaminan minimal satu opsi bebas biaya stok agar bebas *soft-lock*.
- **3 Jalur Kemenangan & Kartu Prasasti PNG**: raih kemenangan lewat jalur **Monumen Budaya**, **Jejaring Maritim**, atau **Lumbung Nusantara** (dipantau di tab **Kejayaan**), lalu unduh **Kartu Prasasti `1200×630` PNG** berisi ringkasan kronik dan minimap desa isometrik.
- **4 Klan, Dual Mode Waktu & Cadangan Save JSON**: mendukung Klan Sangiran/Maros/Bengawan/Sampung, mode **Per Musim** & **Real-Time** (`Jeda / 1× / 2×`), penyimpanan otomatis `localStorage`, ekspor/impor `.json`, dan kompatibilitas hidrasi save lama.

---

## Struktur Modul (`src/game/`)

- `types.ts` — kontrak TypeScript lengkap untuk peta, simulasi, situs, artefak, hukum adat, ekspedisi, event, dan save.
- `data.ts` — data era, sumber daya, bioma, bangunan, teknologi, fauna, cuaca, klan, dan langkah panduan.
- `content.ts` — katalog evolusi nama bangunan `Lv. 1–3`, 4 situs arkeologi, 6 artefak museum, 10 hukum adat, 4 rute ekspedisi cadik, dan metadata 3 jalur kemenangan.
- `pixelSprites.ts` — renderer sprite pixel-art isometrik, peningkatan visual level bangunan, landmark situs arkeologi, warga, dan perahu cadik.
- `sound.ts` — generator efek suara & lanskap audio ambien Web Audio adaptif (hujan/angin/petir + tangga nada Slendro per era).
- `prasastiExport.ts` — pembuat kartu ringkasan kemenangan/akhir permainan `1200×630` PNG dengan minimap isometrik.
- `engine/` (diekspor ulang via `engine/index.ts`, grafik impor asiklik/DAG):
  - `core.ts` — konstanta global, rumus skala, awak berlayar, kuota barter, serta helper petak & suku.
  - `worldGen.ts` — generator peta Sundaland, penempatan 4 situs arkeologi tersembunyi, inisialisasi permainan, dan gelombang banjir bertahap.
  - `doctrines.ts` — validasi dan penetapan cabang Hukum Adat per era.
  - `victory.ts` — kalkulasi progres dan evaluasi 3 jalur kemenangan (`MONUMEN`, `MARITIM`, `LUMBUNG`).
  - `village.ts` — aksi petak & permukiman (bangun, kumpulkan, bongkar, jelajah kabut, klaim situs arkeologi, upgrade, perbaikan, pengobatan, kapasitas gudang).
  - `expeditions.ts` — validasi risiko, pemberangkatan, dan resolusi kepulangan ekspedisi Perahu Cadik.
  - `hunting.ts` — kalkulasi peluang berburu (termasuk kewaspadaan, artefak, & doktrin) dan eksekusi ekspedisi.
  - `barter.ts` — valuasi suku, margin anti-arbitrase (`≥ 1.05`), transaksi barter berkuota dinamis, kafilah darurat, dan bingkisan diplomasi.
  - `tech.ts` — prasyarat riset teknologi, transisi era, dan pemicu peringatan hitung mundur Banjir Besar Sundaland.
  - `events.ts` — 25 event historis per era, 5 event berantai 2 tahap, validasi biaya opsi (plus *fallback* save lama), dan resolusi efek.
  - `economy.ts` — simulasi giliran tunggal (`computeVillageSimulation`), proyeksi HUD, cuaca, predator, hitung mundur gelombang banjir, kepulangan ekspedisi, dan `resolveTurn`.
  - `save.ts` — validasi & hidrasi save v1/v2, `localStorage`, serta ekspor/impor JSON.

Unit test berada di `src/game/__tests__/` (`economy`, `hunting`, `barter`, `flood-and-tech`, `events-and-save`, dan `upgrades-v2`).

---

## Catatan Lingkungan

Tidak ada file `.env` yang wajib dibuat. Lihat `.env.example` jika ingin mengatur opsi `DISABLE_HMR` untuk keperluan pengembangan.
