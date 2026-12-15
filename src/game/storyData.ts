// Static narrative catalog for "Hikayat Panjang Nusantara":
// 3 Grand Epochs, 15 Council Members with generational lineage, 15 serialized story chapters (5 eras x 3 acts),
// Prolog/Epilog scripts, and Zone display metadata.

import type {
  CouncilMemberDef,
  EraId,
  GrandEpochDef,
  GrandEpochId,
  StoryChapterDef,
  ZoneId,
} from './types';

export const ZONE_META: Record<ZoneId, { label: string; shortLabel: string; color: string }> = {
  PERUMAHAN: {
    label: 'Inti Permukiman',
    shortLabel: 'Perumahan',
    color: '#F5B553',
  },
  LADANG: {
    label: 'Lembah Ladang Subur',
    shortLabel: 'Lembah Ladang',
    color: '#84CC16',
  },
  SUNGAI: {
    label: 'Aliran Sungai Purba',
    shortLabel: 'Sungai Purba',
    color: '#38BDF8',
  },
  PERBUKITAN: {
    label: 'Perbukitan Batu & Bijih',
    shortLabel: 'Perbukitan Batu',
    color: '#CBD5E1',
  },
  RIMBA: {
    label: 'Hutan Rimba & Sabana',
    shortLabel: 'Hutan Rimba',
    color: '#34D399',
  },
  PESISIR_LAUT: {
    label: 'Pesisir & Teluk Laut',
    shortLabel: 'Teluk & Laut',
    color: '#0EA5E9',
  },
};

export const GRAND_EPOCHS: GrandEpochDef[] = [
  {
    id: 'BERBURU_MERAMU',
    roman: 'Zaman Besar I',
    name: 'Masa Berburu & Meramu',
    periodLabel: '20.000 – 4.500 SM · Pleistosen & Mesolitikum',
    eras: ['PLEISTOSEN', 'MESOLITIKUM'],
    summary:
      'Dari dinginnya daratan Sundaland hingga pecahnya selat akibat Banjir Besar Holosen, sukumu belajar menyalakan api, menaklukkan megafauna, dan beradaptasi di pesisir Kjokkenmoddinger.',
    accentColor: '#F5B553',
  },
  {
    id: 'BERCOCOK_TANAM_PERUNDAGIAN',
    roman: 'Zaman Besar II',
    name: 'Masa Bercocok Tanam & Perundagian',
    periodLabel: '4.500 SM – 200 M · Neolitikum & Megalitikum',
    eras: ['NEOLITIKUM', 'MEGALITIKUM'],
    summary:
      'Benih padi gogo, rumah panggung, irigasi subak, dan tungku perunggu mengubah pemukiman kecil menjadi pusat perajin undagi, punden leluhur, serta jejaring pelaut cadik.',
    accentColor: '#34D399',
  },
  {
    id: 'PROTO_SEJARAH_KEDATUAN',
    roman: 'Zaman Besar III',
    name: 'Masa Proto-Sejarah & Kedatuan',
    periodLabel: '200 – 500 M · Awal Kerajaan Nusantara',
    eras: ['KEDATUAN'],
    summary:
      'Pahatan aksara Yupa, balai lontar, kuta benteng, dan diplomasi maritim menobatkan sukumu dari persekutuan klan purba menjadi kedatuan berdaulat pertama di Nusantara.',
    accentColor: '#38BDF8',
  },
];

export const ERA_TO_GRAND_EPOCH: Record<EraId, GrandEpochId> = {
  PLEISTOSEN: 'BERBURU_MERAMU',
  MESOLITIKUM: 'BERBURU_MERAMU',
  NEOLITIKUM: 'BERCOCOK_TANAM_PERUNDAGIAN',
  MEGALITIKUM: 'BERCOCOK_TANAM_PERUNDAGIAN',
  KEDATUAN: 'PROTO_SEJARAH_KEDATUAN',
};

export const GRAND_EPOCH_MAP: Record<GrandEpochId, GrandEpochDef> = Object.fromEntries(
  GRAND_EPOCHS.map((e) => [e.id, e])
) as Record<GrandEpochId, GrandEpochDef>;

