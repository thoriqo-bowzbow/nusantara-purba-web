import React, { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Clock,
  Cloud,
  CloudUpload,
  Download,
  Flame,
  LogIn,
  LogOut,
  Play,
  RefreshCw,
  RotateCcw,
  Sunrise,
  Trash2,
  Upload,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { CLOUD_SAVE_SLOTS, type CloudSaveRecord, type CloudSaveSlotId } from '../game/cloudSave';
import { CLAN_MAP, CLAN_PRESETS, ERA_MAP } from '../game/data';
import { createNewGame, formatYear } from '../game/engine';
import { ClanId, Difficulty, GameState, TimeMode, TribeIdentity } from '../game/types';
import { ClanEmblem } from './ClanEmblem';
import { IsometricCanvas } from './IsometricCanvas';

interface TitleScreenProps {
  savedGame: GameState | null;
  authReady: boolean;
  user: User | null;
  authBusy: boolean;
  cloudLoading: boolean;
  cloudSaves: CloudSaveRecord[];
  activeSlotId: CloudSaveSlotId;
  cloudError: string | null;
  onSelectCloudSlot: (slotId: CloudSaveSlotId) => void;
  onSignInGoogle: () => Promise<boolean>;
  onSignOut: () => Promise<void>;
  onRefreshCloud: () => Promise<void>;
  onLoadCloudSave: (record: CloudSaveRecord) => void;
  onDeleteCloudSave: (slotId: CloudSaveSlotId) => Promise<{ ok: boolean; error?: string }>;
  onUploadLocalToCloud: (slotId: CloudSaveSlotId) => Promise<{ ok: boolean; message: string }>;
  onStartNew: (
    difficulty: Difficulty,
    identity: TribeIdentity,
    enableTutorial: boolean,
    timeMode: TimeMode,
    slotId: CloudSaveSlotId
  ) => void;
  onContinue: () => void;
  onExportSave: () => void;
  onImportSave: (jsonText: string) => { ok: boolean; message: string };
  onDeleteSave: () => void;
}

const DIFFICULTIES: Array<{ id: Difficulty; label: string; desc: string }> = [
  {
    id: 'PENGEMBARA',
    label: 'Pengembara',
    desc: 'Stok awal longgar & konsumsi ringan.',
  },
  {
    id: 'BERTAHAN',
    label: 'Bertahan Hidup',
    desc: 'Tantangan cuaca, pangan & barter seimbang.',
  },
  {
    id: 'REALISTIS',
    label: 'Realistis Purba',
    desc: 'Cadangan tipis & alam purba sangat keras.',
  },
];

const TIME_MODES: Array<{ id: TimeMode; label: string; desc: string }> = [
  {
    id: 'TURN_BASED',
    label: 'Mode Per Musim (Santai)',
    desc: 'Waktu hanya berganti ke musim berikutnya saat kamu klik Lanjut Musim. Bebas berpikir tanpa terburu-buru.',
  },
  {
    id: 'REAL_TIME',
    label: 'Mode Real-Time (Otomatis)',
    desc: 'Siklus Pagi → Siang → Sore → Malam berjalan otomatis dengan kontrol Jeda / 1× / 2×.',
  },
];

function slotLabel(slotId: CloudSaveSlotId): string {
  if (slotId === 'slot-1') return 'Slot 1';
  if (slotId === 'slot-2') return 'Slot 2';
  return 'Slot 3';
}

function formatUpdatedAt(ms: number): string {
  if (!ms) return 'Baru disimpan';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return 'Tersimpan';
  }
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  savedGame,
  authReady,
  user,
  authBusy,
  cloudLoading,
  cloudSaves,
  activeSlotId,
  cloudError,
  onSelectCloudSlot,
  onSignInGoogle,
  onSignOut,
  onRefreshCloud,
  onLoadCloudSave,
  onDeleteCloudSave,
  onUploadLocalToCloud,
  onStartNew,
  onContinue,
  onExportSave,
  onImportSave,
  onDeleteSave,
}) => {
  const [selectedClanId, setSelectedClanId] = useState<ClanId>('sangiran');
  const [tribeName, setTribeName] = useState(CLAN_PRESETS[0].defaultTribeName);
  const [leaderName, setLeaderName] = useState(CLAN_PRESETS[0].defaultLeaderName);
  const [difficulty, setDifficulty] = useState<Difficulty>('BERTAHAN');
  const [timeMode, setTimeMode] = useState<TimeMode>('TURN_BASED');
  const [enableTutorial, setEnableTutorial] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmCloudDeleteSlot, setConfirmCloudDeleteSlot] = useState<CloudSaveSlotId | null>(null);
  const [cloudActionBusy, setCloudActionBusy] = useState(false);
  const [backupNotice, setBackupNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const cloudSaveMap = useMemo(() => {
    const map = new Map<CloudSaveSlotId, CloudSaveRecord>();
    for (const rec of cloudSaves) {
      map.set(rec.slotId, rec);
    }
    return map;
  }, [cloudSaves]);

  const selectedClan = CLAN_MAP[selectedClanId];
  const backdropWorld = useMemo(() => {
    const world = createNewGame('BERTAHAN');
    return { ...world, tiles: world.tiles.map((t) => ({ ...t, explored: true })) };
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 512 * 1024) {
      setBackupNotice({ ok: false, text: 'Ukuran file terlalu besar (maksimal 512 KB).' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const res = onImportSave(content);
      setBackupNotice({ ok: res.ok, text: res.message });
      setConfirmDelete(false);
    };
    reader.onerror = () => {
      setBackupNotice({ ok: false, text: 'Gagal membaca file save dari perangkat.' });
    };
    reader.readAsText(file);
  };

  const handleSelectClan = (id: ClanId) => {
    const prevClan = CLAN_MAP[selectedClanId];
    const nextClan = CLAN_MAP[id];
    setSelectedClanId(id);
    // Update default names only if user hasn't customized them away from previous preset
    if (tribeName === prevClan.defaultTribeName || !tribeName.trim()) {
      setTribeName(nextClan.defaultTribeName);
    }
    if (leaderName === prevClan.defaultLeaderName || !leaderName.trim()) {
      setLeaderName(nextClan.defaultLeaderName);
    }
  };

  const handleStart = () => {
    onStartNew(
      difficulty,
      {
        tribeName: tribeName.trim() || selectedClan.defaultTribeName,
        leaderName: leaderName.trim() || selectedClan.defaultLeaderName,
        clanId: selectedClan.id,
        bannerColor: selectedClan.bannerColor,
      },
      enableTutorial,
      timeMode,
      activeSlotId
    );
  };

  return (
    <div className="relative w-full h-[100dvh] overflow-y-auto flex items-start sm:items-center justify-center p-3 sm:p-6 pb-safe">
      {/* Live Animated Isometric Pixel Backdrop */}
      <div className="fixed inset-0 pointer-events-none">
        <IsometricCanvas
          state={backdropWorld}
          selectedTile={null}
          placingBuilding={null}
          feedbacks={[]}
          onSelectTile={() => {}}
          onPlaceBuilding={() => {}}
          onCancelPlace={() => {}}
          interactive={false}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0D1114]/94 via-[#121619]/75 to-[#0D1114]/84" />
      </div>

      {/* Focal Identity & Start Card */}
      <main className="relative z-10 w-full max-w-3xl bg-[#181E22]/96 border border-[#2F3A42] rounded-xl p-4 sm:p-8 shadow-2xl space-y-5 my-2 sm:my-auto">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs text-[#F5B553] font-medium">
            <Flame className="w-4 h-4 shrink-0" />
            <span>Simulator Peradaban Prasejarah Nusantara · 2D Pixel Isometrik</span>
          </div>
          <h1 className="font-pixel text-2xl sm:text-3xl text-white leading-tight [text-wrap:balance]">
            Nusantara Purba: Kronik Sundaland
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-2xl">
            Bentuk identitas sukumu dan pimpin perjuangan manusia purba dari Zaman Es Sundaland hingga berdirinya Kerajaan Nusantara pertama.
          </p>
        </div>

        {/* Step 1: Choose Clan / Totem Identity */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-200">1. Pilih Klan & Totem Leluhur</span>
            <span className="text-slate-400">{selectedClan.totemName}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {CLAN_PRESETS.map((clan) => {
              const active = clan.id === selectedClanId;
              return (
                <button
                  key={clan.id}
                  onClick={() => handleSelectClan(clan.id)}
                  className={`text-left p-3 rounded-lg border transition-colors flex items-start gap-3 cursor-pointer ${
                    active
                      ? 'bg-[#252F36] border-[#D98A2B]'
                      : 'bg-[#13181B] border-[#29333A] hover:border-[#3E4C56]'
                  }`}
                >
                  <ClanEmblem clanId={clan.id} color={clan.bannerColor} size={36} className="mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white">{clan.name}</span>
                      <span className="text-[11px] text-slate-400 truncate">{clan.traitTitle}</span>
                    </div>
                    <div className="text-[11px] text-emerald-400 font-medium mt-0.5">
                      {clan.traitSummary}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1 leading-snug line-clamp-2">
                      {clan.lore}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Tribe Name & Leader Name + Difficulty */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="tribe-name" className="block text-xs font-medium text-slate-300">
              Nama Suku / Desa
            </label>
            <input
              id="tribe-name"
              type="text"
              maxLength={24}
              value={tribeName}
              onChange={(e) => setTribeName(e.target.value)}
              placeholder={selectedClan.defaultTribeName}
              className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm bg-[#12171A] border border-[#2F3B43] focus:border-[#D98A2B] focus:outline-none rounded-md text-white placeholder:text-slate-500"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="leader-name" className="block text-xs font-medium text-slate-300">
              Nama Tetua / Pemimpin
            </label>
            <input
              id="leader-name"
              type="text"
              maxLength={24}
              value={leaderName}
              onChange={(e) => setLeaderName(e.target.value)}
              placeholder={selectedClan.defaultLeaderName}
              className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm bg-[#12171A] border border-[#2F3B43] focus:border-[#D98A2B] focus:outline-none rounded-md text-white placeholder:text-slate-500"
            />
          </div>
        </div>

        {/* Difficulty, Time Mode & Interactive Tutorial Toggle */}
        <div className="space-y-3">
          <div className="text-xs font-semibold text-slate-200">2. Gaya Waktu, Tantangan & Panduan</div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {TIME_MODES.map((m) => {
              const active = timeMode === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => setTimeMode(m.id)}
                  className={`text-left p-2.5 rounded-lg border transition-colors cursor-pointer flex items-start gap-2.5 ${
                    active
                      ? 'bg-[#263037] border-[#D98A2B]'
                      : 'bg-[#13181B] border-[#29333A] hover:border-[#3E4C56]'
                  }`}
                >
                  {m.id === 'TURN_BASED' ? (
                    <Sunrise className={`w-4 h-4 mt-0.5 shrink-0 ${active ? 'text-[#F5B553]' : 'text-slate-400'}`} />
                  ) : (
                    <Clock className={`w-4 h-4 mt-0.5 shrink-0 ${active ? 'text-[#F5B553]' : 'text-slate-400'}`} />
                  )}
                  <div className="min-w-0">
                    <div className={`text-xs font-semibold ${active ? 'text-[#F5B553]' : 'text-slate-100'}`}>
                      {m.label}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">{m.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {DIFFICULTIES.map((d) => {
              const active = difficulty === d.id;
              return (
                <button
                  key={d.id}
                  onClick={() => setDifficulty(d.id)}
                  className={`text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#263037] border-[#D98A2B]'
                      : 'bg-[#13181B] border-[#29333A] hover:border-[#3E4C56]'
                  }`}
                >
                  <div className={`text-xs font-semibold ${active ? 'text-[#F5B553]' : 'text-slate-100'}`}>
                    {d.label}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">{d.desc}</p>
                </button>
              );
            })}
          </div>

          <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer pt-0.5 select-none">
            <input
              type="checkbox"
              checked={enableTutorial}
              onChange={(e) => setEnableTutorial(e.target.checked)}
              className="w-4 h-4 accent-[#D98A2B] rounded"
            />
            <BookOpen className="w-3.5 h-3.5 text-[#F5B553] shrink-0" />
            <span>
              Aktifkan <strong>Panduan Interaktif</strong> di awal permainan (dipandu langkah demi langkah mengikuti progresmu)
            </span>
          </label>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 pt-1">
          <button
            onClick={handleStart}
            className="flex-1 min-h-[48px] flex items-center justify-center gap-2 px-4 sm:px-5 py-3 text-sm font-semibold bg-[#D98A2B] hover:bg-[#E59B3E] text-[#121619] rounded-md transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4 shrink-0" />
            <span className="truncate">
              Mulai Peradaban {tribeName.trim() || selectedClan.defaultTribeName}
              {user ? ` (${slotLabel(activeSlotId)})` : ''}
            </span>
          </button>

          {savedGame && savedGame.phase === 'PLAYING' && (
            <button
              onClick={onContinue}
              className="flex-1 min-h-[48px] flex items-center justify-center gap-2 px-4 sm:px-5 py-3 text-xs sm:text-sm font-semibold bg-[#242D33] hover:bg-[#2F3B43] border border-[#3C4B55] text-slate-100 rounded-md transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 text-[#F5B553] shrink-0" />
              <span className="truncate">
                Lanjutkan Lokal: {savedGame.identity?.tribeName ?? 'Kronik'} ({ERA_MAP[savedGame.era].name})
              </span>
            </button>
          )}
        </div>

        {/* Persistent Cloud Save (Firebase Firestore) */}
        <section className="pt-3 border-t border-[#2A343B] space-y-3" aria-label="Penyimpanan Cloud Permanen">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Cloud className={`w-4 h-4 shrink-0 ${user ? 'text-emerald-400' : 'text-[#F5B553]'}`} />
              <div>
                <div className="text-xs font-semibold text-slate-100">
                  Database Cloud Permanen (Firestore)
                </div>
                <p className="text-[11px] text-slate-400">
                  {user
                    ? `Masuk sebagai ${user.displayName || 'Pemain Nusantara'} · Progres tersimpan otomatis & lintas perangkat.`
                    : 'Masuk dengan Google agar progres tersimpan permanen di cloud (3 slot) dan tidak hilang saat refresh atau pindah perangkat.'}
                </p>
              </div>
            </div>

            {!authReady ? (
              <span className="text-[11px] text-slate-400">Menghubungkan...</span>
            ) : !user ? (
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void onSignInGoogle()}
                className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-[#1E2E28] hover:bg-[#253C34] disabled:opacity-60 border border-emerald-500/60 text-emerald-100 rounded-md transition-colors cursor-pointer shrink-0"
              >
                <LogIn className="w-3.5 h-3.5 text-emerald-400" />
                <span>{authBusy ? 'Membuka Google...' : 'Masuk dengan Google'}</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={cloudLoading}
                  onClick={() => void onRefreshCloud()}
                  title="Segarkan daftar simpanan cloud"
                  className="min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium bg-[#13181B] hover:bg-[#1E262B] disabled:opacity-50 border border-[#2F3A42] text-slate-200 rounded-md transition-colors cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-emerald-400 ${cloudLoading ? 'animate-spin' : ''}`} />
                  <span>Segarkan</span>
                </button>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void onSignOut()}
                  className="min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium bg-[#13181B] hover:bg-[#2C1719] disabled:opacity-50 border border-[#2F3A42] text-slate-300 hover:text-rose-200 rounded-md transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Keluar</span>
                </button>
              </div>
            )}
          </div>

          {cloudError && (
            <div className="text-[11px] px-3 py-1.5 rounded-md border bg-[#2C1719]/80 border-rose-500/40 text-rose-200">
              {cloudError}
            </div>
          )}

          {user && (
            <div className="space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {CLOUD_SAVE_SLOTS.map((slotId) => {
                  const rec = cloudSaveMap.get(slotId);
                  const isSelected = activeSlotId === slotId;
                  const confirmingDel = confirmCloudDeleteSlot === slotId;
                  return (
                    <div
                      key={slotId}
                      className={`p-2.5 rounded-lg border transition-colors flex flex-col justify-between gap-2 ${
                        isSelected
                          ? 'bg-[#222B31] border-[#D98A2B]'
                          : 'bg-[#13181B] border-[#29333A]'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <button
                            type="button"
                            onClick={() => onSelectCloudSlot(slotId)}
                            className={`text-[11px] font-semibold cursor-pointer ${
                              isSelected ? 'text-[#F5B553]' : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            {slotLabel(slotId)} {isSelected ? '· Aktif' : ''}
                          </button>
                          {rec && (
                            <span className="text-[10px] font-mono text-slate-400">
                              {formatUpdatedAt(rec.updatedAtMs)}
                            </span>
                          )}
                        </div>

                        {rec ? (
                          <div className="flex items-start gap-2 pt-0.5">
                            <ClanEmblem
                              clanId={rec.clanId}
                              color={CLAN_MAP[rec.clanId].bannerColor}
                              size={26}
                              className="mt-0.5 shrink-0"
                            />
                            <div className="min-w-0 leading-tight">
                              <div className="text-xs font-semibold text-white truncate">
                                {rec.tribeName}
                              </div>
                              <div className="text-[11px] text-[#F5B553] truncate">
                                {ERA_MAP[rec.era].name}
                              </div>
                              <div className="text-[10px] font-mono text-slate-400">
                                Musim {rec.turn} · {formatYear(rec.yearNumeric)} · {rec.population} warga
                              </div>
                            </div>
                          </div>
                        ) : (
                          <p className="text-[11px] text-slate-500 py-1">
                            Slot kosong · Pilih lalu mulai peradaban baru atau unggah save lokal.
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 pt-1">
                        {rec ? (
                          <>
                            <button
                              type="button"
                              onClick={() => onLoadCloudSave(rec)}
                              className="flex-1 min-h-[34px] inline-flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-semibold bg-[#D98A2B] hover:bg-[#E59B3E] text-[#121619] rounded transition-colors cursor-pointer"
                            >
                              <Play className="w-3 h-3" />
                              <span>Lanjutkan</span>
                            </button>
                            {!confirmingDel ? (
                              <button
                                type="button"
                                onClick={() => setConfirmCloudDeleteSlot(slotId)}
                                aria-label={`Hapus ${slotLabel(slotId)}`}
                                className="min-h-[34px] px-2 py-1 text-[11px] bg-[#181F24] hover:bg-[#2C1719] border border-[#2F3A42] hover:border-rose-500/50 text-slate-400 hover:text-rose-200 rounded transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={cloudActionBusy}
                                onClick={async () => {
                                  setCloudActionBusy(true);
                                  const res = await onDeleteCloudSave(slotId);
                                  setCloudActionBusy(false);
                                  setConfirmCloudDeleteSlot(null);
                                  setBackupNotice({
                                    ok: res.ok,
                                    text: res.ok
                                      ? `${slotLabel(slotId)} berhasil dihapus dari Cloud.`
                                      : res.error ?? 'Gagal menghapus slot cloud.',
                                  });
                                }}
                                className="min-h-[34px] px-2 py-1 text-[10px] font-semibold bg-[#D14949] hover:bg-[#E05A5A] text-white rounded transition-colors cursor-pointer"
                              >
                                Hapus?
                              </button>
                            )}
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onSelectCloudSlot(slotId)}
                            className={`w-full min-h-[34px] px-2 py-1 text-[11px] font-medium rounded border transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#2B363E] border-[#D98A2B]/70 text-[#F5B553]'
                                : 'bg-[#181F24] hover:bg-[#202930] border-[#2E3840] text-slate-300'
                            }`}
                          >
                            {isSelected ? 'Target Slot Baru' : 'Pilih Slot Ini'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {savedGame && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-md bg-[#13181B] border border-[#28333A] text-[11px]">
                  <span className="text-slate-300">
                    Ada save lokal <strong className="text-white">{savedGame.identity.tribeName}</strong> (Musim {savedGame.turn}). Ingin simpan permanen ke <strong className="text-[#F5B553]">{slotLabel(activeSlotId)}</strong>?
                  </span>
                  <button
                    type="button"
                    disabled={cloudActionBusy}
                    onClick={async () => {
                      setCloudActionBusy(true);
                      const res = await onUploadLocalToCloud(activeSlotId);
                      setCloudActionBusy(false);
                      setBackupNotice({ ok: res.ok, text: res.message });
                    }}
                    className="min-h-[32px] inline-flex items-center gap-1.5 px-2.5 py-1 font-semibold bg-[#1E2E28] hover:bg-[#273E35] disabled:opacity-50 border border-emerald-500/60 text-emerald-100 rounded transition-colors cursor-pointer"
                  >
                    <CloudUpload className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{cloudActionBusy ? 'Mengunggah...' : `Unggah ke ${slotLabel(activeSlotId)}`}</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Local Save Backup Controls */}
        <div className="pt-3 border-t border-[#2A343B] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-slate-400">
              Cadangan Save Lokal (Browser)
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium bg-[#13181B] hover:bg-[#1E262B] border border-[#2F3A42] text-slate-200 rounded-md transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-[#F5B553]" />
                <span>Impor JSON</span>
              </button>

              {savedGame && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onExportSave();
                      setBackupNotice({ ok: true, text: 'File cadangan save (.json) berhasil diunduh.' });
                    }}
                    className="min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium bg-[#13181B] hover:bg-[#1E262B] border border-[#2F3A42] text-slate-200 rounded-md transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Ekspor JSON</span>
                  </button>

                  {!confirmDelete ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium bg-[#13181B] hover:bg-[#2C1719] border border-[#2F3A42] hover:border-rose-500/50 text-slate-300 hover:text-rose-200 rounded-md transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus Save</span>
                    </button>
                  ) : (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteSave();
                          setConfirmDelete(false);
                          setBackupNotice({ ok: true, text: 'Data save lokal telah dihapus.' });
                        }}
                        className="min-h-[34px] px-2.5 py-1.5 text-[11px] font-semibold bg-[#D14949] hover:bg-[#E05A5A] text-white rounded-md transition-colors cursor-pointer"
                      >
                        Yakin Hapus?
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="min-h-[34px] px-2 py-1.5 text-[11px] font-medium bg-[#1E262B] hover:bg-[#29333A] text-slate-200 rounded-md transition-colors cursor-pointer"
                      >
                        Batal
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {backupNotice && (
            <div
              className={`text-[11px] px-3 py-1.5 rounded-md border ${
                backupNotice.ok
                  ? 'bg-[#14281F]/80 border-emerald-500/40 text-emerald-200'
                  : 'bg-[#2C1719]/80 border-rose-500/40 text-rose-200'
              }`}
            >
              {backupNotice.text}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
