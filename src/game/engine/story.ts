// Long-Story ("Hikayat Panjang Nusantara") engine:
// Era Trials (Ujian Zaman), 3-act serialized chapter triggers, cross-era memory choices,
// Prolog/Epilog cutscene generation, and council lineage hydration.

import { ERA_MAP } from '../data';
import {
  COUNCIL_MEMBERS,
  ERA_PROLOG_SCRIPTS,
  ERA_TO_GRAND_EPOCH,
  STORY_CHAPTER_MAP,
  STORY_CHAPTERS,
  interpolateStoryText,
} from '../storyData';
import type {
  BuildingType,
  CouncilMemberDef,
  EraId,
  EraTrialCriterion,
  EraTrialStatus,
  EventCostKey,
  GameState,
  ResourceKey,
  StoryChapterDef,
  StoryChoiceDef,
  StoryCutscene,
  StoryState,
  TribeIdentity,
} from '../types';
import { formatYear, getEffectiveLaborMax, nextId } from './core';
import { getStorageCapacity } from './village';

export function buildPrologCutscene(era: EraId, identity: TribeIdentity): StoryCutscene {
  const script = ERA_PROLOG_SCRIPTS[era];
  const eraDef = ERA_MAP[era];
  return {
    type: 'PROLOG',
    era,
    epochId: ERA_TO_GRAND_EPOCH[era],
    headline: script.headline,
    periodLabel: `${eraDef.name} · ${eraDef.periodRange}`,
    body: script.body.map((p) => interpolateStoryText(p, identity.tribeName, identity.leaderName)),
    highlights: script.highlights,
  };
}

export function buildEpilogCutscene(
  state: GameState,
  completedEra: EraId,
  nextEra: EraId
): StoryCutscene {
  const oldEraDef = ERA_MAP[completedEra];
  const nextEraDef = ERA_MAP[nextEra];
  const eraEntries = state.story.entries.filter((e) => e.era === completedEra);
  const eraTitle =
    state.story.titles.length > 0 ? state.story.titles[state.story.titles.length - 1] : undefined;

  const summaryParagraphs: string[] = [
    `Berakhir sudah lembaran ${oldEraDef.name} (${oldEraDef.periodRange}). Di bawah panji ${state.identity.tribeName}, ${state.population} jiwa kini berdiri siap melangkah menuju ${nextEraDef.name}.`,
    eraEntries.length > 0
      ? `Keputusan besar yang tercatat dalam Kitab Hikayat: ${eraEntries
          .map((e) => `${e.title.replace(/^Babak [I]+ · /, '')} (${e.choiceLabel})`)
          .join('; ')}.`
      : `Seluruh ujian ${oldEraDef.name} telah dilampaui dengan keteguhan adat dan kerja sama warga.`,
  ];

  const highlights: string[] = [
    `Musim terlewati hingga kini: ${state.turn} musim (${formatYear(state.yearNumeric)})`,
    `Puncak populasi: ${state.stats.peakPopulation} jiwa · Bangunan berdiri: ${state.tiles.filter((t) => t.building).length}`,
    `Teknologi dikuasai: ${state.unlockedTechs.length} · Babak Hikayat selesai: ${state.story.completedChapters.length}/15`,
  ];

  return {
    type: 'EPILOG',
    era: completedEra,
    nextEra,
    epochId: ERA_TO_GRAND_EPOCH[completedEra],
    headline: `Epilog Warisan · ${oldEraDef.name}`,
    periodLabel: `${oldEraDef.archaeologyLabel} → ${nextEraDef.name}`,
    body: summaryParagraphs,
    highlights,
    earnedTitle: eraTitle,
  };
}

export function createInitialStoryState(identity: TribeIdentity): StoryState {
  return {
    eraEnteredTurn: 1,
    activeChapterId: null,
    completedChapters: [],
    legacyFlags: [],
    titles: [],
    entries: [],
    pendingCutscene: buildPrologCutscene('PLEISTOSEN', identity),
    queuedPrologEra: null,
  };
}