export const COUNCIL_MEMBERS: CouncilMemberDef[] = [
  // ERA 1: PLEISTOSEN
  {
    id: 'mbah_gana',
    era: 'PLEISTOSEN',
    name: 'Mbah Gana',
    title: 'Tetua Penjaga Bara',
    role: 'TETUA',
    accentColor: '#F5B553',
    generationLabel: 'Generasi I · Perintis Sundaland',
    lineageTemplate: 'Tetua tertua yang menyalakan bara pertama bersama {leader} di tanah {tribe}.',
    bio: 'Menghafal arah angin glasial dan kisah leluhur sebelum dataran tinggi dingin ditempati.',
  },
  {
    id: 'wira_rimba',
    era: 'PLEISTOSEN',
    name: 'Wira Rimba',
    title: 'Kepala Pemburu Gading',
    role: 'PEMBURU',
    accentColor: '#E07A5F',
    generationLabel: 'Generasi I · Pemburu Megafauna',
    lineageTemplate: 'Sahabat seperburuan {leader} yang pertama kali membaca jejak Stegodon di sabana.',
    bio: 'Tenang membaca arah angin dan tak pernah membiarkan pemburu pulang tanpa jejak yang jelas.',
  },
  {
    id: 'laras_akar',
    era: 'PLEISTOSEN',
    name: 'Laras Akar',
    title: 'Tabib Rimpang & Damar',
    role: 'TABIB',
    accentColor: '#34D399',
    generationLabel: 'Generasi I · Peramu Hutan',
    lineageTemplate: 'Peramu utama {tribe} yang menemukan getah damar dan rimpang hangat di tepi rimba.',
    bio: 'Menjaga kesehatan klan dari radang dingin dan luka cakaran predator rimba.',
  },

  // ERA 2: MESOLITIKUM
  {
    id: 'nini_selat',
    era: 'MESOLITIKUM',
    name: 'Nini Selat',
    title: 'Tetua Pesisir Kjokkenmoddinger',
    role: 'TETUA',
    accentColor: '#38BDF8',
    generationLabel: 'Generasi II · Anak Zaman Pasang',
    lineageTemplate: 'Cucu murid Mbah Gana yang tumbuh mendengar kisah {leader} menghadapi badai es.',
    bio: 'Memahami pasang surut laut baru dan batas aman dataran tinggi pasca Banjir Sundaland.',
  },
  {
    id: 'cakra_rakit',
    era: 'MESOLITIKUM',
    name: 'Cakra Rakit',
    title: 'Perintis Jembatan & Sungai',
    role: 'UNDAGI',
    accentColor: '#FBBF24',
    generationLabel: 'Generasi II · Perajin Bambu',
    lineageTemplate: 'Pewaris ketangkasan Wira Rimba yang menaklukkan arus sungai dengan rakit bambu.',
    bio: 'Membangun penyeberangan bambu pertama agar kedua tepi sungai tak lagi terpisah.',
  },
  {
    id: 'sari_kerang',
    era: 'MESOLITIKUM',
    name: 'Sari Kerang',
    title: 'Penjaga Pengasapan & Garam',
    role: 'TABIB',
    accentColor: '#2DD4BF',
    generationLabel: 'Generasi II · Pengolah Pesisir',
    lineageTemplate: 'Penerus catatan ramuan Laras Akar yang memadukan garam laut dengan daging salai.',
    bio: 'Memastikan lumbung {tribe} tetap terisi saat musim pancaroba menyapu pesisir.',
  },

  // ERA 3: NEOLITIKUM
  {
    id: 'ki_galur',
    era: 'NEOLITIKUM',
    name: 'Ki Galur',
    title: 'Tetua Pembuka Ladang',
    role: 'TETUA',
    accentColor: '#84CC16',
    generationLabel: 'Generasi III · Pewaris Benih',
    lineageTemplate: 'Cicit generasi perintis {tribe} yang pertama menanam benih padi gogo di lembah sungai.',
    bio: 'Menjaga kesepakatan pembagian lahan dan ritme tanam mengikuti monsun barat dan timur.',
  },
  {
    id: 'ratri_gerabah',
    era: 'NEOLITIKUM',
    name: 'Ratri Gerabah',
    title: 'Empu Tembikar & Tenun',
    role: 'UNDAGI',
    accentColor: '#F59E0B',
    generationLabel: 'Generasi III · Perajin Lembah',
    lineageTemplate: 'Keturunan Cakra Rakit yang membentuk tanah liat sungai menjadi tempayan hias bernilai tinggi.',
    bio: 'Karya tembikarnya menjadi alat tukar kebanggaan {tribe} di mata suku tetangga.',
  },
  {
    id: 'bima_subak',
    era: 'NEOLITIKUM',
    name: 'Bima Subak',
    title: 'Juru Air & Penggembala',
    role: 'PEMBURU',
    accentColor: '#10B981',
    generationLabel: 'Generasi III · Penjaga Irigasi',
    lineageTemplate: 'Murid Nini Selat yang mengalirkan air sungai ke petak sawah dan menjinakkan ternak.',
    bio: 'Percaya kemakmuran desa ditentukan oleh kejujuran membagi air pada saat kemarau.',
  },

  // ERA 4: MEGALITIKUM
  {
    id: 'empu_wesi',
    era: 'MEGALITIKUM',
    name: 'Empu Wesi',
    title: 'Ketua Serikat Undagi',
    role: 'UNDAGI',
    accentColor: '#F5B553',
    generationLabel: 'Generasi IV · Kaum Perundagian',
    lineageTemplate: 'Pewaris tungku Ratri Gerabah yang menyempurnakan cetak perunggu dan tempa besi.',
    bio: 'Tangannya yang berjelaga melahirkan nekara upacara, kapak corong, dan perkakas terkuat.',
  },
  {
    id: 'nakhoda_aruna',
    era: 'MEGALITIKUM',
    name: 'Nakhoda Aruna',
    title: 'Mualim Perahu Cadik',
    role: 'NAKHODA',
    accentColor: '#38BDF8',
    generationLabel: 'Generasi IV · Penakluk Selat',
    lineageTemplate: 'Garis pelaut dari Nini Selat yang menavigasi Laut Jawa memakai rasi bintang selatan.',
    bio: 'Membuka pelayaran cadik ke Suwarnadwipa, Wallacea, dan Maluku demi kejayaan {tribe}.',
  },
  {
    id: 'resi_punden',
    era: 'MEGALITIKUM',
    name: 'Resi Punden',
    title: 'Penjaga Menhir & Leluhur',
    role: 'TETUA',
    accentColor: '#A78BFA',
    generationLabel: 'Generasi IV · Pengingat Silsilah',
    lineageTemplate: 'Penghafal silsilah sejak era {leader} yang memimpin upacara sakral di Punden Berundak.',
    bio: 'Mengikat persatuan klan melalui sumpah batu menhir dan penghormatan kepada para pendahulu.',
  },

  // ERA 5: KEDATUAN
  {
    id: 'mpu_lontar',
    era: 'KEDATUAN',
    name: 'Mpu Lontar',
    title: 'Pujangga Prasasti Yupa',
    role: 'PUJANGGA',
    accentColor: '#F5B553',
    generationLabel: 'Generasi V · Pencatat Sejarah',
    lineageTemplate: 'Murid Resi Punden yang memahat seluruh perjalanan {tribe} sejak {leader} ke atas batu Yupa.',
    bio: 'Mengubah tradisi lisan menjadi aksara kekal, undang-undang adat, dan naskah diplomasi.',
  },
  {
    id: 'senapati_kuta',
    era: 'KEDATUAN',
    name: 'Senapati Kuta',
    title: 'Panglima Benteng Kedatuan',
    role: 'PEMBURU',
    accentColor: '#E07A5F',
    generationLabel: 'Generasi V · Penjaga Kedaulatan',
    lineageTemplate: 'Pewaris semangat Wira Rimba dan Empu Wesi yang memimpin barisan penjaga Kuta.',
    bio: 'Menjamin pasar, pelabuhan, dan batas wilayah kedatuan tetap aman dari perompak maupun predator.',
  },
  {
    id: 'dyah_niaga',
    era: 'KEDATUAN',
    name: 'Dyah Niaga',
    title: 'Utusan Konfederasi Laut',
    role: 'NAKHODA',
    accentColor: '#38BDF8',
    generationLabel: 'Generasi V · Diplomat Nusantara',
    lineageTemplate: 'Cucu Nakhoda Aruna yang menyatukan perjanjian niaga lintas pulau bersama empat suku besar.',
    bio: 'Memastikan panji {tribe} dihormati dari bandar pesisir hingga lereng pegunungan.',
  },
];

export const COUNCIL_MAP: Record<string, CouncilMemberDef> = Object.fromEntries(
  COUNCIL_MEMBERS.map((c) => [c.id, c])
);

