// 25 era-filtered historical events (5 per era), 5 two-stage chained consequences,
// volcanic weather event, affordability checks, and backward-compatible outcomes.

import { RESOURCE_META } from '../data';
import type {
  ActiveEvent,
  EraId,
  EventCostKey,
  GameState,
  HistoricalEventOption,
  PendingEventChain,
  ResourceKey,
} from '../types';
import {
  formatYear,
  getEffectiveLaborMax,
  getWeaponPower,
  nextId,
} from './core';

export const ERA_EVENTS: Record<EraId, ActiveEvent[]> = {
  PLEISTOSEN: [
    {
      id: 'pl_pengembara_es',
      title: 'Kedatangan Rombongan Pengembara',
      archaeologyTag: 'Migrasi Antarkelompok Sundaland',
      description:
        'Sekelompok keluarga pengembara kedinginan tiba di tepi desa memohon perlindungan dan membawa kisah lembah batu hitam di kejauhan.',
      severity: 'INFO',
      options: [
        {
          id: 'terima_warga',
          label: 'Sambut mereka menjadi warga desa',
          description: 'Berbagi pangan untuk menambah tenaga kerja — mereka bisa membalas budi kelak.',
          costText: '-8 Pangan',
          costs: { panganAny: 8 },
          effectHint: '+2 Populasi · +4 Ilmu (memicu lanjutan kisah)',
        },
        {
          id: 'tukar_bekal',
          label: 'Beri bekal jalan dan tukar informasi',
          description: 'Tidak menambah beban hunian, tetapi memperoleh pengetahuan dan kulit.',
          costText: '-4 Pangan',
          costs: { panganAny: 4 },
          effectHint: '+6 Ilmu · +3 Kulit & Tenun',
        },
        {
          id: 'tolak_halus',
          label: 'Arahkan mereka melanjutkan perjalanan',
          description: 'Cadangan desa sedang tipis; lepas rombongan tanpa berbagi bekal.',
          effectHint: '-3 Kohesi Sosial (tanpa biaya stok)',
        },
      ],
    },
    {
      id: 'pl_lukisan_gua',
      title: 'Penemuan Gua Lukisan Cadas',
      archaeologyTag: 'Seni Cadas Maros-Pangkep & Sangkulirang',
      description:
        'Para pemburu menemukan ceruk kapur berisi cap tangan merah oker dan lukisan babi rusa purba yang memukau warga desa.',
      severity: 'INFO',
      options: [
        {
          id: 'pelajari_gua',
          label: 'Adakan upacara & pelajari jejak leluhur',
          description: 'Menguatkan jati diri suku dan memicu gagasan teknologi baru.',
          effectHint: '+12 Ilmu · +10 Kohesi Sosial',
        },
        {
          id: 'gali_sekitar_gua',
          label: 'Manfaatkan batu obsidian dan oker sekitar gua',
          description: 'Mengumpulkan bahan baku penting untuk alat serpih dan barter.',
          effectHint: '+10 Batu · +5 Herbal & Damar',
        },
      ],
    },
    {
      id: 'pl_harimau_mengintai',
      title: 'Auman Harimau Purba di Tepi Desa',
      archaeologyTag: 'Konflik Manusia & Predator Ngandong',
      description:
        'Seekor Harimau Purba besar mengintai tepi permukiman pada malam berkabut, membuat warga gentar meninggalkan api unggun.',
      severity: 'WARNING',
      options: [
        {
          id: 'nyalakan_obor',
          label: 'Nyalakan lingkar obor semalam suntuk',
          description: 'Mengusir predator tanpa risiko korban luka.',
          costText: '-8 Kayu',
          costs: { kayu: 8 },
          effectHint: '+6 Kohesi · Desa Aman',
        },
        {
          id: 'buruh_harimau',
          label: 'Hadapi dengan regu penjaga bersenjata',
          description: 'Berisiko melukai warga jika senjata belum maju, namun kulit dan taring sangat berharga.',
          effectHint: '+6 Kulit · +2 Gading · +5 Ilmu (risiko 1 luka)',
        },
      ],
    },
    {
      id: 'pl_migrasi_stegodon',
      title: 'Jejak Kawanan Stegodon di Kabut Glasial',
      archaeologyTag: 'Fauna Megafauna Paparan Sunda',
      description:
        'Barisan panjang Stegodon melintasi lembah selatan saat fajar, meninggalkan bangkai tua dan jejak jalur air tak beku.',
      severity: 'INFO',
      options: [
        {
          id: 'pl_ambil_tulang',
          label: 'Bawa obor untuk mengambil gading & batu asah',
          description: 'Menyusuri ceruk dingin dengan aman sambil mengumpulkan bahan perkakas.',
          costText: '-3 Kayu',
          costs: { kayu: 3 },
          effectHint: '+3 Gading · +6 Batu · +5 Ilmu',
        },
        {
          id: 'pl_ikuti_jejak',
          label: 'Ambil daging tersisa & petakan jalur migrasi',
          description: 'Cepat, aman, dan tanpa menghabiskan bahan bakar desa.',
          effectHint: '+8 Pangan Segar · +4 Ilmu',
        },
      ],
    },
    {
      id: 'pl_bara_terhembus',
      title: 'Bara Utama Tertiup Angin Glasial',
      archaeologyTag: 'Teknologi Api Purba Pleistosen',
      description:
        'Hembusan angin dingin mendadak hampir memadamkan tungku utama desa sebelum warga selesai mengeringkan kulit buruan.',
      severity: 'WARNING',
      options: [
        {
          id: 'pl_bakar_damar',
          label: 'Tambahkan kayu kering & getah damar',
          description: 'Mengobarkan api tinggi sehingga seluruh pemukiman kembali hangat.',
          costText: '-5 Kayu',
          costs: { kayu: 5 },
          effectHint: '+12 Kehangatan · +8 Kohesi',
        },
        {
          id: 'pl_gosok_kayu',
          label: 'Nyalakan ulang bersama lewat gesekan bambu',
          description: 'Melelahkan, namun warga makin mahir menyalakan api darurat.',
          effectHint: '+6 Ilmu · -4 Kohesi',
        },
      ],
    },
  ],

  MESOLITIKUM: [
    {
      id: 'me_paus_terdampar',
      title: 'Paus Purba Terdampar di Gosong Pasir',
      archaeologyTag: 'Ekonomi Pesisir Holosen Awal',
      description:
        'Surut besar meninggalkan seekor paus tua di tepi rawa pantai. Bau garam dan kesempatan emas mengundang seluruh kampung turun.',
      severity: 'INFO',
      options: [
        {
          id: 'me_asapi_paus',
          label: 'Asinkan dan salai dagingnya untuk musim paceklik',
          description: 'Menggunakan garam laut untuk menghasilkan cadangan pangan tahan lama.',
          costText: '-4 Garam',
          costs: { garam: 4 },
          effectHint: '+16 Pangan Awet · +6 Kulit · +5 Ilmu',
        },
        {
          id: 'me_pesta_pesisir',
          label: 'Bagikan daging segar dalam kenduri pesisir',
          description: 'Mengangkat semangat warga tanpa menghabiskan cadangan garam.',
          effectHint: '+12 Pangan Segar · +10 Kohesi',
        },
      ],
    },
    {
      id: 'me_perajin_hoabinh',
      title: 'Perajin Batu Hoabinhian Singgah',
      archaeologyTag: 'Tradisi Sumatralith · Bukit Kerang',
      description:
        'Seorang pembuat kapak genggam terampil dari muara utara menawarkan diri mengajarkan teknik pangkas satu sisi kepada pemuda desa.',
      severity: 'INFO',
      options: [
        {
          id: 'me_undang_mengajar',
          label: 'Tanggung jamuan selama ia melatih warga',
          description: 'Investasi pangan yang dapat membuka warisan bengkel batu bermusim kemudian.',
          costText: '-6 Pangan',
          costs: { panganAny: 6 },
          effectHint: '+12 Ilmu · +8 Batu (memicu lanjutan kisah)',
        },
        {
          id: 'me_barter_sederhana',
          label: 'Amati singkat tekniknya di tepi sungai',
          description: 'Tetap memperoleh tambahan batu pilihan dan wawasan baru.',
          effectHint: '+6 Batu · +4 Ilmu',
        },
      ],
    },
    {
      id: 'me_pasang_purnama',
      title: 'Pasang Purnama Menggenangi Tambak',
      archaeologyTag: 'Dinamika Garis Pantai Pasca-Glasial',
      description:
        'Bulan penuh menarik gelombang lebih tinggi dari biasanya, meninggalkan kolam air payau kaya kerang dan kristal garam.',
      severity: 'WARNING',
      options: [
        {
          id: 'me_bangun_beronjong',
          label: 'Susun penahan batu untuk menjebak garam laut',
          description: 'Memanfaatkan pasang tinggi menjadi panen garam melimpah.',
          costText: '-6 Batu',
          costs: { batu: 6 },
          effectHint: '+10 Garam · +6 Kohesi',
        },
        {
          id: 'me_selamatkan_jala',
          label: 'Cepat angkat jala ikan dan kerang pantai',
          description: 'Aman tanpa biaya material tambahan.',
          effectHint: '+6 Pangan Segar · +4 Garam',
        },
      ],
    },
    {
      id: 'me_gua_sampung',
      title: 'Ceruk Sampung Kaya Damar & Tulang',
      archaeologyTag: 'Sampung Bone Culture · Jawa Timur',
      description:
        'Pramuka menemukan ceruk kering berisi tumpukan tulang rusa purba dan pepohonan damar bergetah wangi di bibir tebing.',
      severity: 'INFO',
      options: [
        {
          id: 'me_teliti_tulang',
          label: 'Olah tulang dengan bara menjadi sudip & jarum',
          description: 'Memajukan kerajinan halus dan koleksi gading desa.',
          costText: '-4 Kayu',
          costs: { kayu: 4 },
          effectHint: '+10 Ilmu · +3 Gading',
        },
        {
          id: 'me_panen_damar',
          label: 'Kumpulkan getah herbal dan serat kulit',
          description: 'Memperkuat cadangan obat tanpa membakar kayu.',
          effectHint: '+7 Herbal · +5 Kulit',
        },
      ],
    },
    {
      id: 'me_kafilah_utusan',
      title: 'Utusan Barter Lintas Muara',
      archaeologyTag: 'Jejaring Pertukaran Mesolitikum',
      description:
        'Rakit bambu dari suku tetangga merapat membawa bingkisan garam dan tembikar kasar, menawarkan persahabatan dagang.',
      severity: 'INFO',
      options: [
        {
          id: 'jamu_utusan',
          label: 'Adakan jamuan api unggun bersama',
          description: 'Meningkatkan reputasi seluruh suku tetangga secara serentak.',
          costText: '-6 Pangan',
          costs: { panganAny: 6 },
          effectHint: '+10 Reputasi semua suku · +6 Ilmu',
        },
        {
          id: 'terima_bingkisan',
          label: 'Terima bingkisan dagang dengan hemat',
          description: 'Fokus menambah cadangan komoditas penting desa.',
          effectHint: '+6 Garam · +4 Tembikar',
        },
      ],
    },
  ],

  NEOLITIKUM: [
    {
      id: 'ne_pelaut_austronesia',
      title: 'Perahu Cadik Austronesia Terdampar',
      archaeologyTag: 'Gelombang Migrasi Austronesia (±4.000 SM)',
      description:
        'Sebuah perahu bercadik dari utara rusak cadiknya diterjang angin barat. Para nakhodanya menawarkan peta bintang dan benih unggul.',
      severity: 'INFO',
      options: [
        {
          id: 'ne_bantu_perahu',
          label: 'Perbaiki cadik mereka dengan kayu pilihan',
          description: 'Membangun persahabatan bahari yang dapat menghadirkan armada balasan.',
          costText: '-8 Kayu',
          costs: { kayu: 8 },
          effectHint: '+12 Ilmu · +8 Reputasi semua suku (memicu lanjutan kisah)',
        },
        {
          id: 'ne_berbagi_padi',
          label: 'Bantu memperbaiki layar & bertukar kisah laut',
          description: 'Hemat kayu dan tetap menimba wawasan navigasi bintang.',
          effectHint: '+6 Ilmu · +5 Garam',
        },
      ],
    },
    {
      id: 'ne_hama_tikus',
      title: 'Serangan Hama Ladang Musim Basah',
      archaeologyTag: 'Tantangan Awal Pertanian Padi Gogo',
      description:
        'Hujan hangat memicu kawanan tikus sawah menyerbu pinggir ladang dan mencoba memanjat tiang lumbung.',
      severity: 'WARNING',
      options: [
        {
          id: 'ne_jaga_leuit',
          label: 'Pasang gelebeg kayu bulat pada tiang lumbung',
          description: 'Inovasi khas lumbung leuit Nusantara yang melindungi stok jangka panjang.',
          costText: '-5 Kayu',
          costs: { kayu: 5 },
          effectHint: '+8 Pangan Awet · +6 Ilmu · +6 Kohesi',
        },
        {
          id: 'ne_asapi_pematang',
          label: 'Halau manual & kumpulkan rimpang tepi ladang',
          description: 'Menyelamatkan sebagian besar panen dengan sedikit kerugian pangan segar.',
          effectHint: '+4 Herbal · -4 Pangan Segar',
        },
      ],
    },
    {
      id: 'ne_tanah_liat_halus',
      title: 'Endapan Lempung Halus di Tikungan Sungai',
      archaeologyTag: 'Tradisi Gerabah Slip Merah Neolitikum',
      description:
        'Luapan air sungai surut meninggalkan tanah liat halus bebas kerikil — bahan terbaik untuk tempayan penyimpanan air dan gabah.',
      severity: 'INFO',
      options: [
        {
          id: 'ne_cetak_gerabah',
          label: 'Bakar satu angkatan besar tempayan',
          description: 'Mengubah kayu bakar menjadi gerabah bernilai barter tinggi.',
          costText: '-4 Kayu',
          costs: { kayu: 4 },
          effectHint: '+10 Tembikar · +5 Ilmu',
        },
        {
          id: 'ne_keringkan_sederhana',
          label: 'Cetak secukupnya di bawah panas matahari',
          description: 'Hemat kayu sambil menambah wadah rumah tangga.',
          effectHint: '+5 Tembikar · +2 Ilmu',
        },
      ],
    },
    {
      id: 'ne_sedekah_bumi',
      title: 'Ritus Sedekah Bumi Panen Raya',
      archaeologyTag: 'Tradisi Agraris Seren Taun Purba',
      description:
        'Bulir padi menguning serempak. Warga mengusulkan kenduri adat mengundang kerabat dari dusun kecil di seberang bukit.',
      severity: 'INFO',
      options: [
        {
          id: 'ne_gelar_kenduri',
          label: 'Gelar kenduri besar & tabuhan lesung',
          description: 'Kemeriahan desa menarik keluarga baru untuk menetap bersama.',
          costText: '-8 Pangan',
          costs: { panganAny: 8 },
          effectHint: '+14 Kohesi · +1 Populasi · +6 Ilmu',
        },
        {
          id: 'ne_doa_sederhana',
          label: 'Laksanakan doa syukur sederhana di balai',
          description: 'Menjaga cadangan pangan sekaligus mempererat warga.',
          effectHint: '+6 Kohesi · +4 Ilmu',
        },
      ],
    },
    {
      id: 'ne_pewarna_alami',
      title: 'Rahasia Pewarna Tarum & Mengkudu',
      archaeologyTag: 'Kerajinan Tenun Ikat Awal Nusantara',
      description:
        'Para perajin kain kulit kayu menemukan campuran daun tarum biru dan akar mengkudu merah yang warnanya tak luntur dicuci.',
      severity: 'INFO',
      options: [
        {
          id: 'ne_kembangkan_tenun',
          label: 'Olah stok herbal menjadi kain motif upacara',
          description: 'Kain indah mengangkat martabat suku di mata tetangga.',
          costText: '-4 Herbal',
          costs: { herbal: 4 },
          effectHint: '+10 Kulit & Tenun · +8 Reputasi semua suku',
        },
        {
          id: 'ne_catat_ramuan',
          label: 'Buat contoh kecil & simpan tekniknya',
          description: 'Menambah ilmu kerajinan tanpa menghabiskan obat desa.',
          effectHint: '+4 Kulit & Tenun · +6 Ilmu',
        },
      ],
    },
  ],

  MEGALITIKUM: [
    {
      id: 'mg_tarik_menhir',
      title: 'Gotong Royong Menarik Batu Menhir',
      archaeologyTag: 'Tradisi Megalitik Nias & Pasemah',
      description:
        'Sebongkah andesit tegak menjulang ditemukan di perbukitan. Menegakkannya di alun-alun akan mengukuhkan wibawa leluhur suku.',
      severity: 'INFO',
      options: [
        {
          id: 'mg_jamu_pengerek',
          label: 'Kerahkan seluruh warga dengan jamuan besar',
          description: 'Menhir agung ditegakkan bersama dalam satu pekan penuh nyanyian adat.',
          costText: '-10 Pangan',
          costs: { panganAny: 10 },
          effectHint: '+16 Kohesi · +10 Ilmu · +6 Reputasi semua suku',
        },
        {
          id: 'mg_pahat_kecil',
          label: 'Pecah sebagian batu untuk pondasi rumah',
          description: 'Pilihan praktis untuk memperkuat cadangan batu desa.',
          effectHint: '+10 Batu · +4 Kohesi',
        },
      ],
    },
    {
      id: 'mg_murid_undagi',
      title: 'Angkatan Baru Murid Undagi Perunggu',
      archaeologyTag: 'Teknik Cetak Lilin Hilang (A Cire Perdue)',
      description:
        'Sekelompok pemuda terampil meminta sedikit logam untuk bereksperimen mencetak genta upacara berdinding tipis.',
      severity: 'INFO',
      options: [
        {
          id: 'mg_sponsor_tungku',
          label: 'Serahkan bijih logam untuk percobaan penuh',
          description: 'Berpeluang melahirkan mahakarya perunggu beberapa musim lagi.',
          costText: '-4 Logam',
          costs: { bijihLogam: 4 },
          effectHint: '+14 Ilmu (memicu lanjutan kisah)',
        },
        {
          id: 'mg_latihan_tanah',
          label: 'Arahkan mereka berlatih dengan cetakan gerabah',
          description: 'Aman tanpa mengorbankan logam langka desa.',
          effectHint: '+6 Tembikar · +6 Ilmu',
        },
      ],
    },
    {
      id: 'mg_urat_timah',
      title: 'Longsor Lereng Menyingkap Urat Timah',
      archaeologyTag: 'Pertambangan Purba Bangka–Suwarnadwipa',
      description:
        'Hujan lebat mengikis dinding bukit batu dan memunculkan kilau urat bijih timah serta tembaga alami.',
      severity: 'INFO',
      options: [
        {
          id: 'mg_gali_hati_hati',
          label: 'Pasang penyangga kayu untuk penambangan dalam',
          description: 'Menggali lebih banyak bijih dengan keselamatan penuh.',
          costText: '-6 Kayu',
          costs: { kayu: 6 },
          effectHint: '+10 Logam · +8 Batu',
        },
        {
          id: 'mg_pungut_permukaan',
          label: 'Pungut bongkahan aman di permukaan lereng',
          description: 'Cepat dan tanpa biaya kayu tambahan.',
          effectHint: '+5 Logam · +4 Batu',
        },
      ],
    },
    {
      id: 'mg_pengamat_bintang',
      title: 'Tetua Langit Membaca Rasi Waluku',
      archaeologyTag: 'Astronomi Pranata Mangsa Nusantara',
      description:
        'Seorang tetua berhasil memetakan pergeseran rasi bintang untuk memprediksi pergantian monsun dan arus selat lebih akurat.',
      severity: 'INFO',
      options: [
        {
          id: 'mg_dirikan_batu_arah',
          label: 'Susun lingkar batu penunjuk bayangan matahari',
          description: 'Mengabadikan kalender musim sebagai pusat belajar kampung.',
          costText: '-6 Batu',
          costs: { batu: 6 },
          effectHint: '+14 Ilmu · +8 Kohesi',
        },
        {
          id: 'mg_dengar_tutur',
          label: 'Wariskan petunjuknya lewat syair malam',
          description: 'Memperkaya pengetahuan desa tanpa biaya material.',
          effectHint: '+8 Ilmu · +3 Kohesi',
        },
      ],
    },
    {
      id: 'mg_sengketa_tapal',
      title: 'Sengketa Tapal Hutan dengan Tetangga',
      archaeologyTag: 'Diplomasi Konfederasi Desa Megalitik',
      description:
        'Pemburu dari suku sekitar merasa wilayah rotan mereka terlampaui. Cara penyikapanmu akan terdengar ke seluruh lembah.',
      severity: 'WARNING',
      options: [
        {
          id: 'mg_hadiah_perunggu',
          label: 'Kirim bilah perunggu sebagai tanda persaudaraan',
          description: 'Mengubah ketegangan menjadi aliansi dagang yang kokoh.',
          costText: '-3 Logam',
          costs: { bijihLogam: 3 },
          effectHint: '+14 Reputasi semua suku · +6 Kohesi',
        },
        {
          id: 'mg_musyawarah_adat',
          label: 'Gelar musyawarah batas sungai secara terbuka',
          description: 'Menyelesaikan sengketa dengan bijak tanpa upeti.',
          effectHint: '+4 Reputasi semua suku · +5 Ilmu',
        },
      ],
    },
  ],

  KEDATUAN: [
    {
      id: 'kd_utusan_seberang',
      title: 'Utusan Dagang dari Seberang Selat',
      archaeologyTag: 'Jalur Niaga Proto-Sejarah Nusantara',
      description:
        'Perahu layar berpanji emas bersandar membawa surat daun lontar dan wewangian, ingin menilai kesiapan kedatuanmu sebagai bandar sekutu.',
      severity: 'INFO',
      options: [
        {
          id: 'kd_jamuan_agung',
          label: 'Sambut dengan jamuan agung & tabuhan gong',
          description: 'Meninggalkan kesan megah yang membuka piagam persahabatan kelak.',
          costText: '-10 Pangan',
          costs: { panganAny: 10 },
          effectHint: '+14 Reputasi semua suku · +12 Ilmu (memicu lanjutan kisah)',
        },
        {
          id: 'kd_tukar_cenderamata',
          label: 'Lakukan pertukaran cenderamata singkat',
          description: 'Mengisi gudang barang dagang secara hemat.',
          effectHint: '+6 Tembikar · +6 Garam · +6 Ilmu',
        },
      ],
    },
    {
      id: 'kd_juru_tulis',
      title: 'Pujangga Menawarkan Penulisan Kronik Lontar',
      archaeologyTag: 'Tradisi Aksara Pallawa–Nusantara Awal',
      description:
        'Seorang juru tulis terpelajar siap menghimpun silsilah pemimpin, hukum adat, dan catatan bencana sejak Zaman Es.',
      severity: 'INFO',
      options: [
        {
          id: 'kd_biayai_lontar',
          label: 'Bekali kain pembungkus & balai tulis',
          description: 'Menghasilkan arsip agung yang menguatkan legitimasi kedatuan.',
          costText: '-4 Kulit/Tenun',
          costs: { kulitKain: 4 },
          effectHint: '+18 Ilmu · +10 Kohesi',
        },
        {
          id: 'kd_hafalan_lisan',
          label: 'Rekam sebagai tembang lisan penjaga balai',
          description: 'Tetap memperkaya khazanah ilmu tanpa biaya kain.',
          effectHint: '+9 Ilmu · +5 Kohesi',
        },
      ],
    },
    {
      id: 'kd_lomba_cadik',
      title: 'Lomba Dayung Perahu Cadik Tahunan',
      archaeologyTag: 'Tradisi Bahari Nusantara',
      description:
        'Air selat sedang tenang. Para nakhoda muda mengajak mengadakan lomba dayung meriah antar-pelabuhan.',
      severity: 'INFO',
      options: [
        {
          id: 'kd_hadiah_lomba',
          label: 'Sediakan hadiah garam halus bagi juara',
          description: 'Menarik tamu dari seluruh suku tetangga.',
          costText: '-6 Garam',
          costs: { garam: 6 },
          effectHint: '+14 Kohesi · +8 Reputasi semua suku',
        },
        {
          id: 'kd_latihan_nakhoda',
          label: 'Jadikan latihan layar & pencarian ikan',
          description: 'Memperkuat kesiapan kru sekaligus menambah bekal awet.',
          effectHint: '+6 Kohesi · +8 Pangan Awet',
        },
      ],
    },
    {
      id: 'kd_pekan_barter',
      title: 'Keramaian Pekan Barter Musim Timur',
      archaeologyTag: 'Bandar Niaga Awal Kutai & Tarumanegara',
      description:
        'Pedagang pedalaman dan pesisir berkumpul di alun-alun membawa gerabah, tenun, serta garam kualitas tinggi.',
      severity: 'INFO',
      options: [
        {
          id: 'kd_pajak_ringan',
          label: 'Tarik upeti ringan pemeliharaan dermaga',
          description: 'Langsung menambah beragam stok komoditas kedatuan.',
          effectHint: '+8 Tembikar · +8 Garam · +6 Kulit/Tenun',
        },
        {
          id: 'kd_bebas_pungutan',
          label: 'Bebaskan pungutan untuk mengundang cendekiawan',
          description: 'Meningkatkan nama baik kedatuan dan arus ilmu pengetahuan.',
          effectHint: '+10 Reputasi semua suku · +12 Ilmu',
        },
      ],
    },
    {
      id: 'kd_sidang_air',
      title: 'Sidang Tetua Tata Air Kedatuan',
      archaeologyTag: 'Inspirasi Prasasti Tugu · Kanal Gomati',
      description:
        'Para kepala dusun melaporkan saluran irigasi dapat diperpanjang untuk menjamin panen beruntun menuju kejayaan Lumbung Nusantara.',
      severity: 'INFO',
      options: [
        {
          id: 'kd_perkuat_bendung',
          label: 'Bangun pintu air batu bersama warga',
          description: 'Mengisi cadangan pangan awet dan memperkuat kepercayaan rakyat.',
          costText: '-8 Batu',
          costs: { batu: 8 },
          effectHint: '+14 Pangan Awet · +10 Kohesi',
        },
        {
          id: 'kd_ukir_larangan',
          label: 'Ukir aturan giliran air di batu batas',
          description: 'Hemat batu sekaligus menumbuhkan disiplin adat.',
          effectHint: '+8 Ilmu · +7 Kohesi',
        },
      ],
    },
  ],
};