export function getEraChapters(era: EraId): StoryChapterDef[] {
  return STORY_CHAPTERS.filter((ch) => ch.era === era).sort((a, b) => a.actNumber - b.actNumber);
}

export function getEraCouncilWithLineage(
  identity: TribeIdentity,
  era: EraId
): CouncilMemberDef[] {
  return COUNCIL_MEMBERS.filter((m) => m.era === era).map((m) => ({
    ...m,
    lineageTemplate: interpolateStoryText(m.lineageTemplate, identity.tribeName, identity.leaderName),
    bio: interpolateStoryText(m.bio, identity.tribeName, identity.leaderName),
  }));
}

function countBuildings(state: GameState, types: BuildingType[]): number {
  let count = 0;
  for (const tile of state.tiles) {
    if (tile.building && types.includes(tile.building.type)) count += 1;
  }
  return count;
}

export function evaluateEraTrial(state: GameState, targetEra: EraId = state.era): EraTrialStatus {
  const chapters = getEraChapters(targetEra);
  const completedInEra = chapters.filter((ch) => state.story.completedChapters.includes(ch.id)).length;
  const totalBuildings = state.tiles.filter((t) => t.building).length;
  const totalExplored = state.tiles.filter((t) => t.explored).length;

  let title = '';
  let subtitle = '';
  let criteria: EraTrialCriterion[] = [];

  if (targetEra === 'PLEISTOSEN') {
    title = 'Ujian Zaman Es Sundaland';
    subtitle = 'Syarat memasuki Era Mesolitikum (Kapak Sumatra)';
    const huntsOrExplore = state.stats.huntsWon >= 2 || totalExplored >= 95;
    criteria = [
      {
        id: 'pleistosen_story',
        label: 'Tuntaskan 3 Babak Hikayat Pleistosen',
        done: completedInEra >= 3,
        detail: `${completedInEra}/3 babak`,
      },
      {
        id: 'pleistosen_village',
        label: 'Bangun permukiman awal (min. 5 bangunan berdiri)',
        done: totalBuildings >= 5,
        detail: `${totalBuildings}/5 bangunan`,
      },
      {
        id: 'pleistosen_hunt',
        label: 'Menangkan min. 2 perburuan ATAU jelajahi 95 petak peta',
        done: huntsOrExplore,
        detail: `${state.stats.huntsWon}/2 buru · ${totalExplored}/95 petak`,
      },
    ];
  } else if (targetEra === 'MESOLITIKUM') {
    title = 'Ujian Zaman Batu Madya';
    subtitle = 'Syarat memasuki Era Neolitikum (Kapak Persegi & Padi Gogo)';
    const mesoInfra = countBuildings(state, ['pengasapan', 'tambang_galian', 'jembatan_bambu', 'tambak_garam']);
    criteria = [
      {
        id: 'meso_story',
        label: 'Tuntaskan 3 Babak Hikayat Mesolitikum',
        done: completedInEra >= 3,
        detail: `${completedInEra}/3 babak`,
      },
      {
        id: 'meso_infra',
        label: 'Dirikan min. 2 fasilitas Mesolitikum (Pengasapan/Galian/Jembatan/Tambak)',
        done: mesoInfra >= 2,
        detail: `${mesoInfra}/2 fasilitas`,
      },
      {
        id: 'meso_pop_barter',
        label: 'Capai populasi ≥ 9 jiwa & min. 1 kali barter suku',
        done: state.population >= 9 && state.stats.bartersCompleted >= 1,
        detail: `${state.population}/9 jiwa · ${state.stats.bartersCompleted}/1 barter`,
      },
    ];
  } else if (targetEra === 'NEOLITIKUM') {
    title = 'Ujian Revolusi Agraris';
    subtitle = 'Syarat memasuki Era Megalitikum & Perundagian';
    const neoFarms = countBuildings(state, ['ladang_padi', 'kandang_ternak', 'saluran_irigasi']);
    const neoCivic = countBuildings(state, ['rumah_panggung', 'lumbung_pangan', 'bengkel_tembikar']);
    criteria = [
      {
        id: 'neo_story',
        label: 'Tuntaskan 3 Babak Hikayat Neolitikum',
        done: completedInEra >= 3,
        detail: `${completedInEra}/3 babak`,
      },
      {
        id: 'neo_farms',
        label: 'Bangun min. 2 unit Pangan Agraris (Ladang/Ternak/Irigasi)',
        done: neoFarms >= 2,
        detail: `${neoFarms}/2 unit`,
      },
      {
        id: 'neo_civic',
        label: 'Bangun min. 2 unit Permukiman (Rumah Panggung/Leuit/Tembikar) & Pop ≥ 12',
        done: neoCivic >= 2 && state.population >= 12,
        detail: `${neoCivic}/2 unit · ${state.population}/12 jiwa`,
      },
    ];
  } else if (targetEra === 'MEGALITIKUM') {
    title = 'Ujian Perundagian & Bahari';
    subtitle = 'Syarat memasuki Era Awal Kerajaan Nusantara (Aksara Yupa)';
    const megaCore = countBuildings(state, [
      'tungku_perundagian',
      'punden_berundak',
      'dermaga_barter',
      'pasar_barter',
      'galangan_cadik',
    ]);
    criteria = [
      {
        id: 'mega_story',
        label: 'Tuntaskan 3 Babak Hikayat Megalitikum',
        done: completedInEra >= 3,
        detail: `${completedInEra}/3 babak`,
      },
      {
        id: 'mega_buildings',
        label: 'Dirikan min. 3 mahakarya Megalitikum (Tungku/Punden/Dermaga/Pasar/Galangan)',
        done: megaCore >= 3,
        detail: `${megaCore}/3 bangunan`,
      },
      {
        id: 'mega_reach',
        label: 'Tuntaskan min. 1 ekspedisi cadik ATAU kuasai 2 artefak arkeologi',
        done: state.expeditionsCompleted >= 1 || state.unlockedArtifacts.length >= 2,
        detail: `${state.expeditionsCompleted}/1 ekspedisi · ${state.unlockedArtifacts.length}/2 artefak`,
      },
    ];
  } else {
    title = 'Ujian Kedatuan Nusantara';
    subtitle = 'Syarat puncak peradaban menuju Kejayaan Agung';
    const kedatuanCore = countBuildings(state, ['benteng_kayu', 'balai_aksara', 'pendopo_kedatuan']);
    criteria = [
      {
        id: 'kedatuan_story',
        label: 'Tuntaskan 3 Babak Hikayat Kedatuan',
        done: completedInEra >= 3,
        detail: `${completedInEra}/3 babak`,
      },
      {
        id: 'kedatuan_civic',
        label: 'Dirikan min. 2 bangunan Kedatuan (Benteng/Balai Aksara/Pendopo)',
        done: kedatuanCore >= 2,
        detail: `${kedatuanCore}/2 bangunan`,
      },
      {
        id: 'kedatuan_pop',
        label: 'Capai populasi ≥ 16 jiwa & Kohesi Sosial ≥ 70%',
        done: state.population >= 16 && state.cohesion >= 70,
        detail: `${state.population}/16 jiwa · ${Math.round(state.cohesion)}%/70%`,
      },
    ];
  }

  const completedCount = criteria.filter((c) => c.done).length;
  return {
    era: targetEra,
    title,
    subtitle,
    passed: completedCount === criteria.length,
    completedCount,
    totalCount: criteria.length,
    criteria,
  };
}

