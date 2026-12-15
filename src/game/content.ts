// Static catalogs for building level evolutions, archaeology sites, artifacts,
// customary law doctrines (Hukum Adat), outrigger expedition routes, and victory paths.

import { BUILDING_MAP } from './data';
import type {
  ArchaeologySiteDef,
  ArchaeologySiteId,
  ArtifactDef,
  ArtifactId,
  BuildingType,
  DoctrineDef,
  DoctrineId,
  ExpeditionRouteDef,
  ExpeditionRouteId,
  VictoryType,
} from './types';

export const BUILDING_LEVEL_NAMES: Record<BuildingType, [string, string, string]> = {
  api_unggun: ['Api Unggun', 'Perapian Batu', 'Bara Suci Desa'],
  abris_kulit: ['Abris Kulit', 'Balai Keluarga', 'Rumah Panjang Purba'],
  balai_tabib: ['Balai Tabib', 'Pondok Herbal', 'Padepokan Usada'],
  menara_pantau: ['Menara Pantau', 'Panggung Pengintai', 'Gardu Jaga Rimba'],
  pengasapan: ['Para-para Asap', 'Rumah Pengasapan', 'Sentra Salai & Garam'],
  pos_pemburu: ['Pos Pemburu', 'Pondok Pelacak', 'Balai Pemburu Agung'],
  kemah_penebang: ['Kemah Penebang', 'Balai Kayu & Bambu', 'Sentra Pertukangan'],
  jembatan_bambu: ['Titihan Bambu', 'Jembatan Bambu', 'Jembatan Kayu Ulin'],
  tambak_garam: ['Tambak Garam', 'Ladang Garam Pesisir', 'Bandar Garam Raya'],
  rumah_panggung: ['Rumah Panggung', 'Rumah Adat Ukiran', 'Rumah Tongkonan Agung'],
  lumbung_pangan: ['Lumbung Leuit', 'Lumbung Ganda', 'Gedong Leuit Raya'],
  ladang_padi: ['Ladang Padi Gogo', 'Sawah Berpematang', 'Sawah Terasering Subak'],
  kandang_ternak: ['Kandang Ternak', 'Lumbung Ternak', 'Padang Gembala Adat'],
  saluran_irigasi: ['Parit Irigasi', 'Saluran Subak', 'Bendung Tirta Agung'],
  bengkel_tembikar: ['Bengkel Tembikar', 'Tungku Gerabah Buni', 'Padepokan Keramik'],
  tambang_galian: ['Galian Batu', 'Tambang Undak', 'Lombong Bijih Raya'],
  punden_berundak: ['Punden Berundak', 'Mandala Batu Suci', 'Candi Undak Agung'],
  tungku_perundagian: ['Tungku Perundagian', 'Bengkel Perunggu', 'Pande Besi & Nekara'],
  pasar_barter: ['Pelataran Barter', 'Pasar Kafilah', 'Pekan Niaga Nusantara'],
  dermaga_barter: ['Dermaga Barter', 'Pelabuhan Cadik', 'Bandar Niaga Nusantara'],
  galangan_cadik: ['Galangan Cadik', 'Bengkel Perahu', 'Galangan Armada Agung'],
  benteng_kayu: ['Benteng Kayu', 'Palisade Batu', 'Kuta Pertahanan'],
  balai_aksara: ['Balai Aksara', 'Sanggar Lontar', 'Pustaka Kedatuan'],
  pendopo_kedatuan: ['Pendopo Kedatuan', 'Pendopo Agung', 'Keraton Sundaland'],
};

export function getBuildingDisplayName(type: BuildingType, level = 1): string {
  const tiers = BUILDING_LEVEL_NAMES[type];
  if (!tiers) return BUILDING_MAP[type]?.name ?? type;
  const idx = Math.max(0, Math.min(2, Math.round(level) - 1));
  return tiers[idx];
}