export const CHAIN_EVENTS: Record<string, ActiveEvent> = {
  chain_urat_obsidian: {
    id: 'chain_urat_obsidian',
    title: 'Balas Budi Keluarga Pengembara',
    archaeologyTag: 'Lanjutan Kisah · Jaringan Obsidian Purba',
    description:
      'Keluarga pengembara yang dulu kamu selamatkan kini hafal medan sekitar dan memandu regu desa menuju singkapan batu obsidian tajam!',
    severity: 'MILESTONE',
    options: [
      {
        id: 'ch_tambang_obsidian',
        label: 'Tambang batu obsidian & rimpang di lereng',
        description: 'Mengisi gudang batu berkualitas tinggi dan herbal.',
        effectHint: '+14 Batu · +8 Ilmu · +4 Herbal',
      },
      {
        id: 'ch_peta_lembah',
        label: 'Catat rute perjalanan mereka untuk seluruh suku',
        description: 'Menguatkan ilmu dan rasa persatuan kampung.',
        effectHint: '+14 Ilmu · +10 Kohesi',
      },
    ],
  },
  chain_bengkel_hoabinh: {
    id: 'chain_bengkel_hoabinh',
    title: 'Warisan Perajin Batu Hoabinhian',
    archaeologyTag: 'Lanjutan Kisah · Tradisi Sumatralith',
    description:
      'Sebelum melanjutkan perjalanan ke selatan, perajin batu yang dulu kamu jamu menyerahkan seperangkat perkakas halus buatan bersama murid-muridmu.',
    severity: 'MILESTONE',
    options: [
      {
        id: 'ch_simpan_perkakas',
        label: 'Simpan untuk mempercepat kerja desa',
        description: 'Langsung menambah cadangan batu, kayu olahan, dan ilmu.',
        effectHint: '+12 Batu · +10 Kayu · +8 Ilmu',
      },
      {
        id: 'ch_bagikan_karya',
        label: 'Kirim sebagian kapak halus ke suku tetangga',
        description: 'Mengharumkan nama perajin desamu di seluruh pesisir.',
        effectHint: '+12 Reputasi semua suku · +8 Ilmu',
      },
    ],
  },
  chain_armada_rempah: {
    id: 'chain_armada_rempah',
    title: 'Kembalinya Armada Cadik Austronesia',
    archaeologyTag: 'Lanjutan Kisah · Persahabatan Bahari',
    description:
      'Layar segi empat yang dulu kamu bantu perbaiki kembali tampak di cakrawala! Mereka membawa peti garam halus dan ikan salai sebagai balas budi.',
    severity: 'MILESTONE',
    options: [
      {
        id: 'ch_terima_muatan',
        label: 'Simpan bekal rempah, garam, dan peta arus',
        description: 'Bekal ideal untuk ekspedisi maritim masa depan.',
        effectHint: '+14 Pangan Awet · +10 Garam · +10 Ilmu',
      },
      {
        id: 'ch_ajak_menetap',
        label: 'Ajak satu keluarga perajin mereka menetap',
        description: 'Menambah penduduk sekaligus perajin gerabah baru.',
        effectHint: '+1 Populasi · +8 Tembikar · +6 Kohesi',
      },
    ],
  },
  chain_genta_perunggu: {
    id: 'chain_genta_perunggu',
    title: 'Dentang Pertama Genta Perunggu Agung',
    archaeologyTag: 'Lanjutan Kisah · Mahakarya Undagi',
    description:
      'Eksperimen logam para murid undagi yang kamu danai berhasil sempurna! Suara bening genta perunggu menggema menenangkan seluruh lembah.',
    severity: 'MILESTONE',
    options: [
      {
        id: 'ch_gantung_genta',
        label: 'Gantung di pusat desa & bagikan sisa cetakan',
        description: 'Memperkuat kohesi, reputasi, dan stok logam olahan.',
        effectHint: '+8 Logam · +14 Kohesi · +10 Reputasi semua suku',
      },
      {
        id: 'ch_sebarkan_teknik',
        label: 'Tukar rancangan cetakan dengan cendekiawan',
        description: 'Mendorong lonjakan ilmu dan produksi tembikar cetak.',
        effectHint: '+12 Tembikar · +16 Ilmu',
      },
    ],
  },
  chain_piagam_sekutu: {
    id: 'chain_piagam_sekutu',
    title: 'Piagam Persahabatan Lintas Selat',
    archaeologyTag: 'Lanjutan Kisah · Diplomasi Kedatuan',
    description:
      'Kabar jamuan agungmu menyebar cepat. Utusan dagang kembali membawa piagam perak dan bingkisan kebesaran bagi pemimpin kedatuan.',
    severity: 'MILESTONE',
    options: [
      {
        id: 'ch_meterai_piagam',
        label: 'Meterai piagam sekutu dagang Nusantara',
        description: 'Melambungkan reputasi di semua suku dan mengisi lumbung.',
        effectHint: '+15 Reputasi semua suku · +12 Pangan Awet · +12 Ilmu',
      },
      {
        id: 'ch_buka_padepokan',
        label: 'Undang rombongan pujangga membuka padepokan',
        description: 'Memacu kemajuan ilmu dan keharmonisan rakyat.',
        effectHint: '+20 Ilmu · +12 Kohesi',
      },
    ],
  },
};