export const STORY_CHAPTERS: StoryChapterDef[] = [
  // ===================== ERA 1: PLEISTOSEN =====================
  {
    id: 'pleistosen_1',
    era: 'PLEISTOSEN',
    actNumber: 1,
    title: 'Babak I · Bara Pertama di Dataran Sundaland',
    subtitle: 'Menentukan arah kelangsungan hidup klan di puncak Zaman Es',
    archaeologyTag: 'Paleolitikum Akhir · ±18.500 SM',
    minTurnsInEra: 2,
    prologueLead:
      'Angin glasial berembus kencang menembus sabana dingin. Di sekitar Api Unggun Komunal, Dewan Perintis berkumpul menentukan haluan pertama {tribe}.',
    dialogues: [
      {
        speakerId: 'mbah_gana',
        text: 'Dingin tahun ini datang lebih awal, {leader}. Jika bara utama padam satu malam saja, anak-anak kita takkan kuat melewati kabut beku.',
      },
      {
        speakerId: 'wira_rimba',
        text: 'Namun berdiam di sekitar api tidak mengisi perut. Di utara, jejak kawanan besar mengarah ke perbukitan batu—gading dan kulitnya mampu menyelamatkan satu musim penuh!',
      },
      {
        speakerId: 'laras_akar',
        text: 'Pilihlah dengan bijak. Menjaga cadangan kayu dan ramuan memberi ketenangan, sementara ekspedisi cepat memberi kemasyhuran sekaligus risiko luka.',
      },
    ],
    choices: [
      {
        id: 'jaga_bara_lestari',
        label: 'Tetapkan Adat Penjaga Bara & Hutan',
        description: 'Fokus menumpuk kayu bakar, meramu herbal, dan memperkuat solidaritas di sekitar perapian desa.',
        effectHint: '+12 Kayu · +4 Herbal · +8 Kohesi · Warisan "Penjaga Bara"',
        effect: {
          resources: { kayu: 12, herbal: 4, pengetahuan: 4 },
          cohesionDelta: 8,
          warmthDelta: 6,
          addFlag: 'api_lestari',
          addTitle: 'Penjaga Bara Sundaland',
          logSummary: 'Dewan menetapkan Adat Penjaga Bara untuk menjaga kehangatan abadi dan ketenangan klan.',
        },
      },
      {
        id: 'ekspedisi_gading_dini',
        label: 'Berangkatkan Rombongan Pencari Gading',
        description: 'Wira Rimba memimpin pemburu muda menyusuri sabana mencari tulang megafauna dan kulit tebal.',
        costText: 'Risiko 1 warga terluka',
        effectHint: '+8 Kulit · +3 Gading · +8 Pengetahuan · Warisan "Pemburu Gading"',
        riskHint: '1 warga mengalami kelelahan dingin',
        effect: {
          resources: { kulitKain: 8, gading: 3, pengetahuan: 8 },
          injuredDelta: 1,
          addFlag: 'ekspedisi_gading',
          addTitle: 'Pemburu Gading Purba',
          logSummary: 'Rombongan Wira Rimba pulang membawa gading dan kulit tebal dari sabana dingin meski satu pemburu terluka.',
        },
      },
    ],
  },
  {
    id: 'pleistosen_2',
    era: 'PLEISTOSEN',
    actNumber: 2,
    title: 'Babak II · Pengelana dari Balik Kabut',
    subtitle: 'Pertemuan pertama dengan kelompok pengelana asing di perbatasan lembah',
    archaeologyTag: 'Migrasi Manusia Purba Nusantara',
    minTurnsInEra: 5,
    prologueLead:
      'Menjelang senja, pengintai melaporkan jejak kaki asing di tepi sungai. Sekelompok kecil pengelana kelaparan berdiri di seberang kabut membawa kapak serpih berbeda.',
    memoryCallouts: [
      {
        flag: 'api_lestari',
        text: 'Bara unggunmu yang menyala terang sejak Babak I menarik para pengelana datang tanpa senjata terhunus.',
      },
      {
        flag: 'ekspedisi_gading',
        text: 'Tumpukan gading di pos pemburumu membuat rombongan asing itu melangkah penuh segan.',
      },
    ],
    dialogues: [
      {
        speakerId: 'laras_akar',
        text: 'Mereka membawa anak-anak dan luka radang dingin. Jika kita berbagi pangan, mereka tahu letak batu obsidian dan jalur ikan di sungai.',
      },
      {
        speakerId: 'wira_rimba',
        text: 'Hati-hati, {leader}. Mulut tambahan berarti pangan cepat habis. Lebih aman menukar batu saja di tepi hutan tanpa mengizinkan mereka masuk ke pusat desa.',
      },
    ],
    choices: [
      {
        id: 'sambut_pengelana',
        label: 'Sambut di Perapian & Bagi Pangan',
        description: 'Tampung pengelana ke dalam keluarga besar suku dan tukar pengetahuan alat batu.',
        costText: '8 Pangan',
        costs: { panganAny: 8 },
        effectHint: '+2 Populasi · +10 Pengetahuan · +10 Reputasi Suku · Warisan "Sumpah Damai"',
        effect: {
          populationDelta: 2,
          resources: { pengetahuan: 10, batu: 6 },
          reputationAllDelta: 10,
          cohesionDelta: 4,
          addFlag: 'sumpah_damai_pengelana',
          logSummary: 'Pengelana kabut diterima di perapian desa, memperbesar populasi dan memperkaya ilmu batu suku.',
        },
      },
      {
        id: 'barter_tepi_hutan',
        label: 'Tukar Isyarat di Batas Rimba Tanpa Masuk Desa',
        description: 'Jaga ketat batas permukiman; arahkan mereka ke tempat singgah hutan sambil bertukar batu serpih.',
        costText: 'Tanpa biaya',
        effectHint: '+10 Batu · +6 Pengetahuan · +6 Kohesi · Warisan "Penjaga Batas"',
        effect: {
          resources: { batu: 10, pengetahuan: 6 },
          cohesionDelta: 6,
          addFlag: 'penjaga_batas_rimba',
          logSummary: 'Pertukaran berlangsung hati-hati di perbatasan rimba, memperkuat kewaspadaan dan stok batu suku.',
        },
      },
    ],
  },
  {
    id: 'pleistosen_3',
    era: 'PLEISTOSEN',
    actNumber: 3,
    title: 'Babak III · Gemuruh Es Mencair di Selatan',
    subtitle: 'Tanda awal berakhirnya Zaman Es dan naiknya air Teluk Sundaland',
    archaeologyTag: 'Awal Transisi Pleistosen–Holosen',
    minTurnsInEra: 8,
    prologueLead:
      'Garis pantai selatan mulai bergeser perlahan. Suara gemuruh angin hangat dari laut memberi pertanda bahwa daratan luas Sundaland takkan selamanya kering.',
    dialogues: [
      {
        speakerId: 'mbah_gana',
        text: 'Air teluk merayap lebih jauh ke utara setiap purnama, {leader}. Zaman Es sedang meredup—kita harus menyiapkan generasi berikutnya!',
      },
      {
        speakerId: 'wira_rimba',
        text: 'Jika dataran rendah tenggelam, kawanan besar akan menyusut. Kita butuh kapak batu kali yang lebih kuat dan bekal pangan awet.',
      },
      {
        speakerId: 'laras_akar',
        text: 'Berkat pengalaman kita selama ini, suku kita tidak lagi buta membaca perubahan alam.',
        requiresFlag: 'api_lestari',
      },
    ],
    choices: [
      {
        id: 'petakan_pesisir_selatan',
        label: 'Petakan Teluk & Pelajari Hasil Pantai',
        description: 'Kirim perintis menandai batas pasang tertinggi sambil mengumpulkan kerang dan garam awal.',
        effectHint: '+8 Garam · +10 Pangan Awet · +10 Pengetahuan · Warisan "Perintis Pesisir"',
        effect: {
          resources: { garam: 8, panganAwet: 10, pengetahuan: 10 },
          addFlag: 'perintis_pantai_purba',
          logSummary: 'Perintis memetakan pasang surut teluk selatan dan membawa pulang garam serta kerang pantai.',
        },
      },
      {
        id: 'perkuat_dataran_tinggi',
        label: 'Kukuhkan Permukiman Dataran Tinggi',
        description: 'Tumpuk kayu dan batu di tanah tinggi sekitar inti desa agar aman dari banjir besar mendatang.',
        effectHint: '+14 Kayu · +12 Batu · +8 Kesehatan · Warisan "Benteng Dataran Tinggi"',
        effect: {
          resources: { kayu: 14, batu: 12, pengetahuan: 6 },
          healthDelta: 8,
          addFlag: 'benteng_dataran_tinggi',
          logSummary: 'Warga memindahkan cadangan bahan bangunan ke dataran tinggi sebagai benteng menghadapi zaman pasang.',
        },
      },
    ],
  },

  // ===================== ERA 2: MESOLITIKUM =====================
  {
    id: 'mesolitikum_1',
    era: 'MESOLITIKUM',
    actNumber: 1,
    title: 'Babak I · Anak-Anak Zaman Pasang',
    subtitle: 'Menata kehidupan baru saat selat dan pesisir Kjokkenmoddinger meluas',
    archaeologyTag: 'Mesolitikum · Budaya Hoabinh & Kjokkenmoddinger',
    minTurnsInEra: 2,
    prologueLead:
      'Generasi baru tumbuh di bawah langit yang kian hangat. Air laut merengkuh dataran rendah, meninggalkan garis pantai kaya kerang dan sungai deras berlimpah ikan.',
    memoryCallouts: [
      {
        flag: 'perintis_pantai_purba',
        text: 'Peta pasang surut warisan generasi pertama menyelamatkan perkemahan nelayan dari gelombang pasang pertama.',
      },
      {
        flag: 'benteng_dataran_tinggi',
        text: 'Tumpukan kayu dan batu di dataran tinggi warisan leluhur membuat rumah-rumah tetap kokoh berdiri.',
      },
    ],
    dialogues: [
      {
        speakerId: 'nini_selat',
        text: 'Laut bukan musuh yang harus ditakuti, {leader}. Lihatlah gundukan kerang di selatan—pantai ini mampu menghidupi kita sepanjang tahun.',
      },
      {
        speakerId: 'cakra_rakit',
        text: 'Tetapi sungai di timur juga makin lebar. Jika kita membangun rakit dan jembatan bambu, kita bisa menjangkau rimba dan lembah subur di seberang.',
      },
    ],
    choices: [
      {
        id: 'jalan_anak_selat',
        label: 'Kembangkan Tradisi Kjokkenmoddinger Pesisir',
        description: 'Kerahkan warga mengolah garam laut, ikan salai, dan menandai jalur perairan teluk.',
        effectHint: '+12 Pangan Awet · +10 Garam · +8 Pengetahuan · Warisan "Anak Selat"',
        effect: {
          resources: { panganAwet: 12, garam: 10, pengetahuan: 8 },
          addFlag: 'anak_selat',
          addTitle: 'Penjaga Selat Purba',
          logSummary: 'Suku merangkul laut baru dengan membangun tradisi garam dan pengasapan pesisir.',
        },
      },
      {
        id: 'jalan_pewaris_hulu',
        label: 'Bangun Jalur Sungai & Rimba Hulu',
        description: 'Fokus pada kayu bambu, rakit penyeberangan, dan eksplorasi bukit batu di utara.',
        effectHint: '+16 Kayu · +12 Batu · +8 Kohesi · Warisan "Pewaris Hulu"',
        effect: {
          resources: { kayu: 16, batu: 12, pengetahuan: 6 },
          cohesionDelta: 8,
          addFlag: 'pewaris_hulu',
          addTitle: 'Penguasa Lembah Sungai',
          logSummary: 'Cakra Rakit memimpin pemetaan hulu sungai dan pengumpulan kayu bambu untuk jembatan.',
        },
      },
    ],
  },
  {
    id: 'mesolitikum_2',
    era: 'MESOLITIKUM',
    actNumber: 2,
    title: 'Babak II · Dua Tepi Sungai & Kafilah Garam',
    subtitle: 'Menentukan pusat pertumbuhan ekonomi era batu madya',
    archaeologyTag: 'Pertukaran Pesisir–Pedalaman',
    minTurnsInEra: 5,
    prologueLead:
      'Utusan dari Suku Pegunungan tiba di tepi sungai membawa batu obsidian mengilap, namun arus deras menghalangi pertukaran besar.',
    dialogues: [
      {
        speakerId: 'sari_kerang',
        text: 'Mereka rela menukar batu dan bijih mentah demi garam serta daging asap kita. Ini kesempatan emas mempererat jalur dagang!',
      },
      {
        speakerId: 'cakra_rakit',
        text: 'Dengan bambu betung dan rotan, kita bisa mengikat titihan sungai agar kafilah dari kedua sisi bertemu dengan aman.',
      },
    ],
    choices: [
      {
        id: 'jalur_garam_obsidian',
        label: 'Buka Jalur Tukar Garam & Obsidian',
        description: 'Serahkan sebagian stok pangan awet dan garam untuk mengamankan pasokan batu serta reputasi tinggi.',
        costText: '6 Garam',
        costs: { garam: 6 },
        effectHint: '+18 Batu · +6 Bijih · +12 Reputasi Suku · Warisan "Jalur Garam"',
        effect: {
          resources: { batu: 18, bijihLogam: 6, pengetahuan: 8 },
          reputationAllDelta: 12,
          addFlag: 'jaringan_garam_pantai',
          logSummary: 'Kafilah garam pesisir menukar pasokan dengan obsidian dan bijih pegunungan, menguatkan persahabatan suku.',
        },
      },
      {
        id: 'perkuat_lumbung_desa',
        label: 'Simpan Garam untuk Ketahanan Desa Sendiri',
        description: 'Prioritaskan pengawetan pangan keluarga dan perluasan rakit penangkap ikan lokal.',
        effectHint: '+14 Pangan Awet · +10 Kayu · +6 Kesehatan · Warisan "Lumbung Mandiri"',
        effect: {
          resources: { panganAwet: 14, kayu: 10, pengetahuan: 6 },
          healthDelta: 6,
          addFlag: 'kearifan_rimba_hulu',
          logSummary: 'Sari Kerang memperluas persediaan pangan awet lokal sehingga desa tenang menghadapi pancaroba.',
        },
      },
    ],
  },
  {
    id: 'mesolitikum_3',
    era: 'MESOLITIKUM',
    actNumber: 3,
    title: 'Babak III · Perahu Asing Pembawa Benih Padi',
    subtitle: 'Gelombang pelaut Austronesia membawa bibit pertanian dan rumah panggung',
    archaeologyTag: 'Kedatangan Penutur Austronesia (±4.500 SM)',
    minTurnsInEra: 8,
    prologueLead:
      'Dari cakrawala timur, perahu bercadik sederhana mendarat di pantai. Para pendatang Austronesia membawa kantong biji padi gogo, umbi keladi, dan kapak batu yang diasah sehalus cermin.',
    memoryCallouts: [
      {
        flag: 'sumpah_damai_pengelana',
        text: 'Kisah turun-temurun tentang Sumpah Damai leluhurmu membuat para pendatang Austronesia mempercayakan benih terbaik mereka!',
      },
    ],
    dialogues: [
      {
        speakerId: 'nini_selat',
        text: 'Mereka berkata manusia tak perlu lagi selalu mengejar buruan—biji ini bisa tumbuh menjadi lautan emas di lembah sungai kita.',
      },
      {
        speakerId: 'sari_kerang',
        text: 'Jika kita pelajari teknik tanam dan gerabah mereka, anak cucu kita akan memasuki zaman menetap yang sesungguhnya!',
      },
    ],
    choices: [
      {
        id: 'persaudaraan_austronesia_penuh',
        label: '[Warisan Sumpah Damai] Jalin Persaudaraan Penuh Austronesia',
        description: 'Berkat reputasi keramahtamahan sejak Zaman Es, rombongan ahli tanam langsung bergabung menetap!',
        requiresFlag: 'sumpah_damai_pengelana',
        requiresFlagLabel: 'Warisan Sumpah Damai (Pleistosen)',
        effectHint: '+3 Populasi · +18 Pengetahuan · +10 Tembikar · +12 Pangan Awet',
        effect: {
          populationDelta: 3,
          resources: { pengetahuan: 18, tembikar: 10, panganAwet: 12 },
          cohesionDelta: 8,
          addFlag: 'gerbang_austronesia',
          addTitle: 'Sahabat Austronesia',
          logSummary: 'Berkat Sumpah Damai leluhur, perintis Austronesia langsung menetap bersama suku dan membagikan benih serta gerabah.',
        },
      },
      {
        id: 'terima_benih_tukar',
        label: 'Tukar Benih Padi & Ilmu Kapak Persegi',
        description: 'Jamuan hangat di pesisir untuk mempelajari teknik bertani padi gogo dan pengasahan kapak persegi.',
        costText: '10 Pangan',
        costs: { panganAny: 10 },
        effectHint: '+16 Pengetahuan · +10 Pangan Segar · +6 Tembikar · Warisan "Gerbang Austronesia"',
        effect: {
          resources: { pengetahuan: 16, panganSegar: 10, tembikar: 6 },
          reputationAllDelta: 8,
          addFlag: 'gerbang_austronesia',
          logSummary: 'Jamuan di pesisir membuka gerbang ilmu padi gogo, kapak persegi, dan tembikar awal.',
        },
      },
      {
        id: 'amati_dan_kembangkan_mandiri',
        label: 'Amati Tekniknya & Kembangkan Secara Mandiri',
        description: 'Jaga kemandirian adat sambil meniru bentuk kapak persegi dan cara menyimpan biji.',
        effectHint: '+12 Pengetahuan · +12 Kayu · +8 Kohesi · Warisan "Jalan Mandiri"',
        effect: {
          resources: { pengetahuan: 12, kayu: 12 },
          cohesionDelta: 8,
          addFlag: 'jalan_mandiri_meso',
          logSummary: 'Para perajin meniru teknik kapak persegi secara mandiri sambil menjaga keutuhan adat lokal.',
        },
      },
    ],
  },

  // ===================== ERA 3: NEOLITIKUM =====================
  {
    id: 'neolitikum_1',
    era: 'NEOLITIKUM',
    actNumber: 1,
    title: 'Babak I · Panen Pertama & Sumpah Air Sungai',
    subtitle: 'Menata keadilan irigasi ketika desa menetap kian ramai',
    archaeologyTag: 'Revolusi Agraris · Neolitikum Nusantara',
    minTurnsInEra: 2,
    prologueLead:
      'Bulir padi gogo pertama menguning di lembah aluvial. Namun seiring bertambahnya keluarga, muncul perdebatan sengit mengenai siapa yang berhak mendapat aliran air sungai lebih dahulu.',
    dialogues: [
      {
        speakerId: 'ki_galur',
        text: 'Tanpa aturan adat, ladang di dekat sungai akan subur sendiri sementara keluarga di lereng kering kelaparan saat kemarau tiba.',
      },
      {
        speakerId: 'bima_subak',
        text: 'Mari kita buat saluran bersama yang dikelola musyawarah desa! Jika semua bergotong royong, air cukup untuk ladang maupun kandang ternak.',
      },
    ],
    choices: [
      {
        id: 'piagam_subak_awal',
        label: 'Sahkan Musyawarah Tata Air Bersama',
        description: 'Bangun aturan bagi air gotong royong dan sisihkan batu untuk saluran irigasi desa.',
        costText: '8 Batu',
        costs: { batu: 8 },
        effectHint: '+16 Pangan Segar · +12 Kohesi · +10 Pengetahuan · Warisan "Adat Subak"',
        effect: {
          resources: { panganSegar: 16, pengetahuan: 10 },
          cohesionDelta: 12,
          addFlag: 'adat_subak_bersama',
          addTitle: 'Perintis Subak Nusantara',
          logSummary: 'Musyawarah air bersama disahkan, mengakhiri sengketa ladang dan menguatkan gotong royong desa.',
        },
      },
      {
        id: 'prioritas_lumbung_pusat',
        label: 'Pusatkan Panen di Lumbung Adat Desa',
        description: 'Hasil ladang dikumpulkan terpusat lalu dibagikan merata saat musim paceklik.',
        effectHint: '+14 Pangan Awet · +10 Kayu · +6 Pengetahuan · Warisan "Lumbung Terpusat"',
        effect: {
          resources: { panganAwet: 14, kayu: 10, pengetahuan: 6 },
          cohesionDelta: 4,
          addFlag: 'lumbung_tuan_tanah',
          logSummary: 'Sistem lumbung terpusat mengisi cadangan pangan awet desa menghadapi musim kemarau.',
        },
      },
    ],
  },
  {
    id: 'neolitikum_2',
    era: 'NEOLITIKUM',
    actNumber: 2,
    title: 'Babak II · Gerabah Berpola & Kawanan Ternak',
    subtitle: 'Memilih keahlian unggulan desa agraris untuk dikenal lintas lembah',
    archaeologyTag: 'Tradisi Gerabah Kalumpang & Domestikasi',
    minTurnsInEra: 5,
    prologueLead:
      'Rumah panggung berjejer rapi di inti permukiman. Kini desa memiliki tenaga cukup untuk mengembangkan spesialisasi kerajinan atau peternakan besar.',
    memoryCallouts: [
      {
        flag: 'jaringan_garam_pantai',
        text: 'Kafilah garam dari era Mesolitikum telah menunggu tempayan gerabah sukumu untuk mengemas hasil laut mereka!',
      },
    ],
    dialogues: [
      {
        speakerId: 'ratri_gerabah',
        text: 'Tanah liat sungai kita halus sekali, {leader}. Jika kita buka sanggar tembikar berpola hias dan tenun kulit kayu, semua suku akan datang membawa logam dan rempah!',
      },
      {
        speakerId: 'bima_subak',
        text: 'Namun ternak yang terawat memberi daging, kulit, dan pupuk subur tanpa pernah bergantung pada suasana hati pedagang luar.',
      },
    ],
    choices: [
      {
        id: 'sanggar_gerabah_buni',
        label: 'Dirikan Gilda Perajin Tembikar & Tenun',
        description: 'Latih generasi muda mencetak gerabah hias bernilai barter tinggi.',
        costText: '10 Kayu',
        costs: { kayu: 10 },
        effectHint: '+14 Tembikar · +8 Kulit/Tenun · +10 Reputasi · Warisan "Gilda Buni"',
        effect: {
          resources: { tembikar: 14, kulitKain: 8, pengetahuan: 8 },
          reputationAllDelta: 10,
          addFlag: 'gilda_perajin_buni',
          logSummary: 'Gilda perajin menghasilkan gerabah hias yang langsung digemari keempat suku tetangga.',
        },
      },
      {
        id: 'ekspansi_kandang_ternak',
        label: 'Perluas Padang Gembala & Kandang Ternak',
        description: 'Prioritaskan kemandirian pangan, kesehatan keluarga, dan pasokan kulit untuk pakaian.',
        effectHint: '+18 Pangan Segar · +10 Kulit · +8 Kesehatan · Warisan "Lumbung Ternak"',
        effect: {
          resources: { panganSegar: 18, kulitKain: 10, pengetahuan: 6 },
          healthDelta: 8,
          addFlag: 'persekutuan_kandang',
          logSummary: 'Domestikasi ternak berkembang pesat, menjamin pasokan daging segar dan kesehatan warga.',
        },
      },
    ],
  },
  {
    id: 'neolitikum_3',
    era: 'NEOLITIKUM',
    actNumber: 3,
    title: 'Babak III · Kilau Bijih di Lereng Utara',
    subtitle: 'Penemuan urat timah dan tembaga pembuka Zaman Logam',
    archaeologyTag: 'Transisi Neolitikum → Perundagian (±1.500 SM)',
    minTurnsInEra: 8,
    prologueLead:
      'Para penambang di perbukitan batu utara menemukan bongkahan berat berkilau kemerahan yang meleleh saat jatuh ke bara tungku tembikar paling panas.',
    dialogues: [
      {
        speakerId: 'ratri_gerabah',
        text: 'Tungku gerabah kita sanggup melelehkan batu ajaib itu menjadi cairan berkilau! Jika dituang ke cetakan tanah liat, ia lebih keras daripada batu mana pun!',
      },
      {
        speakerId: 'ki_galur',
        text: 'Asap tungku logam membutuhkan kayu yang banyak. Kita harus berhati-hati agar hutan penyangga dan kesuburan lembah tidak rusak.',
      },
    ],
    choices: [
      {
        id: 'eksperimen_tungku_perunggu',
        label: 'Danai Uji Coba Peleburan Logam Awal',
        description: 'Kerahkan perajin dan batu cetak untuk merintis teknik cetak logam pertama.',
        costText: '12 Kayu · 10 Batu',
        costs: { kayu: 12, batu: 10 },
        effectHint: '+12 Bijih Logam · +18 Pengetahuan · Warisan "Perintis Perundagian"',
        effect: {
          resources: { bijihLogam: 12, pengetahuan: 18 },
          addFlag: 'pioneer_perundagian',
          logSummary: 'Percobaan tungku berhasil mencetak mata kapak logam pertama, membuka gerbang era Perundagian.',
        },
      },
      {
        id: 'keseimbangan_hutan_logam',
        label: 'Batasi Penebangan & Jaga Kesuburan Lembah',
        description: 'Kumpulkan bijih permukaan perlahan sambil memperkuat ketahanan pangan desa.',
        effectHint: '+6 Bijih Logam · +14 Pangan Awet · +12 Pengetahuan · +8 Kohesi',
        effect: {
          resources: { bijihLogam: 6, panganAwet: 14, pengetahuan: 12 },
          cohesionDelta: 8,
          addFlag: 'penjaga_kesuburan',
          logSummary: 'Suku mengambil bijih secara terukur tanpa mengorbankan rimba maupun ketahanan lumbung.',
        },
      },
    ],
  },

  // ===================== ERA 4: MEGALITIKUM =====================
  {
    id: 'megalitikum_1',
    era: 'MEGALITIKUM',
    actNumber: 1,
    title: 'Babak I · Nekara Perunggu & Sumpah Undagi',
    subtitle: 'Menentukan arah peradaban logam: industri perkakas atau keagungan spiritual',
    archaeologyTag: 'Zaman Perundagian · Budaya Dongson Nusantara',
    minTurnsInEra: 2,
    prologueLead:
      'Dentang palu logam menggema di desa. Untuk pertama kalinya, kaum ahli khusus—para Undagi—muncul sebagai pilar penting masyarakat.',
    memoryCallouts: [
      {
        flag: 'pioneer_perundagian',
        text: 'Cetakan tanah liat dari uji coba era Neolitikum membuat para Empu langsung menguasai cor perunggu!',
      },
    ],
    dialogues: [
      {
        speakerId: 'empu_wesi',
        text: 'Berikan kami cetakan dan bijih terbaik, {leader}. Dengan perkakas logam dan tempa besi, pertahanan desa serta hasil tambang kita akan tak tertandingi!',
      },
      {
        speakerId: 'resi_punden',
        text: 'Logam tanpa jiwa hanya melahirkan keserakahan. Tuanglah perunggu pertama menjadi Nekara upacara di atas Punden Berundak agar seluruh klan bersatu!',
      },
    ],
    choices: [
      {
        id: 'serikat_empu_undagi',
        label: 'Bentuk Serikat Empu & Bengkel Perkakas',
        description: 'Prioritaskan produksi logam, kapak corong, dan peralatan dagang bermutu tinggi.',
        costText: 'Tanpa biaya',
        effectHint: '+10 Bijih & Perunggu · +12 Pengetahuan · Warisan "Serikat Empu"',
        effect: {
          resources: { bijihLogam: 10, pengetahuan: 12 },
          addFlag: 'serikat_empu_nusantara',
          addTitle: 'Mahaguru Undagi',
          logSummary: 'Serikat Empu dibentuk, mempercepat produksi perunggu dan memperkaya pengetahuan teknik logam.',
        },
      },
      {
        id: 'cor_nekara_agung',
        label: 'Cor Nekara Perunggu Pemanggil Hujan',
        description: 'Resmikan upacara besar leluhur yang menggetarkan hati warga dan suku tetangga.',
        costText: '6 Bijih Logam',
        costs: { bijihLogam: 6 },
        effectHint: '+18 Kohesi · +16 Pengetahuan · +12 Reputasi Suku · Warisan "Nekara Suci"',
        effect: {
          resources: { pengetahuan: 16 },
          cohesionDelta: 18,
          reputationAllDelta: 12,
          addFlag: 'upacara_nekara_hujan',
          addTitle: 'Penjaga Nekara Leluhur',
          logSummary: 'Tabuhan Nekara Perunggu di pelataran desa mempersatukan seluruh warga dan memikat hormat suku sekutu.',
        },
      },
    ],
  },
  {
    id: 'megalitikum_2',
    era: 'MEGALITIKUM',
    actNumber: 2,
    title: 'Babak II · Layar Cadik Menembus Cakrawala',
    subtitle: 'Memilih poros kejayaan niaga: armada samudra atau pasar kafilah darat',
    archaeologyTag: 'Jejaring Bahari & Niaga Antar Pulau',
    minTurnsInEra: 5,
    prologueLead:
      'Angin monsun membawa berita tentang pulau-pulau rempah di timur dan bandar timah di barat. Pelabuhan dan pelataran barter kita mulai ramai dikunjungi.',
    memoryCallouts: [
      {
        flag: 'anak_selat',
        text: 'Darah pelaut Anak Selat sejak Mesolitikum membuat para mualim cadik berani mengarungi laut lepas!',
      },
    ],
    dialogues: [
      {
        speakerId: 'nakhoda_aruna',
        text: 'Perahu bercadik ganda kita siap membelah selat! Jika kita bangun armada laut, rempah, manik-manik, dan nama besar {tribe} akan menggema lintas samudra.',
      },
      {
        speakerId: 'empu_wesi',
        text: 'Laut penuh badai. Membangun pasar barter darat yang megah di pedalaman juga mendatangkan kekayaan yang lebih pasti.',
      },
    ],
    choices: [
      {
        id: 'armada_cadik_agung',
        label: 'Resmikan Armada Perahu Cadik Nusantara',
        description: 'Bekali para mualim dengan layar anyaman kuat dan peta bintang untuk ekspedisi maritim.',
        costText: '14 Kayu · 6 Garam',
        costs: { kayu: 14, garam: 6 },
        effectHint: '+16 Pengetahuan · +12 Garam · +12 Reputasi · Warisan "Armada Cadik"',
        effect: {
          resources: { pengetahuan: 16, garam: 12, panganAwet: 10 },
          reputationAllDelta: 12,
          addFlag: 'armada_niaga_cadik',
          addTitle: 'Laksamana Cadik',
          logSummary: 'Armada perahu cadik dilepas dari teluk selatan, membawa harum nama suku ke lintas selat.',
        },
      },
      {
        id: 'balai_kafilah_darat',
        label: 'Jadikan Desa Pusat Pasar Kafilah Darat',
        description: 'Undang pedagang pegunungan, rimba, dan lembah menetap di pekan niaga sukumu.',
        effectHint: '+12 Tembikar · +10 Batu · +10 Pangan Awet · +10 Kohesi · Warisan "Pasar Raya"',
        effect: {
          resources: { tembikar: 12, batu: 10, panganAwet: 10, pengetahuan: 10 },
          cohesionDelta: 10,
          addFlag: 'pasar_darat_raya',
          logSummary: 'Pelataran desa berkembang menjadi pusat pekan kafilah tempat barang pegunungan dan pesisir bertemu.',
        },
      },
    ],
  },
  {
    id: 'megalitikum_3',
    era: 'MEGALITIKUM',
    actNumber: 3,
    title: 'Babak III · Utusan Beraksara di Punden Batu',
    subtitle: 'Pertemuan tradisi megalitik Nusantara dengan huruf awal dari jalur dagang',
    archaeologyTag: 'Menjelang Proto-Sejarah (±200 M)',
    minTurnsInEra: 8,
    prologueLead:
      'Seorang musafir cendekia yang ikut menumpang kapal niaga mengagumi Punden Berundak sukumu. Ia menunjukkan lembaran daun lontar dan pahatan huruf yang mampu merekam nama raja hingga seribu tahun.',
    dialogues: [
      {
        speakerId: 'resi_punden',
        text: 'Selama empat generasi, kita menjaga nama {leader} hanya lewat ingatan lisan. Dengan huruf ini, kisah leluhur kita akan abadi di atas batu!',
      },
      {
        speakerId: 'nakhoda_aruna',
        text: 'Catatan tertulis juga membuat perjanjian dagang antar suku dan catatan pelayaran jauh lebih terpercaya.',
      },
    ],
    choices: [
      {
        id: 'pelajari_aksara_yupa',
        label: 'Dirikan Lingkar Pujangga & Pelajari Aksara',
        description: 'Kumpulkan para tetua muda untuk menyusun silsilah suku dan aturan adat tertulis pertama.',
        costText: '8 Tembikar',
        costs: { tembikar: 8 },
        effectHint: '+24 Pengetahuan · +10 Kohesi · Warisan "Pujangga Prasasti"',
        effect: {
          resources: { pengetahuan: 24 },
          cohesionDelta: 10,
          addFlag: 'pujangga_prasasti',
          logSummary: 'Lingkar pujangga pertama mulai menyalin silsilah dan hukum adat, mengantar suku ke gerbang sejarah tertulis.',
        },
      },
      {
        id: 'utamakan_kuta_megalit',
        label: 'Utamakan Benteng Batu & Kewaspadaan Wilayah',
        description: 'Pelajari aksara seperlunya sambil memusatkan batu dan logam untuk pertahanan klan.',
        effectHint: '+18 Batu · +8 Bijih Logam · +14 Pengetahuan · Warisan "Benteng Megalit"',
        effect: {
          resources: { batu: 18, bijihLogam: 8, pengetahuan: 14 },
          addFlag: 'benteng_megalit',
          logSummary: 'Suku memperkokoh stok batu dan logam pertahanan sambil mencatat intisari hukum adat.',
        },
      },
    ],
  },

  // ===================== ERA 5: KEDATUAN =====================
  {
    id: 'kedatuan_1',
    era: 'KEDATUAN',
    actNumber: 1,
    title: 'Babak I · Pahatan Prasasti Yupa Pertama',
    subtitle: 'Menentukan jati diri hukum dan semboyan Kedatuan Nusantara',
    archaeologyTag: 'Proto-Sejarah · Tradisi Yupa Kutai & Tarumanegara',
    minTurnsInEra: 2,
    prologueLead:
      'Tugu batu andesit setinggi dua tombak telah ditegakkan di alun-alun. Seluruh warga menunggu kalimat pertama yang akan dipahat sebagai piagam berdirinya Kedatuan {tribe}.',
    memoryCallouts: [
      {
        flag: 'pujangga_prasasti',
        text: 'Para juru tulis dari Lingkar Pujangga telah menyusun silsilah lengkap lima generasi sejak masa perintis!',
      },
      {
        flag: 'api_lestari',
        text: 'Bara suci yang tak pernah padam sejak Zaman Es menjadi lambang utama di puncak tugu Yupa.',
      },
    ],
    dialogues: [
      {
        speakerId: 'mpu_lontar',
        text: 'Tuliskanlah piagam persaudaraan lintas suku, {leader}. Kedatuan yang dihormati bukan yang ditakuti, melainkan yang menjadi tempat berlindung.',
      },
      {
        speakerId: 'senapati_kuta',
        text: 'Atau pahatlah titah kedaulatan yang tegas! Dengan Kuta benteng dan pasukan tertib, tak ada perompak maupun musuh berani mengganggu negeri kita.',
      },
    ],
    choices: [
      {
        id: 'piagam_persaudaraan_yupa',
        label: 'Pahat Piagam Persaudaraan Nusantara',
        description: 'Tetapkan kedatuan sebagai pelindung dagang damai, ilmu pengetahuan, dan kerukunan suku.',
        effectHint: '+20 Pengetahuan · +15 Reputasi Semua Suku · +12 Kohesi · Warisan "Piagam Damai"',
        effect: {
          resources: { pengetahuan: 20 },
          reputationAllDelta: 15,
          cohesionDelta: 12,
          addFlag: 'piagam_persaudaraan',
          logSummary: 'Prasasti Yupa pertama memahat Piagam Persaudaraan, disambut delegasi dari seluruh suku Nusantara.',
        },
      },
      {
        id: 'titah_kedaulatan_kuta',
        label: 'Pahat Titah Kedaulatan & Ketangguhan',
        description: 'Tegaskan wibawa benteng, perbekalan logam, dan disiplin penjaga wilayah.',
        effectHint: '+14 Bijih Logam · +16 Batu · +14 Pengetahuan · +10 Kohesi · Warisan "Kuta Berdaulat"',
        effect: {
          resources: { bijihLogam: 14, batu: 16, pengetahuan: 14 },
          cohesionDelta: 10,
          addFlag: 'titah_kedaulatan',
          logSummary: 'Tugu Yupa menegaskan kedaulatan Kuta dan kesiapan pertahanan Kedatuan di seluruh penjuru.',
        },
      },
    ],
  },
  {
    id: 'kedatuan_2',
    era: 'KEDATUAN',
    actNumber: 2,
    title: 'Babak II · Bayangan Perompak di Selat Niaga',
    subtitle: 'Ujian diplomasi dan kekuatan maritim bagi kedatuan muda',
    archaeologyTag: 'Keamanan Jalur Niaga Nusantara (350 M)',
    minTurnsInEra: 5,
    prologueLead:
      'Kafilah laut Suku Pesisir melapor bahwa perahu-perahu liar menghadang jalur selat selatan dan menuntut upeti garam serta logam.',
    memoryCallouts: [
      {
        flag: 'armada_niaga_cadik',
        text: 'Armada Cadik yang kamu resmikan di era Megalitikum siap berlayar kapan saja mempertahankan kehormatan selat!',
      },
    ],
    dialogues: [
      {
        speakerId: 'senapati_kuta',
        text: 'Jika kita diam, jalur barter akan lumpuh. Kerahkan perahu cadik bersenjata logam untuk mengusir mereka sekali dan selamanya!',
      },
      {
        speakerId: 'dyah_niaga',
        text: 'Atau kita tawarkan suaka bandar resmi—jika mereka menjadi pengawal pelabuhan dan membayar bea niaga, ancaman berubah menjadi sekutu.',
      },
    ],
    choices: [
      {
        id: 'patroli_cadik_selat',
        label: 'Gelar Patroli Armada Cadik Bersenjata',
        description: 'Tunjukkan ketegasan Kedatuan menjaga keamanan laut Nusantara.',
        costText: '8 Bijih Logam',
        costs: { bijihLogam: 8 },
        effectHint: '+18 Reputasi Suku · +12 Gading/Garam · +14 Kohesi',
        effect: {
          resources: { garam: 12, gading: 3, pengetahuan: 12 },
          reputationAllDelta: 18,
          cohesionDelta: 14,
          addFlag: 'patroli_selat_cadik',
          logSummary: 'Armada cadik Kedatuan membersihkan selat selatan, menjadikan pelabuhan aman bagi semua kafilah.',
        },
      },
      {
        id: 'perjanjian_bandar_terbuka',
        label: 'Rangkul Lewat Perjanjian Bandar Damai',
        description: 'Ubah kelompok pengembara laut menjadi pemandu pelabuhan berizin melalui piagam bea niaga.',
        costText: 'Tanpa biaya',
        effectHint: '+2 Populasi · +10 Tembikar · +10 Pengetahuan · +8 Reputasi',
        effect: {
          populationDelta: 2,
          resources: { tembikar: 10, pengetahuan: 10, garam: 6 },
          reputationAllDelta: 8,
          addFlag: 'pajak_pelabuhan_damai',
          logSummary: 'Perjanjian bandar damai merangkul para pelaut liar menjadi penjaga jalur dagang resmi.',
        },
      },
    ],
  },
  {
    id: 'kedatuan_3',
    era: 'KEDATUAN',
    actNumber: 3,
    title: 'Babak III · Sidang Agung Pewaris Sundaland',
    subtitle: 'Penobatan jati diri abadi peradaban sebelum puncak kejayaan Kedatuan',
    archaeologyTag: 'Puncak Kronik · 500 M',
    minTurnsInEra: 8,
    prologueLead:
      'Para utusan dari Suku Pesisir, Pegunungan, Lembah, dan Rimba berkumpul di pusat {tribe}. Lima generasi setelah api unggun pertama dinyalakan di Zaman Es, sejarah menanti gelar abadi Kedatuanmu.',
    dialogues: [
      {
        speakerId: 'mpu_lontar',
        text: 'Kitab lontar telah penuh mencatat setiap perjuangan—dari dinginnya Sundaland, banjir besar, panen padi pertama, hingga dentang perunggu.',
      },
      {
        speakerId: 'dyah_niaga',
        text: 'Kini tinggal satu langkah menuju kejayaan abadi: dirikan Pendopo Agung, tuntaskan pelayaran maritim, atau kukuhkan Lumbung Raya!',
      },
    ],
    choices: [
      {
        id: 'gelar_maharaja_budaya',
        label: 'Nobatkan Gelar "Mercusuar Budaya Nusantara"',
        description: 'Fokuskan sumber daya bagi pembangunan Pendopo Agung, ilmu, dan kemuliaan prasasti.',
        effectHint: '+20 Batu · +12 Bijih Logam · +25 Pengetahuan · Gelar "Maharaja Sundaland"',
        effect: {
          resources: { batu: 20, bijihLogam: 12, pengetahuan: 25 },
          cohesionDelta: 15,
          addFlag: 'mahkota_budaya',
          addTitle: 'Maharaja Sundaland',
          logSummary: 'Sidang Agung menobatkan Kedatuan sebagai Mercusuar Budaya Nusantara dengan gelar Maharaja Sundaland.',
        },
      },
      {
        id: 'gelar_nakhoda_agung',
        label: 'Nobatkan Gelar "Nakhoda Pemersatu Laut"',
        description: 'Kukuhkan persekutuan dagang semua suku dan kejayaan jalur pelayaran cadik.',
        effectHint: '+20 Reputasi Semua Suku · +16 Garam · +16 Pangan Awet · Gelar "Nakhoda Agung"',
        effect: {
          resources: { garam: 16, panganAwet: 16, pengetahuan: 18 },
          reputationAllDelta: 20,
          cohesionDelta: 12,
          addFlag: 'mahkota_maritim',
          addTitle: 'Nakhoda Agung Nusantara',
          logSummary: 'Seluruh suku sekutu mengikrarkan persekutuan bahari di bawah panji Nakhoda Agung Nusantara.',
        },
      },
      {
        id: 'gelar_lumbung_abadi',
        label: 'Nobatkan Gelar "Penjaga Lumbung Abadi"',
        description: 'Wujudkan kemakmuran pangan tertinggi, populasi besar, dan kesejahteraan rakyat.',
        effectHint: '+3 Populasi · +24 Pangan Awet · +14 Kesehatan · Gelar "Penjaga Lumbung Abadi"',
        effect: {
          populationDelta: 3,
          resources: { panganAwet: 24, herbal: 10, pengetahuan: 16 },
          healthDelta: 14,
          cohesionDelta: 14,
          addFlag: 'mahkota_lumbung',
          addTitle: 'Penjaga Lumbung Abadi',
          logSummary: 'Rakyat bersorak saat Sidang Agung mengukuhkan sumpah kemakmuran di bawah Penjaga Lumbung Abadi.',
        },
      },
    ],
  },
];