export function canAdvanceFromEra(state: GameState, currentEra: EraId = state.era): {
  ok: boolean;
  reason?: string;
  trial: EraTrialStatus;
} {
  const trial = evaluateEraTrial(state, currentEra);
  if (trial.passed) return { ok: true, trial };
  const remaining = trial.criteria.filter((c) => !c.done);
  return {
    ok: false,
    reason: `Selesaikan ${trial.title} (${trial.completedCount}/${trial.totalCount}): ${remaining[0].label}.`,
    trial,
  };
}

export function getNextPendingChapter(state: GameState): StoryChapterDef | null {
  if (state.story.activeChapterId) {
    return STORY_CHAPTER_MAP[state.story.activeChapterId] ?? null;
  }
  const eraChapters = getEraChapters(state.era);
  const turnsInEra = Math.max(0, state.turn - state.story.eraEnteredTurn) + 1;

  for (const chapter of eraChapters) {
    if (state.story.completedChapters.includes(chapter.id)) continue;
    // Enforce sequential act progression within the era
    if (turnsInEra >= chapter.minTurnsInEra) {
      return chapter;
    }
    return null;
  }
  return null;
}

export function maybeTriggerStoryChapter(state: GameState): StoryChapterDef | null {
  if (state.story.activeChapterId || state.story.pendingCutscene || state.activeEvent) {
    return null;
  }
  const nextChapter = getNextPendingChapter(state);
  if (!nextChapter) return null;
  return nextChapter;
}

