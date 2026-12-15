// Technology prerequisites, research progression, and era advancement.

import { BUILDINGS, ERA_MAP, TECH_MAP } from '../data';
import type {
  BuildingType,
  ChronicleEntry,
  EraId,
  GameState,
} from '../types';
import { FLOOD_COUNTDOWN_TURNS, formatYear, nextId } from './core';
import { buildEpilogCutscene, canAdvanceFromEra } from './story';

export function canResearchTech(state: GameState, techId: string): { ok: boolean; reason?: string } {
  const tech = TECH_MAP[techId];
  if (!tech) return { ok: false, reason: 'Teknologi tidak ditemukan.' };
  if (state.unlockedTechs.includes(techId)) return { ok: false, reason: 'Sudah dikuasai.' };
  for (const pre of tech.prerequisites) {
    if (!state.unlockedTechs.includes(pre)) {
      return { ok: false, reason: `Perlu menguasai ${TECH_MAP[pre]?.name ?? pre} lebih dulu.` };
    }
  }
  if (tech.advancesToEra && ERA_MAP[tech.advancesToEra].order > ERA_MAP[state.era].order) {
    const trialCheck = canAdvanceFromEra(state, state.era);
    if (!trialCheck.ok) {
      return { ok: false, reason: trialCheck.reason };
    }
  }
  if (state.resources.pengetahuan < tech.cost) {
    return { ok: false, reason: `Butuh ${tech.cost} Pengetahuan (tersedia ${state.resources.pengetahuan}).` };
  }
  return { ok: true };
}