export const TOTAL_ERA_EVENT_COUNT = Object.values(ERA_EVENTS).reduce(
  (sum, list) => sum + list.length,
  0
);

const OPTION_COST_FALLBACK: Record<string, Partial<Record<EventCostKey, number>>> = {
  bagikan_herbal: { herbal: 4 },
  terima_warga: { panganAny: 8 },
  tukar_bekal: { panganAny: 4 },
  nyalakan_obor: { kayu: 8 },
  jamu_utusan: { panganAny: 6 },
  pl_ambil_tulang: { kayu: 3 },
  pl_bakar_damar: { kayu: 5 },
  me_asapi_paus: { garam: 4 },
  me_undang_mengajar: { panganAny: 6 },
  me_bangun_beronjong: { batu: 6 },
  me_teliti_tulang: { kayu: 4 },
  ne_bantu_perahu: { kayu: 8 },
  ne_jaga_leuit: { kayu: 5 },
  ne_cetak_gerabah: { kayu: 4 },
  ne_gelar_kenduri: { panganAny: 8 },
  ne_kembangkan_tenun: { herbal: 4 },
  mg_jamu_pengerek: { panganAny: 10 },
  mg_sponsor_tungku: { bijihLogam: 4 },
  mg_gali_hati_hati: { kayu: 6 },
  mg_dirikan_batu_arah: { batu: 6 },
  mg_hadiah_perunggu: { bijihLogam: 3 },
  kd_jamuan_agung: { panganAny: 10 },
  kd_biayai_lontar: { kulitKain: 4 },
  kd_hadiah_lomba: { garam: 6 },
  kd_perkuat_bendung: { batu: 8 },
};