export function canAffordStoryChoice(state: GameState, choice: StoryChoiceDef): boolean {
  if (choice.requiresFlag && !state.story.legacyFlags.includes(choice.requiresFlag)) {
    return false;
  }
  if (!choice.costs) return true;
  for (const [k, rawVal] of Object.entries(choice.costs)) {
    const val = rawVal ?? 0;
    if (val <= 0) continue;
    const key = k as EventCostKey;
    if (key === 'panganAny') {
      if (state.resources.panganSegar + state.resources.panganAwet < val) return false;
    } else if (state.resources[key] < val) {
      return false;
    }
  }
  return true;
}

export function resolveStoryChapter(
  state: GameState,
  choiceId: string
): { state: GameState; message: string } {
  const chapterId = state.story.activeChapterId;
  if (!chapterId) {
    return { state, message: 'Tidak ada babak hikayat aktif saat ini.' };
  }
  const chapter = STORY_CHAPTER_MAP[chapterId];
  if (!chapter) {
    return {
      state: { ...state, story: { ...state.story, activeChapterId: null } },
      message: 'Babak hikayat tidak ditemukan.',
    };
  }
  const choice = chapter.choices.find((c) => c.id === choiceId);
  if (!choice) {
    return { state, message: 'Pilihan hikayat tidak valid.' };
  }
  if (!canAffordStoryChoice(state, choice)) {
    return { state, message: 'Syarat atau sumber daya belum mencukupi untuk keputusan ini.' };
  }

  const nextResources = { ...state.resources };
  const cap = getStorageCapacity(state.tiles, state);

  // Deduct costs
  if (choice.costs) {
    for (const [k, rawVal] of Object.entries(choice.costs)) {
      let need = rawVal ?? 0;
      if (need <= 0) continue;
      const key = k as EventCostKey;
      if (key === 'panganAny') {
        const takeFresh = Math.min(nextResources.panganSegar, need);
        nextResources.panganSegar -= takeFresh;
        need -= takeFresh;
        if (need > 0) {
          nextResources.panganAwet = Math.max(0, nextResources.panganAwet - need);
        }
      } else {
        nextResources[key] = Math.max(0, nextResources[key] - need);
      }
    }
  }

  // Apply resource rewards
  if (choice.effect.resources) {
    for (const [k, rawVal] of Object.entries(choice.effect.resources)) {
      const val = rawVal ?? 0;
      const key = k as ResourceKey;
      if (key === 'pengetahuan') {
        nextResources.pengetahuan = Math.max(0, nextResources.pengetahuan + val);
      } else {
        nextResources[key] = Math.min(cap, Math.max(0, nextResources[key] + val));
      }
    }
  }

  const nextPop = Math.max(1, state.population + (choice.effect.populationDelta ?? 0));
  const nextInjured = Math.max(
    0,
    Math.min(nextPop - 1, state.injuredCount + (choice.effect.injuredDelta ?? 0))
  );
  const nextLaborMax = getEffectiveLaborMax(nextPop, nextInjured, state.activeExpeditions);
  const nextHealth = Math.max(0, Math.min(100, state.health + (choice.effect.healthDelta ?? 0)));
  const nextWarmth = Math.max(0, Math.min(100, state.warmth + (choice.effect.warmthDelta ?? 0)));
  const nextCohesion = Math.max(0, Math.min(100, state.cohesion + (choice.effect.cohesionDelta ?? 0)));

  const nextTribes =
    choice.effect.reputationAllDelta && choice.effect.reputationAllDelta !== 0
      ? state.tribes.map((t) => ({
          ...t,
          reputation: Math.max(-100, Math.min(100, t.reputation + (choice.effect.reputationAllDelta ?? 0))),
        }))
      : state.tribes;

  const nextCompleted = state.story.completedChapters.includes(chapter.id)
    ? state.story.completedChapters
    : [...state.story.completedChapters, chapter.id];

  const nextFlags =
    choice.effect.addFlag && !state.story.legacyFlags.includes(choice.effect.addFlag)
      ? [...state.story.legacyFlags, choice.effect.addFlag]
      : state.story.legacyFlags;

  const nextTitles =
    choice.effect.addTitle && !state.story.titles.includes(choice.effect.addTitle)
      ? [...state.story.titles, choice.effect.addTitle]
      : state.story.titles;

  const summaryText = interpolateStoryText(
    choice.effect.logSummary,
    state.identity.tribeName,
    state.identity.leaderName
  );

  const storyEntry = {
    id: nextId('hikayat'),
    chapterId: chapter.id,
    era: chapter.era,
    actNumber: chapter.actNumber,
    turn: state.turn,
    yearLabel: formatYear(state.yearNumeric),
    title: chapter.title,
    choiceLabel: choice.label,
    summary: summaryText,
    legacyFlag: choice.effect.addFlag,
  };

  const nextChronicle = [
    {
      id: nextId('log'),
      turn: state.turn,
      yearLabel: formatYear(state.yearNumeric),
      era: state.era,
      category: 'HIKAYAT' as const,
      text: `${chapter.title}: ${summaryText}`,
    },
    ...state.chronicle,
  ].slice(0, 60);

  return {
    state: {
      ...state,
      resources: nextResources,
      population: nextPop,
      injuredCount: nextInjured,
      laborMax: nextLaborMax,
      laborAvailable: Math.min(nextLaborMax, state.laborAvailable + Math.max(0, choice.effect.populationDelta ?? 0)),
      health: nextHealth,
      warmth: nextWarmth,
      cohesion: nextCohesion,
      tribes: nextTribes,
      chronicle: nextChronicle,
      stats: {
        ...state.stats,
        peakPopulation: Math.max(state.stats.peakPopulation, nextPop),
      },
      story: {
        ...state.story,
        activeChapterId: null,
        completedChapters: nextCompleted,
        legacyFlags: nextFlags,
        titles: nextTitles,
        entries: [storyEntry, ...state.story.entries].slice(0, 30),
      },
    },
    message: summaryText,
  };
}

export function dismissStoryCutscene(state: GameState): GameState {
  const current = state.story.pendingCutscene;
  if (!current) return state;

  if (current.type === 'EPILOG' && state.story.queuedPrologEra) {
    const nextProlog = buildPrologCutscene(state.story.queuedPrologEra, state.identity);
    return {
      ...state,
      story: {
        ...state.story,
        pendingCutscene: nextProlog,
        queuedPrologEra: null,
      },
    };
  }

  return {
    ...state,
    story: {
      ...state.story,
      pendingCutscene: null,
      queuedPrologEra: null,
    },
  };
}