export function researchTech(
  state: GameState,
  techId: string
): { state: GameState; eraAdvanced?: EraId; unlockedBuildings?: BuildingType[]; error?: string } {
  const check = canResearchTech(state, techId);
  if (!check.ok) return { state, error: check.reason };

  const tech = TECH_MAP[techId];
  const newResources = { ...state.resources, pengetahuan: state.resources.pengetahuan - tech.cost };
  const newUnlocked = [...state.unlockedTechs, techId];
  const freshlyUnlockedBuildings = BUILDINGS.filter(
    (b) =>
      b.requiredTech === techId ||
      (tech.unlocksBuildings?.includes(b.type) &&
        (!b.requiredTech || newUnlocked.includes(b.requiredTech)))
  ).map((b) => b.type);
  const nextNewlyUnlockedBuildings = Array.from(
    new Set([...(state.newlyUnlockedBuildings ?? []), ...freshlyUnlockedBuildings])
  );
  let newEra = state.era;
  let floodCountdown = state.floodCountdown;
  let floodStage = state.floodStage;
  let activeEvent = state.activeEvent;
  let newYear = state.yearNumeric;
  let newSeason = state.season;
  let newWeather = state.weather;
  let newForecast = state.weatherForecast;
  let nextStory = state.story;

  const logs: ChronicleEntry[] = [
    {
      id: nextId('log'),
      turn: state.turn,
      yearLabel: formatYear(state.yearNumeric),
      era: state.era,
      category: 'ERA',
      text: `Menguasai teknologi ${tech.name} (${tech.archaeologyTerm}).`,
    },
  ];

  let eraAdvanced: EraId | undefined;
  if (tech.advancesToEra && ERA_MAP[tech.advancesToEra].order > ERA_MAP[state.era].order) {
    const previousEra = state.era;
    newEra = tech.advancesToEra;
    eraAdvanced = newEra;

    if (newEra === 'MESOLITIKUM') {
      newYear = Math.max(newYear, -10800);
      newSeason = 'TRANSISI_CAIR';
      newWeather = 'HUJAN_MONSUN';
      newForecast = 'CERAH_TROPIS';
      if (!state.sundalandFlooded && floodCountdown === null) {
        floodCountdown = FLOOD_COUNTDOWN_TURNS;
        floodStage = 0;
        const atRisk = state.tiles.filter((t) => t.floodRisk && Boolean(t.building)).length;
        activeEvent = {
          id: 'peringatan_banjir_sundaland',
          title: 'Pertanda Pasang Besar Sundaland!',
          archaeologyTag: 'Mencairnya Paparan Es (~11.000 SM)',
          description: `Es kutub mulai mencair drastis dan air laut merayap naik dari segala penjuru! Para tetua memperkirakan Banjir Besar Sundaland akan menenggelamkan dataran rendah dalam ${FLOOD_COUNTDOWN_TURNS} hari lewat tiga gelombang pasang. Aktifkan overlay Banjir di peta dan bongkar atau relokasi bangunan berisiko tinggi sebelum tenggelam.${atRisk > 0 ? ` Saat ini ada ${atRisk} bangunan di zona rawan banjir!` : ''}`,
          severity: 'WARNING',
          options: [
            {
              id: 'evakuasi_cepat',
              label: 'Siapkan relokasi ke dataran tinggi',
              description: 'Kumpulkan kayu & batu cadangan agar warga siap membangun ulang di tempat aman.',
              effectHint: '+10 Kayu · +6 Batu · +6 Kohesi Sosial',
            },
            {
              id: 'tanggul_darurat',
              label: 'Amankan lumbung & catat batas pasang',
              description: 'Fokus mengawetkan cadangan pangan dan mempelajari pola naik-turunnya air laut.',
              effectHint: '+8 Pangan Awet · +6 Garam · +6 Pengetahuan',
            },
          ],
        };
        logs.unshift({
          id: nextId('log'),
          turn: state.turn,
          yearLabel: formatYear(newYear),
          era: newEra,
          category: 'CUACA',
          text: `PERINGATAN: Air laut mulai naik! Banjir Besar Sundaland diprediksi mencapai puncak dalam ${FLOOD_COUNTDOWN_TURNS} hari.`,
        });
      }
    } else if (newEra === 'NEOLITIKUM') {
      newYear = Math.max(newYear, -4200);
      newSeason = 'MONSUN_BARAT';
      newWeather = 'CERAH_TROPIS';
      newForecast = 'HUJAN_MONSUN';
      activeEvent = {
        id: 'revolusi_neolitikum',
        title: 'Revolusi Agraris Nusantara',
        archaeologyTag: 'Era Neolitikum · Pelayaran Austronesia',
        description:
          'Desamu resmi memasuki era bercocok tanam! Penguasaan Kapak Persegi dan benih Padi Gogo memungkinkan komunitasmu berhenti bergantung sepenuhnya pada hasil buruan liar. Jangan lupa menetapkan Hukum Adat era Neolitikum.',
        severity: 'MILESTONE',
        options: [
          {
            id: 'rayakan_panen',
            label: 'Sebarkan benih dan ajarkan teknik bertani',
            description: 'Mendorong semangat gotong royong di seluruh pemukiman.',
            effectHint: '+12 Pangan Awet · +10 Kohesi · +1 Populasi',
          },
        ],
      };
    } else if (newEra === 'MEGALITIKUM') {
      newYear = Math.max(newYear, -1400);
      activeEvent = {
        id: 'era_perundagian',
        title: 'Fajar Perundagian & Tradisi Megalitikum',
        archaeologyTag: 'Zaman Logam · Budaya Dongson Nusantara',
        description:
          'Api tungku kini cukup panas untuk melebur bijih timah dan tembaga menjadi perunggu! Para undagi mulai mencetak nekara, kapak corong, dan merancang Punden Berundak.',
        severity: 'MILESTONE',
        options: [
          {
            id: 'hadiah_undagi',
            label: 'Cetak peralatan perunggu pertama',
            description: 'Bekali desa dengan logam awal dan bagikan kabar ke suku tetangga.',
            effectHint: '+8 Bijih & Perunggu · +8 Reputasi semua suku',
          },
        ],
      };
    } else if (newEra === 'KEDATUAN') {
      newYear = Math.max(newYear, 280);
      activeEvent = {
        id: 'fajar_kedatuan',
        title: 'Aksara Yupa & Fajar Kerajaan Nusantara',
        archaeologyTag: 'Proto-Sejarah · Kutai & Tarumanegara',
        description:
          'Prasasti batu mulai mengabadikan silsilah dan hukum adat desamu! Suku-suku tetangga memandang wilayahmu sebagai pusat peradaban. Raih kejayaan lewat jalur Monumen Budaya, Jejaring Maritim, atau Lumbung Nusantara.',
        severity: 'MILESTONE',
        options: [
          {
            id: 'pahat_yupa',
            label: 'Pahat Prasasti Yupa Pertama',
            description: 'Tetapkan pusat kekuasaan adat dan sambut utusan dagang Nusantara.',
            effectHint: '+15 Kohesi · +15 Pengetahuan · +10 Reputasi Suku',
          },
        ],
      };
    }

    nextStory = {
      ...state.story,
      eraEnteredTurn: state.turn,
      activeChapterId: null,
      pendingCutscene: buildEpilogCutscene(
        { ...state, yearNumeric: newYear, unlockedTechs: newUnlocked },
        previousEra,
        newEra
      ),
      queuedPrologEra: newEra,
    };

    logs.unshift({
      id: nextId('log'),
      turn: state.turn,
      yearLabel: formatYear(newYear),
      era: newEra,
      category: 'ERA',
      text: `MEMASUKI ZAMAN BARU: ${ERA_MAP[newEra].name} (${ERA_MAP[newEra].archaeologyLabel})!`,
    });
  }

  return {
    state: {
      ...state,
      era: newEra,
      yearNumeric: newYear,
      season: newSeason,
      weather: newWeather,
      weatherForecast: newForecast,
      floodCountdown,
      floodStage,
      resources: newResources,
      unlockedTechs: newUnlocked,
      newlyUnlockedBuildings: nextNewlyUnlockedBuildings,
      activeEvent,
      story: nextStory,
      chronicle: [...logs, ...state.chronicle].slice(0, 60),
    },
    eraAdvanced,
    unlockedBuildings: freshlyUnlockedBuildings,
  };
}