export const ARCHAEOLOGY_SITES: ArchaeologySiteDef[] = [
  {
    id: 'ceruk_maros',
    name: 'Ceruk Lukisan Maros',
    archaeologyTag: 'Leang-Leang · ±45.500 SM',
    description:
      'Dinding kapur tersembunyi dipenuhi cap tangan oker merah dan siluet babi rusa purba — salah satu karya seni tertua di dunia.',
    accentColor: '#E07A5F',
    immediateResources: { pengetahuan: 12 },
    grantsArtifact: 'lukisan_leang',
    passiveSummary: '+1 Ilmu/musim & membuka artefak Fragmen Cap Tangan Leang',
    preferredBiomes: ['tambang_batu', 'hutan_purba'],
  },
  {
    id: 'bukit_kerang',
    name: 'Bukit Kerang Kjokkenmoddinger',
    archaeologyTag: 'Tradisi Hoabinhian Sumatra',
    description:
      'Gundukan kulit kerang purba setinggi bukit kecil menyimpan resep pengasinan pesisir dan kapak genggam Sumatra yang masih utuh.',
    accentColor: '#38BDF8',
    immediateResources: { panganAwet: 10, garam: 8 },
    passiveSummary: '-8% pembusukan pangan segar setiap musim',
    preferredBiomes: ['tundra_es', 'padang_rumput', 'pesisir'],
  },
  {
    id: 'bangkai_stegodon',
    name: 'Lembah Fosil Stegodon',
    archaeologyTag: 'Tradisi Tulang Ngandong',
    description:
      'Sisa kawanan gajah purba yang membeku di ceruk lereng menghasilkan gading kokoh serta tulang panjang ideal untuk mata tombak.',
    accentColor: '#F5B553',
    immediateResources: { gading: 5, kulitKain: 8 },
    grantsArtifact: 'belati_ngandong',
    passiveSummary: '+1 Daya Senjata berburu & membuka artefak Belati Tulang Ngandong',
    preferredBiomes: ['tundra_es', 'padang_rumput', 'tambang_batu'],
  },
  {
    id: 'mata_air_belerang',
    name: 'Mata Air Belerang Purba',
    archaeologyTag: 'Sesar Vulkanik Cincin Api',
    description:
      'Kolam air hangat beraroma belerang dikelilingi rimpang obat dan damar bening yang dipercaya memulihkan tenaga pemburu terluka.',
    accentColor: '#34D399',
    immediateResources: { herbal: 8 },
    immediateHealth: 15,
    passiveSummary: '+2 Kesehatan warga setiap musim',
    preferredBiomes: ['tanah_vulkanik', 'hutan_purba'],
  },
];

export const ARCHAEOLOGY_SITE_MAP: Record<ArchaeologySiteId, ArchaeologySiteDef> = Object.fromEntries(
  ARCHAEOLOGY_SITES.map((s) => [s.id, s])
) as Record<ArchaeologySiteId, ArchaeologySiteDef>;

export const ARTIFACTS: ArtifactDef[] = [
  {
    id: 'lukisan_leang',
    name: 'Fragmen Cap Tangan Leang',
    eraLabel: 'Pleistosen Akhir',
    region: 'Maros-Pangkep, Sulawesi',
    sourceLabel: 'Situs Ceruk Lukisan Maros',
    description:
      'Salinan oker merah motif cap tangan dan satwa purba pada lempeng kapur, menjaga ingatan kolektif leluhur.',
    passiveSummary: '+1 Ilmu & +1 Kohesi setiap musim',
    accentColor: '#E07A5F',
  },
  {
    id: 'belati_ngandong',
    name: 'Belati Tulang Ngandong',
    eraLabel: 'Pleistosen–Mesolitikum',
    region: 'Lembah Bengawan Solo',
    sourceLabel: 'Situs Lembah Fosil Stegodon',
    description:
      'Ujung tulang rusa dan gading purba yang diasah simetris sebagai senjata jarak dekat sekaligus tanda keberanian.',
    passiveSummary: '+1 Daya Senjata berburu permanen',
    accentColor: '#F5B553',
  },
  {
    id: 'arca_pasemah',
    name: 'Arca Penunggang Pasemah',
    eraLabel: 'Megalitikum',
    region: 'Suwarnadwipa (Sumatra Selatan)',
    sourceLabel: 'Ekspedisi Suwarnadwipa',
    description:
      'Patung batu dinamis bergaya megalitik Sumatra menggambarkan prajurit membawa nekara di punggung gajah.',
    passiveSummary: '+4 Pertahanan desa permanen',
    accentColor: '#A78BFA',
  },
  {
    id: 'nekara_pejeng',
    name: 'Nekara Bulan Pejeng',
    eraLabel: 'Zaman Perundagian',
    region: 'Kepulauan Timur / Maluku Purba',
    sourceLabel: 'Ekspedisi Maluku Purba',
    description:
      'Genderang perunggu bertuah bermotif topeng matahari yang ditabuh dalam upacara pemanggilan hujan monsun.',
    passiveSummary: '+3 Kohesi sosial setiap musim',
    accentColor: '#FBBF24',
  },
  {
    id: 'manik_buni',
    name: 'Kalung Manik-manik Buni',
    eraLabel: 'Neolitikum–Proto-Sejarah',
    region: 'Lintas Laut Wallacea',
    sourceLabel: 'Ekspedisi Wallacea',
    description:
      'Untaian manik kaca dan batu akik berwarna biru laut yang menjadi simbol kepercayaan para nakhoda Nusantara.',
    passiveSummary: '+1 Reputasi tambahan tiap barter berbonus',
    accentColor: '#38BDF8',
  },
  {
    id: 'kapak_rote',
    name: 'Kapak Upacara Rote',
    eraLabel: 'Zaman Logam Awal',
    region: 'Nusa Tenggara Purba',
    sourceLabel: 'Ekspedisi Nusa Tenggara',
    description:
      'Kapak corong perunggu tipis berhias pola geometris halus — bukti puncak keahlian cetak setangkup Nusantara.',
    passiveSummary: '+2 Kayu/musim dari perkakas halus',
    accentColor: '#34D399',
  },
];