export const STORY_CHAPTER_MAP: Record<string, StoryChapterDef> = Object.fromEntries(
  STORY_CHAPTERS.map((ch) => [ch.id, ch])
);

export interface EraPrologScript {
  headline: string;
  body: string[];
  highlights: string[];
}

export const ERA_PROLOG_SCRIPTS: Record<EraId, EraPrologScript> = {
  PLEISTOSEN: {
    headline: 'Prolog · Bara di Tanah Dingin Sundaland',
    body: [
      'Dua puluh ribu tahun silam, Laut Jawa dan Selat Malaka belum ada. Daratan luas Sundaland menyatu dengan benua Asia di bawah embusan angin glasial dan kabut beku.',
      'Di sebuah dataran tinggi yang diapit sungai purba, perbukitan batu, dan teluk selatan, {leader} menyalakan api unggun pertama {tribe}. Dari titik kecil inilah hikayat lima zaman Nusantara bermula.',
    ],
    highlights: [
      'Zaman Besar I: Masa Berburu & Meramu (Babak 1–3)',
      'Jelajahi peta proporsional 24×24: permukiman, rimba, lembah sungai, bukit batu & teluk laut',
      'Selesaikan 3 Babak Hikayat & Ujian Zaman untuk membuka Era Mesolitikum',
    ],
  },
  MESOLITIKUM: {
    headline: 'Prolog · Gelombang Pasang & Bukit Kerang',
    body: [
      'Es di belahan bumi utara mulai mencair. Muka air laut naik perlahan menenggelamkan dataran rendah Sundaland dan melahirkan garis pantai Nusantara yang baru.',
      'Keturunan {tribe} tak lagi sekadar pengembara Zaman Es. Kini saatnya membangun jembatan bambu melintasi sungai, mengolah garam pesisir, dan menjemput angin perubahan dari lautan.',
    ],
    highlights: [
      'Banjir Sundaland berlangsung bertahap — amankan permukiman di dataran tinggi',
      'Buka Jembatan Bambu di atas Sungai & Tambak Garam di Pesisir',
      'Selesaikan 3 Babak Mesolitikum & Ujian Zaman menuju Revolusi Agraris',
    ],
  },
  NEOLITIKUM: {
    headline: 'Prolog · Revolusi Agraris & Rumah Panggung',
    body: [
      'Memasuki Zaman Besar II, kehidupan {tribe} berubah selamanya. Benih padi gogo, rumah panggung Austronesia, gerabah halus, dan kandang ternak menggantikan ketergantungan penuh pada perburuan.',
      'Di lembah aluvial dan lereng tanah vulkanik, gotong royong irigasi subak menjadi tulang punggung desa menetap yang semakin ramai.',
    ],
    highlights: [
      'Zaman Besar II: Masa Bercocok Tanam & Perundagian',
      'Bangun Ladang Padi, Kandang Ternak, Saluran Irigasi Subak & Rumah Panggung',
      'Selesaikan 3 Babak Neolitikum & Ujian Zaman untuk menyalakan Tungku Perundagian',
    ],
  },
  MEGALITIKUM: {
    headline: 'Prolog · Dentang Perunggu & Layar Cadik',
    body: [
      'Api tungku kini cukup panas untuk melelehkan timah dan tembaga menjadi perunggu berkilau. Kaum Undagi mencetak nekara sakral, sementara batu menhir ditegakkan di Punden Berundak.',
      'Di teluk selatan, Galangan Perahu Cadik siap meluncurkan ekspedisi lintas selat—membawa nama {tribe} dari Suwarnadwipa hingga Maluku Purba.',
    ],
    highlights: [
      'Buka Tungku Perundagian, Punden Berundak, Pasar Barter & Galangan Cadik',
      'Tempa besi dan jalankan ekspedisi maritim demi pusaka arkeologi Nusantara',
      'Selesaikan 3 Babak Megalitikum & Ujian Zaman menuju Proto-Sejarah Kedatuan',
    ],
  },
  KEDATUAN: {
    headline: 'Prolog · Pahat Yupa & Lahirnya Kedatuan',
    body: [
      'Memasuki Zaman Besar III, masa prasejarah berakhir. Aksara yang dipahat di tugu batu Yupa mengabadikan perjalanan panjang {tribe} sejak api pertama dinyalakan oleh {leader}.',
      'Bangun Balai Aksara, kukuhkan Benteng Kuta, dan tuntaskan salah satu jalur kejayaan agung: Pendopo Agung Kedatuan, Jejaring Maritim, atau Lumbung Nusantara!',
    ],
    highlights: [
      'Zaman Besar III: Masa Proto-Sejarah & Kedatuan (200 – 500 M)',
      'Buka Balai Aksara & Lontar, Benteng Kuta, serta Pendopo Agung Kedatuan',
      'Tuntaskan Sidang Agung Pewaris Sundaland & ukir Kartu Prasasti Kemenangan',
    ],
  },
};

export function interpolateStoryText(
  text: string,
  tribeName: string,
  leaderName: string
): string {
  return text.replace(/\{tribe\}/g, tribeName).replace(/\{leader\}/g, leaderName);
}