export function maybeGenerateEvent(state: GameState): ActiveEvent | null {
  // Check queued 2-stage consequence event first
  if (state.pendingEventChain && state.turn >= state.pendingEventChain.triggerTurn) {
    const chained = CHAIN_EVENTS[state.pendingEventChain.eventId];
    if (chained) return chained;
  }

  if (state.turn < 3 || state.turn % 4 !== 0) return null;

  if (state.weather === 'ABU_VULKANIK') {
    return {
      id: 'letusan_vulkanik',
      title: 'Hujan Abu Gunung Purba',
      archaeologyTag: 'Aktivitas Cincin Api Nusantara',
      description:
        'Awan abu vulkanik dari puncak gunung api purba menyelimuti permukiman. Warga batuk dan panik, namun abu ini kaya mineral penyubur tanah.',
      severity: 'WARNING',
      options: [
        {
          id: 'bagikan_herbal',
          label: 'Bagikan ramuan herbal & berlindung di hunian',
          description: 'Melindungi kesehatan warga dan menenangkan kepanikan.',
          costText: '-4 Herbal',
          costs: { herbal: 4 },
          effectHint: '+12 Kesehatan · +8 Kohesi · Tanah Subur 3 Musim',
        },
        {
          id: 'kumpulkan_abu',
          label: 'Kerahkan warga menebar abu ke lahan desa',
          description: 'Mengorbankan sedikit kesehatan demi panen raya dan pengetahuan geologi.',
          effectHint: '-8 Kesehatan · +8 Ilmu · Tanah Subur 4 Musim',
        },
      ],
    };
  }

  const pool = ERA_EVENTS[state.era] ?? ERA_EVENTS.PLEISTOSEN;
  const seen = new Set(state.seenEventIds ?? []);
  const unseen = pool.filter((e) => !seen.has(e.id));
  const candidates = unseen.length > 0 ? unseen : pool;
  return candidates[Math.floor(Math.random() * candidates.length)] ?? null;
}