export const ARTIFACT_MAP: Record<ArtifactId, ArtifactDef> = Object.fromEntries(
  ARTIFACTS.map((a) => [a.id, a])
) as Record<ArtifactId, ArtifactDef>;

export const DOCTRINES: DoctrineDef[] = [
  // PLEISTOSEN
  {
    id: 'berburu_berkelanjutan',
    era: 'PLEISTOSEN',
    name: 'Pantangan Buru Musiman',
    subtitle: 'Menjaga keseimbangan kawanan purba',
    archaeologyRef: 'Etika Sasi & Kearifan Pemburu Nusantara',
    description:
      'Tetua menetapkan batas jumlah satwa yang diburu dan melarang mengejar induk muda agar kawanan tidak cepat liar.',
    benefits: ['+10% peluang sukses berburu', 'Kewaspadaan kawanan naik -10 lebih lambat'],
    accentColor: '#34D399',
  },
  {
    id: 'perburuan_akbar',
    era: 'PLEISTOSEN',
    name: 'Semangat Perburuan Akbar',
    subtitle: 'Panen daging & kulit maksimal',
    archaeologyRef: 'Tradisi Buru Kolektif Sangiran',
    description:
      'Seluruh pemburu dilatih mengepung megafauna secara agresif demi mengisi gudang cepat di puncak Zaman Es.',
    benefits: ['+35% hasil daging & kulit saat berburu'],
    tradeOff: '+8 kenaikan kewaspadaan kawanan & +5% risiko luka',
    accentColor: '#E07A5F',
  },

  // MESOLITIKUM
  {
    id: 'penjaga_pantai',
    era: 'MESOLITIKUM',
    name: 'Sumpah Penjaga Pantai',
    subtitle: 'Ekonomi pesisir & lumbung besar',
    archaeologyRef: 'Komunitas Kjokkenmoddinger Selat Malaka',
    description:
      'Warga diarahkan memaksimalkan tambak garam, pengasapan ikan, serta penyusunan gudang pangan bertingkat.',
    benefits: ['+2 Pangan Awet & +2 Garam di tiap Pengasapan', '+25% kapasitas simpan Lumbung Leuit'],
    accentColor: '#38BDF8',
  },
  {
    id: 'pemukim_rimba',
    era: 'MESOLITIKUM',
    name: 'Adat Pemukim Rimba',
    subtitle: 'Kehutanan kuat & konstruksi tangguh',
    archaeologyRef: 'Budaya Abris Sous Roche Pedalaman',
    description:
      'Memperkuat teknik tebang pilih dan ikatan rotan rumah adat agar tahan terjangan angin monsun serta badai.',
    benefits: ['+2 Kayu di tiap Kemah Penebang', '-30% kerusakan bangunan akibat badai'],
    accentColor: '#22C55E',
  },

  // NEOLITIKUM
  {
    id: 'huma_tebas_bakar',
    era: 'NEOLITIKUM',
    name: 'Ladang Huma Tebas-Bakar',
    subtitle: 'Surplus panen jangka pendek',
    archaeologyRef: 'Sistem Ladang Berpindah Austronesia',
    description:
      'Pembukaan lahan dengan abu bakaran mendongkrak panen padi gogo secara drastis, namun menguras unsur hara lebih cepat.',
    benefits: ['+35% hasil pangan dari Ladang Padi'],
    tradeOff: 'Kesuburan ladang non-sungai/vulkanik turun ekstra -4/musim',
    accentColor: '#F59E0B',
  },
  {
    id: 'subak_gotong_royong',
    era: 'NEOLITIKUM',
    name: 'Irigasi Subak Gotong Royong',
    subtitle: 'Pertanian lestari & tahan kemarau',
    archaeologyRef: 'Cikal Bakal Pengairan Adat Nusantara',
    description:
      'Saluran air dibagi merata lewat musyawarah warga, menjaga tanah tetap subur serta meredam dampak kemarau panjang.',
    benefits: [
      'Tanah Ladang Padi tidak kehilangan kesuburan',
      '+3 Kohesi setiap musim',
      'Efisiensi panen saat kemarau minimal 90%',
    ],
    accentColor: '#10B981',
  },

  // MEGALITIKUM
  {
    id: 'perserikatan_undagi',
    era: 'MEGALITIKUM',
    name: 'Perserikatan Undagi',
    subtitle: 'Unggul metalurgi & arsitektur',
    archaeologyRef: 'Gilda Perajin Logam Zaman Perundagian',
    description:
      'Para ahli cetak perunggu dan tukang batu saling berbagi cetakan, mempercepat produksi logam serta renovasi bangunan.',
    benefits: ['+2 Bijih & Perunggu di tiap Tungku Perundagian', '-20% biaya material peningkatan bangunan'],
    accentColor: '#F5B553',
  },
  {
    id: 'pemujaan_leluhur',
    era: 'MEGALITIKUM',
    name: 'Mandala Pemujaan Leluhur',
    subtitle: 'Spiritualitas, ilmu, dan wibawa',
    archaeologyRef: 'Tradisi Punden Gunung Padang & Pasemah',
    description:
      'Upacara berkala di Punden Berundak mempererat persatuan suku, menarik cendekiawan, dan menggentarkan ancaman luar.',
    benefits: ['+4 Kohesi & +3 Ilmu per Punden Berundak', '+4 Pertahanan desa permanen'],
    accentColor: '#A78BFA',
  },

  // KEDATUAN
  {
    id: 'konfederasi_maritim',
    era: 'KEDATUAN',
    name: 'Konfederasi Maritim',
    subtitle: 'Dominasi dagang & pelayaran cadik',
    archaeologyRef: 'Model Thalassokrasi Awal Nusantara',
    description:
      'Membuka rute dagang lebih padat bagi suku sekutu serta melengkapi perahu cadik dengan juru mudi bintang andal.',
    benefits: [
      '+1 kuota barter per musim',
      '-18% risiko badai ekspedisi perahu cadik',
      '+25% hasil muatan ekspedisi maritim',
    ],
    accentColor: '#38BDF8',
  },
  {
    id: 'kedatuan_agraris',
    era: 'KEDATUAN',
    name: 'Kedatuan Agraris Raya',
    subtitle: 'Metropolis padat & lumbung makmur',
    archaeologyRef: 'Kerajaan Agraris Lembah Nusantara',
    description:
      'Penataan permukiman terpusat dan lumbung raja memperluas daya tampung warga, panen padi, serta barisan penjaga.',
    benefits: ['+20% kapasitas hunian desa', '+25% hasil pangan dari Ladang Padi', '+6 Pertahanan desa'],
    accentColor: '#FBBF24',
  },
];

export const DOCTRINE_MAP: Record<DoctrineId, DoctrineDef> = Object.fromEntries(
  DOCTRINES.map((d) => [d.id, d])
) as Record<DoctrineId, DoctrineDef>;

export const EXPEDITION_ROUTES: ExpeditionRouteDef[] = [
  {
    id: 'suwarnadwipa',
    name: 'Selat Suwarnadwipa',
    region: 'Pesisir Timur Sumatra',
    description:
      'Pelayaran pendek melintasi perairan tenang menuju muara kaya bijih timah, damar hutan, dan pemukiman megalitik Pasemah.',
    crewRequired: 2,
    durationTurns: 2,
    baseRisk: 22,
    cost: { panganAwet: 8, garam: 3 },
    rewards: { bijihLogam: 7, herbal: 6, kayu: 10 },
    artifactReward: 'arca_pasemah',
    accentColor: '#A78BFA',
  },
  {
    id: 'wallacea',
    name: 'Lintas Laut Wallacea',
    region: 'Sulawesi & Selat Makassar',
    description:
      'Menyeberangi arus dalam Wallacea yang penuh misteri fauna endemik, batu obsidian, dan jalur manik-manik kuno.',
    crewRequired: 2,
    durationTurns: 3,
    baseRisk: 32,
    cost: { panganAwet: 10, garam: 4 },
    rewards: { batu: 12, gading: 4, pengetahuan: 14 },
    artifactReward: 'manik_buni',
    accentColor: '#38BDF8',
  },
  {
    id: 'maluku_purba',
    name: 'Kepulauan Maluku Purba',
    region: 'Laut Banda & Rempah Timur',
    description:
      'Ekspedisi bergengsi memburu jalur rempah purba dan bandar perunggu yang menyimpan kisah Nekara Bulan Pejeng.',
    crewRequired: 3,
    durationTurns: 3,
    baseRisk: 38,
    cost: { panganAwet: 12, garam: 5 },
    rewards: { panganAwet: 16, garam: 10, pengetahuan: 16 },
    artifactReward: 'nekara_pejeng',
    accentColor: '#FBBF24',
  },
  {
    id: 'nusa_tenggara',
    name: 'Busur Nusa Tenggara',
    region: 'Savana & Kepulauan Selatan',
    description:
      'Arung jauh menantang angin tenggara demi kain tenun ikat awal, cendana herbal, dan kapak upacara perunggu Rote.',
    crewRequired: 3,
    durationTurns: 4,
    baseRisk: 42,
    cost: { panganAwet: 14, garam: 5 },
    rewards: { kayu: 14, kulitKain: 10, herbal: 8, pengetahuan: 18 },
    artifactReward: 'kapak_rote',
    accentColor: '#34D399',
  },
];