export function canAffordEventOption(
  state: GameState,
  option: HistoricalEventOption
): { ok: boolean; reason?: string } {
  const costs = option.costs ?? OPTION_COST_FALLBACK[option.id];
  if (!costs) return { ok: true };
  for (const [k, rawVal] of Object.entries(costs)) {
    const needed = rawVal ?? 0;
    if (needed <= 0) continue;
    if (k === 'panganAny') {
      const totalFood = state.resources.panganSegar + state.resources.panganAwet;
      if (totalFood < needed) {
        return { ok: false, reason: `Butuh ${needed} Pangan (tersedia ${totalFood}).` };
      }
    } else {
      const rk = k as ResourceKey;
      const have = state.resources[rk] ?? 0;
      if (have < needed) {
        return { ok: false, reason: `Butuh ${needed} ${RESOURCE_META[rk].shortLabel} (tersedia ${have}).` };
      }
    }
  }
  return { ok: true };
}

export function resolveHistoricalEvent(state: GameState, optionId: string): GameState {
  if (!state.activeEvent) return state;
  const chosenOption = state.activeEvent.options.find((o) => o.id === optionId);
  if (!chosenOption) return state;
  if (!canAffordEventOption(state, chosenOption).ok) return state;

  const r = { ...state.resources };
  let pop = state.population;
  let health = state.health;
  let warmth = state.warmth;
  let cohesion = state.cohesion;
  let injured = state.injuredCount;
  let tribes = state.tribes;
  let volcTurns = state.volcanicFertilityTurns;
  let pendingChain: PendingEventChain | null = state.pendingEventChain ?? null;
  const eventFlags = [...(state.eventFlags ?? [])];
  let note = `Menyelesaikan peristiwa ${state.activeEvent.title}.`;

  if (pendingChain && pendingChain.eventId === state.activeEvent.id) {
    pendingChain = null;
  }

  const queueChain = (eventId: string, delayTurns: number, flag: string) => {
    if (!eventFlags.includes(flag)) {
      eventFlags.push(flag);
      if (!pendingChain) {
        pendingChain = { eventId, triggerTurn: state.turn + delayTurns };
      }
    }
  };

  const spendFood = (amt: number) => {
    const fromFresh = Math.min(r.panganSegar, amt);
    r.panganSegar -= fromFresh;
    const rem = amt - fromFresh;
    r.panganAwet = Math.max(0, r.panganAwet - rem);
  };

  const boostAllTribes = (delta: number) => {
    tribes = tribes.map((t) => ({ ...t, reputation: Math.min(100, Math.max(-100, t.reputation + delta)) }));
  };

  switch (optionId) {
    // Milestones & flood preparedness
    case 'evakuasi_cepat':
      r.kayu += 10;
      r.batu += 6;
      cohesion = Math.min(100, cohesion + 6);
      note = 'Warga menyiapkan stok kayu dan batu untuk relokasi menghadapi Banjir Sundaland (+10 Kayu, +6 Batu, +6 Kohesi).';
      break;
    case 'tanggul_darurat':
      r.panganAwet += 8;
      r.garam += 6;
      r.pengetahuan += 6;
      note = 'Lumbung diamankan dan batas pasang mulai dipetakan (+8 Pangan Awet, +6 Garam, +6 Ilmu).';
      break;
    case 'adaptasi_pesisir':
      r.panganSegar += 10;
      r.garam += 6;
      r.pengetahuan += 6;
      note = 'Warga beradaptasi di Pesisir Kjokkenmoddinger (+10 Pangan, +6 Garam, +6 Ilmu).';
      break;
    case 'hijrah_dataran_tinggi':
      r.kayu += 12;
      cohesion = Math.min(100, cohesion + 10);
      note = 'Permukiman dataran tinggi diperkuat pasca Banjir Sundaland (+12 Kayu, +10 Kohesi).';
      break;
    case 'rayakan_panen':
      r.panganAwet += 12;
      cohesion = Math.min(100, cohesion + 10);
      pop += 1;
      note = 'Revolusi Neolitikum dirayakan bersama (+12 Pangan Awet, +1 Populasi).';
      break;
    case 'hadiah_undagi':
      r.bijihLogam += 8;
      boostAllTribes(8);
      note = 'Peralatan perunggu pertama dicetak (+8 Logam, +8 Reputasi semua suku).';
      break;
    case 'pahat_yupa':
      cohesion = Math.min(100, cohesion + 15);
      r.pengetahuan += 15;
      boostAllTribes(10);
      note = 'Prasasti Yupa pertama dipahat (+15 Kohesi, +15 Ilmu).';
      break;

    // Volcanic weather event
    case 'bagikan_herbal':
      r.herbal = Math.max(0, r.herbal - 4);
      health = Math.min(100, health + 12);
      cohesion = Math.min(100, cohesion + 8);
      volcTurns = Math.max(volcTurns, 3);
      note = 'Herbal dibagikan saat hujan abu vulkanik. Tanah subur selama 3 musim!';
      break;
    case 'kumpulkan_abu':
      health = Math.max(15, health - 8);
      r.pengetahuan += 8;
      volcTurns = Math.max(volcTurns, 4);
      note = 'Abu vulkanik disebar ke ladang (+8 Ilmu, Tanah Subur 4 musim).';
      break;

    // Pleistosen
    case 'terima_warga':
      spendFood(8);
      pop += 2;
      r.pengetahuan += 4;
      queueChain('chain_urat_obsidian', 3, 'helped_wanderers');
      note = 'Dua pengembara bergabung menjadi warga baru desa!';
      break;
    case 'tukar_bekal':
      spendFood(4);
      r.pengetahuan += 6;
      r.kulitKain += 3;
      note = 'Berbagi bekal dengan pengembara (+6 Ilmu, +3 Kulit).';
      break;
    case 'tolak_halus':
      cohesion = Math.max(0, cohesion - 3);
      note = 'Rombongan pengembara diarahkan ke lembah lain karena stok desa terbatas (-3 Kohesi).';
      break;
    case 'pelajari_gua':
      r.pengetahuan += 12;
      cohesion = Math.min(100, cohesion + 10);
      note = 'Upacara di Gua Lukisan Cadas menginspirasi suku (+12 Ilmu, +10 Kohesi).';
      break;
    case 'gali_sekitar_gua':
      r.batu += 10;
      r.herbal += 5;
      note = 'Mengumpulkan obsidian dan oker sekitar gua (+10 Batu, +5 Herbal).';
      break;
    case 'nyalakan_obor':
      r.kayu = Math.max(0, r.kayu - 8);
      cohesion = Math.min(100, cohesion + 6);
      note = 'Lingkar obor berhasil mengusir Harimau Purba dengan selamat.';
      break;
    case 'buruh_harimau':
      r.kulitKain += 6;
      r.gading += 2;
      r.pengetahuan += 5;
      if (getWeaponPower(state.unlockedTechs) < 7) {
        injured = Math.min(Math.max(0, pop - 1), injured + 1);
      }
      note = 'Penjaga desa berhasil menaklukkan Harimau Purba (+6 Kulit, +2 Gading)!';
      break;
    case 'pl_ambil_tulang':
      r.kayu = Math.max(0, r.kayu - 3);
      r.gading += 3;
      r.batu += 6;
      r.pengetahuan += 5;
      note = 'Mengumpulkan gading tua dan batu asah dari jalur Stegodon (+3 Gading, +6 Batu, +5 Ilmu).';
      break;
    case 'pl_ikuti_jejak':
      r.panganSegar += 8;
      r.pengetahuan += 4;
      note = 'Memetakan jalur migrasi Stegodon (+8 Pangan Segar, +4 Ilmu).';
      break;
    case 'pl_bakar_damar':
      r.kayu = Math.max(0, r.kayu - 5);
      warmth = Math.min(100, warmth + 12);
      cohesion = Math.min(100, cohesion + 8);
      note = 'Api utama kembali berkobar melawan angin glasial (+12 Kehangatan, +8 Kohesi).';
      break;
    case 'pl_gosok_kayu':
      r.pengetahuan += 6;
      cohesion = Math.max(0, cohesion - 4);
      note = 'Bara berhasil dinyalakan ulang secara gotong royong (+6 Ilmu, -4 Kohesi).';
      break;

    // Mesolitikum
    case 'me_asapi_paus':
      r.garam = Math.max(0, r.garam - 4);
      r.panganAwet += 16;
      r.kulitKain += 6;
      r.pengetahuan += 5;
      note = 'Daging paus purba berhasil disalai (+16 Pangan Awet, +6 Kulit, +5 Ilmu).';
      break;
    case 'me_pesta_pesisir':
      r.panganSegar += 12;
      cohesion = Math.min(100, cohesion + 10);
      note = 'Kenduri pesisir membangkitkan semangat warga (+12 Pangan Segar, +10 Kohesi).';
      break;
    case 'me_undang_mengajar':
      spendFood(6);
      r.pengetahuan += 12;
      r.batu += 8;
      queueChain('chain_bengkel_hoabinh', 3, 'hosted_hoabinh');
      note = 'Perajin Hoabinhian melatih pemuda desa memangkas batu (+12 Ilmu, +8 Batu).';
      break;
    case 'me_barter_sederhana':
      r.batu += 6;
      r.pengetahuan += 4;
      note = 'Memperoleh batu pilihan dari perajin singgah (+6 Batu, +4 Ilmu).';
      break;
    case 'me_bangun_beronjong':
      r.batu = Math.max(0, r.batu - 6);
      r.garam += 10;
      cohesion = Math.min(100, cohesion + 6);
      note = 'Penahan batu memerangkap kristal garam pasang purnama (+10 Garam, +6 Kohesi).';
      break;
    case 'me_selamatkan_jala':
      r.panganSegar += 6;
      r.garam += 4;
      note = 'Jala ikan berhasil diselamatkan sebelum pasang tinggi (+6 Pangan Segar, +4 Garam).';
      break;
    case 'me_teliti_tulang':
      r.kayu = Math.max(0, r.kayu - 4);
      r.pengetahuan += 10;
      r.gading += 3;
      note = 'Mengolah alat tulang bergaya Sampung (+10 Ilmu, +3 Gading).';
      break;
    case 'me_panen_damar':
      r.herbal += 7;
      r.kulitKain += 5;
      note = 'Memanen damar obat dan serat di ceruk Sampung (+7 Herbal, +5 Kulit).';
      break;
    case 'jamu_utusan':
      spendFood(6);
      r.pengetahuan += 6;
      boostAllTribes(10);
      note = 'Jamuan api unggun mempererat persahabatan semua suku (+10 Reputasi).';
      break;
    case 'terima_bingkisan':
      r.garam += 6;
      r.tembikar += 4;
      note = 'Menerima bingkisan dagang (+6 Garam, +4 Tembikar).';
      break;

    // Neolitikum
    case 'ne_bantu_perahu':
      r.kayu = Math.max(0, r.kayu - 8);
      r.pengetahuan += 12;
      boostAllTribes(8);
      queueChain('chain_armada_rempah', 3, 'repaired_austronesian_boat');
      note = 'Perahu cadik Austronesia kembali berlayar penuh terima kasih (+12 Ilmu, +8 Reputasi semua suku).';
      break;
    case 'ne_berbagi_padi':
      r.pengetahuan += 6;
      r.garam += 5;
      note = 'Bertukar cerita arah bintang bersama pelaut Austronesia (+6 Ilmu, +5 Garam).';
      break;
    case 'ne_jaga_leuit':
      r.kayu = Math.max(0, r.kayu - 5);
      r.panganAwet += 8;
      r.pengetahuan += 6;
      cohesion = Math.min(100, cohesion + 6);
      note = 'Gelebeg kayu melindungi lumbung dari hama tikus (+8 Pangan Awet, +6 Ilmu).';
      break;
    case 'ne_asapi_pematang':
      r.herbal += 4;
      r.panganSegar = Math.max(0, r.panganSegar - 4);
      note = 'Hama berhasil dihalau dari pematang (+4 Herbal, -4 Pangan Segar).';
      break;
    case 'ne_cetak_gerabah':
      r.kayu = Math.max(0, r.kayu - 4);
      r.tembikar += 10;
      r.pengetahuan += 5;
      note = 'Pembakaran tempayan slip merah sukses besar (+10 Tembikar, +5 Ilmu).';
      break;
    case 'ne_keringkan_sederhana':
      r.tembikar += 5;
      r.pengetahuan += 2;
      note = 'Gerabah jemuran menambah wadah simpan desa (+5 Tembikar, +2 Ilmu).';
      break;
    case 'ne_gelar_kenduri':
      spendFood(8);
      cohesion = Math.min(100, cohesion + 14);
      pop += 1;
      r.pengetahuan += 6;
      note = 'Kenduri Sedekah Bumi mengundang warga baru menetap (+1 Populasi, +14 Kohesi).';
      break;
    case 'ne_doa_sederhana':
      cohesion = Math.min(100, cohesion + 6);
      r.pengetahuan += 4;
      note = 'Doa syukur panen berlangsung khidmat (+6 Kohesi, +4 Ilmu).';
      break;
    case 'ne_kembangkan_tenun':
      r.herbal = Math.max(0, r.herbal - 4);
      r.kulitKain += 10;
      boostAllTribes(8);
      note = 'Kain tenun berpewarna tarum memukau suku tetangga (+10 Kulit/Tenun, +8 Reputasi).';
      break;
    case 'ne_catat_ramuan':
      r.kulitKain += 4;
      r.pengetahuan += 6;
      note = 'Teknik pewarna alami dicatat para perajin (+4 Kulit/Tenun, +6 Ilmu).';
      break;

    // Megalitikum
    case 'mg_jamu_pengerek':
      spendFood(10);
      cohesion = Math.min(100, cohesion + 16);
      r.pengetahuan += 10;
      boostAllTribes(6);
      note = 'Batu menhir tegak megah di alun-alun (+16 Kohesi, +10 Ilmu, +6 Reputasi).';
      break;
    case 'mg_pahat_kecil':
      r.batu += 10;
      cohesion = Math.min(100, cohesion + 4);
      note = 'Andesit lereng dimanfaatkan memperkuat pondasi desa (+10 Batu, +4 Kohesi).';
      break;
    case 'mg_sponsor_tungku':
      r.bijihLogam = Math.max(0, r.bijihLogam - 4);
      r.pengetahuan += 14;
      queueChain('chain_genta_perunggu', 3, 'funded_bronze_apprentices');
      note = 'Para murid undagi memulai eksperimen cetak genta perunggu (+14 Ilmu).';
      break;
    case 'mg_latihan_tanah':
      r.tembikar += 6;
      r.pengetahuan += 6;
      note = 'Latihan cetakan gerabah menghasilkan tambahan tembikar (+6 Tembikar, +6 Ilmu).';
      break;
    case 'mg_gali_hati_hati':
      r.kayu = Math.max(0, r.kayu - 6);
      r.bijihLogam += 10;
      r.batu += 8;
      note = 'Penambangan berpenyangga menghasilkan bijih timah melimpah (+10 Logam, +8 Batu).';
      break;
    case 'mg_pungut_permukaan':
      r.bijihLogam += 5;
      r.batu += 4;
      note = 'Bongkahan bijih permukaan dikumpulkan dengan selamat (+5 Logam, +4 Batu).';
      break;
    case 'mg_dirikan_batu_arah':
      r.batu = Math.max(0, r.batu - 6);
      r.pengetahuan += 14;
      cohesion = Math.min(100, cohesion + 8);
      note = 'Lingkar batu penanda rasi Waluku didirikan (+14 Ilmu, +8 Kohesi).';
      break;
    case 'mg_dengar_tutur':
      r.pengetahuan += 8;
      cohesion = Math.min(100, cohesion + 3);
      note = 'Syair pranata mangsa diwariskan di sekitar balai (+8 Ilmu, +3 Kohesi).';
      break;
    case 'mg_hadiah_perunggu':
      r.bijihLogam = Math.max(0, r.bijihLogam - 3);
      boostAllTribes(14);
      cohesion = Math.min(100, cohesion + 6);
      note = 'Hadiah bilah perunggu meredam sengketa dan mempererat aliansi (+14 Reputasi).';
      break;
    case 'mg_musyawarah_adat':
      boostAllTribes(4);
      r.pengetahuan += 5;
      note = 'Musyawarah tapal hutan mencapai kata mufakat (+4 Reputasi, +5 Ilmu).';
      break;

    // Kedatuan
    case 'kd_jamuan_agung':
      spendFood(10);
      boostAllTribes(14);
      r.pengetahuan += 12;
      queueChain('chain_piagam_sekutu', 3, 'hosted_envoy_feast');
      note = 'Utusan seberang selat terpukau oleh jamuan agung kedatuan (+14 Reputasi, +12 Ilmu).';
      break;
    case 'kd_tukar_cenderamata':
      r.tembikar += 6;
      r.garam += 6;
      r.pengetahuan += 6;
      note = 'Pertukaran cenderamata mengisi perbendaharaan kedatuan (+6 Tembikar, +6 Garam, +6 Ilmu).';
      break;
    case 'kd_biayai_lontar':
      r.kulitKain = Math.max(0, r.kulitKain - 4);
      r.pengetahuan += 18;
      cohesion = Math.min(100, cohesion + 10);
      note = 'Kronik lontar kedatuan rampung disusun (+18 Ilmu, +10 Kohesi).';
      break;
    case 'kd_hafalan_lisan':
      r.pengetahuan += 9;
      cohesion = Math.min(100, cohesion + 5);
      note = 'Tembang silsilah leluhur dikumandangkan di pendopo (+9 Ilmu, +5 Kohesi).';
      break;
    case 'kd_hadiah_lomba':
      r.garam = Math.max(0, r.garam - 6);
      cohesion = Math.min(100, cohesion + 14);
      boostAllTribes(8);
      note = 'Lomba dayung perahu cadik berlangsung meriah (+14 Kohesi, +8 Reputasi).';
      break;
    case 'kd_latihan_nakhoda':
      cohesion = Math.min(100, cohesion + 6);
      r.panganAwet += 8;
      note = 'Latihan layar menambah hasil salai laut (+8 Pangan Awet, +6 Kohesi).';
      break;
    case 'kd_pajak_ringan':
      r.tembikar += 8;
      r.garam += 8;
      r.kulitKain += 6;
      note = 'Pekan barter mengisi gudang kedatuan (+8 Tembikar, +8 Garam, +6 Kulit/Tenun).';
      break;
    case 'kd_bebas_pungutan':
      boostAllTribes(10);
      r.pengetahuan += 12;
      note = 'Pasar bebas pungutan mengundang pujangga Nusantara (+10 Reputasi, +12 Ilmu).';
      break;
    case 'kd_perkuat_bendung':
      r.batu = Math.max(0, r.batu - 8);
      r.panganAwet += 14;
      cohesion = Math.min(100, cohesion + 10);
      note = 'Pintu air batu menjamin surplus lumbung kedatuan (+14 Pangan Awet, +10 Kohesi).';
      break;
    case 'kd_ukir_larangan':
      r.pengetahuan += 8;
      cohesion = Math.min(100, cohesion + 7);
      note = 'Aturan giliran air diukir rapi di batu batas (+8 Ilmu, +7 Kohesi).';
      break;

    // Two-stage chain consequences
    case 'ch_tambang_obsidian':
      r.batu += 14;
      r.pengetahuan += 8;
      r.herbal += 4;
      note = 'Singkapan obsidian pemberian mantan pengembara mengisi gudang (+14 Batu, +8 Ilmu, +4 Herbal).';
      break;
    case 'ch_peta_lembah':
      r.pengetahuan += 14;
      cohesion = Math.min(100, cohesion + 10);
      note = 'Peta rute lembah purba memperkaya wawasan suku (+14 Ilmu, +10 Kohesi).';
      break;
    case 'ch_simpan_perkakas':
      r.batu += 12;
      r.kayu += 10;
      r.pengetahuan += 8;
      note = 'Perkakas halus warisan perajin Hoabinhian memperkuat desa (+12 Batu, +10 Kayu, +8 Ilmu).';
      break;
    case 'ch_bagikan_karya':
      boostAllTribes(12);
      r.pengetahuan += 8;
      note = 'Kapak halus buatan murid desa memikat seluruh suku tetangga (+12 Reputasi, +8 Ilmu).';
      break;
    case 'ch_terima_muatan':
      r.panganAwet += 14;
      r.garam += 10;
      r.pengetahuan += 10;
      note = 'Armada cadik Austronesia membalas budi dengan peti bekal (+14 Pangan Awet, +10 Garam, +10 Ilmu).';
      break;
    case 'ch_ajak_menetap':
      pop += 1;
      r.tembikar += 8;
      cohesion = Math.min(100, cohesion + 6);
      note = 'Satu keluarga perajin Austronesia resmi menetap di desa (+1 Populasi, +8 Tembikar).';
      break;
    case 'ch_gantung_genta':
      r.bijihLogam += 8;
      cohesion = Math.min(100, cohesion + 14);
      boostAllTribes(10);
      note = 'Genta perunggu agung menggema ke penjuru lembah (+8 Logam, +14 Kohesi, +10 Reputasi).';
      break;
    case 'ch_sebarkan_teknik':
      r.tembikar += 12;
      r.pengetahuan += 16;
      note = 'Rancangan cetakan lilin hilang membawa lonjakan ilmu (+12 Tembikar, +16 Ilmu).';
      break;
    case 'ch_meterai_piagam':
      boostAllTribes(15);
      r.panganAwet += 12;
      r.pengetahuan += 12;
      note = 'Piagam persahabatan lintas selat resmi dimeterai (+15 Reputasi, +12 Pangan Awet, +12 Ilmu).';
      break;
    case 'ch_buka_padepokan':
      r.pengetahuan += 20;
      cohesion = Math.min(100, cohesion + 12);
      note = 'Padepokan pujangga dibuka di pusat kedatuan (+20 Ilmu, +12 Kohesi).';
      break;
  }

  const maxLabor = getEffectiveLaborMax(pop, injured, state.activeExpeditions);

  return {
    ...state,
    resources: r,
    population: pop,
    injuredCount: injured,
    laborMax: maxLabor,
    laborAvailable: Math.min(maxLabor, state.laborAvailable + Math.max(0, pop - state.population)),
    health,
    warmth,
    cohesion,
    tribes,
    volcanicFertilityTurns: volcTurns,
    activeEvent: null,
    pendingEventChain: pendingChain,
    eventFlags,
    stats: {
      ...state.stats,
      peakPopulation: Math.max(state.stats.peakPopulation, pop),
    },
    chronicle: [
      {
        id: nextId('log'),
        turn: state.turn,
        yearLabel: formatYear(state.yearNumeric),
        era: state.era,
        category: 'PERISTIWA' as const,
        text: note,
      },
      ...state.chronicle,
    ].slice(0, 60),
  };
}