export const EXPEDITION_ROUTE_MAP: Record<ExpeditionRouteId, ExpeditionRouteDef> = Object.fromEntries(
  EXPEDITION_ROUTES.map((r) => [r.id, r])
) as Record<ExpeditionRouteId, ExpeditionRouteDef>;

export const VICTORY_META: Record<
  VictoryType,
  { title: string; subtitle: string; epilogue: string; accentColor: string }
> = {
  MONUMEN: {
    title: 'Kejayaan Monumen Budaya',
    subtitle: 'Pusat Peradaban & Warisan Leluhur',
    epilogue:
      'Pendopo Agung Kedatuan dan Punden Berundak berdiri megah bersama deretan pusaka arkeologi. Prasasti Yupa mencatat namamu sebagai mercusuar kebudayaan Nusantara.',
    accentColor: '#F5B553',
  },
  MARITIM: {
    title: 'Kejayaan Jejaring Maritim',
    subtitle: 'Nakhoda Pemersatu Laut Nusantara',
    epilogue:
      'Perahu cadik berpanji sukumu mengarungi selat demi selat pasca Banjir Sundaland. Seluruh suku tetangga bersekutu di bawah panji persahabatan dan niaga bahari.',
    accentColor: '#38BDF8',
  },
  LUMBUNG: {
    title: 'Kejayaan Lumbung Nusantara',
    subtitle: 'Negeri Makmur Gemah Ripah',
    epilogue:
      'Lumbung leuit melimpah pangan awet, penduduk tumbuh pesat, dan kohesi adat terjaga kokoh selama lima musim berturut-turut tanpa tergoyahkan badai maupun kemarau.',
    accentColor: '#34D399',
  },
};
