import React, { useMemo, useState } from 'react';
import {
  AudioLines,
  Check,
  Film,
  Loader2,
  Mic,
  Music2,
  Play,
  Plus,
  Search,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { formatShortTime } from '../data/presets';
import {
  AudioTrackState,
  Locale,
  SfxCategoryId,
  TimelineSfxEvent,
} from '../types/editor';
import {
  SFX_CATEGORIES,
  SFX_LIBRARY,
  SfxLibraryItem,
  previewLibrarySfx,
} from '../utils/sfxLibrary';
import {
  VOICEOVER_PERSONAS,
  generateGeminiVoiceover,
} from '../utils/geminiTts';

type AudioSheetTab = 'music' | 'sfx' | 'voiceover' | 'studio';

interface AudioBottomSheetProps {
  open: boolean;
  initialTab?: AudioSheetTab;
  locale: Locale;
  currentTime: number;
  audio: AudioTrackState;
  audio2: AudioTrackState | null;
  sfxEvents: TimelineSfxEvent[];
  isRecordingVoice: boolean;
  recordingSeconds: number;
  onClose: () => void;
  onPickAudioFile: () => void;
  onPickVideoForAudio: () => void;
  onToggleRecordVoice: () => void;
  onOpenAudioMixer: () => void;
  onTogglePrimaryAudioMute: () => void;
  onUseAmbientPreset: (label: string, bpm: number, duration: number) => void;
  onAddSfxEvent: (sfxId: string, name: string, duration: number) => void;
  onApplyTransitionSfxToAll?: (
    sfxId: string,
    name: string,
    duration: number,
    replaceExisting: boolean
  ) => void;
  cutCount?: number;
  existingTransitionSfxCount?: number;
  editingSfxEvent?: TimelineSfxEvent | null;
  onReplaceSfxEvent?: (id: string, sfxId: string, name: string, duration: number) => void;
  onSelectEditingSfx?: (ev: TimelineSfxEvent | null) => void;
  onDeleteSfxEvent: (id: string) => void;
  onVoiceoverGenerated?: (payload: {
    blobUrl: string;
    duration: number;
    peaks: number[];
    text: string;
    voiceLabel: string;
  }) => void;
  onSeek: (time: number) => void;
}

const MUSIC_PRESETS = [
  {
    id: 'energy',
    nameAr: 'طاقة',
    nameEn: 'Energy',
    bpm: 125,
    duration: 30,
    gradient: 'from-[#20B2AA] to-[#0E7490]',
    previewSfx: 'pulse-rise',
  },
  {
    id: 'pop',
    nameAr: 'بوب',
    nameEn: 'Pop',
    bpm: 128,
    duration: 15,
    gradient: 'from-[#EC4899] to-[#BE185D]',
    previewSfx: 'success-bell',
  },
  {
    id: 'night',
    nameAr: 'ليلى',
    nameEn: 'Night',
    bpm: 96,
    duration: 24,
    gradient: 'from-[#8B5CF6] to-[#4F46E5]',
    previewSfx: 'magic-glow',
  },
  {
    id: 'cinema',
    nameAr: 'سينمائي',
    nameEn: 'Cinema',
    bpm: 84,
    duration: 32,
    gradient: 'from-[#E2C275] to-[#B45309]',
    previewSfx: 'cine-transition',
  },
];

export function AudioBottomSheet({
  open,
  initialTab = 'sfx',
  locale,
  currentTime,
  audio,
  audio2,
  sfxEvents,
  isRecordingVoice,
  recordingSeconds,
  onClose,
  onPickAudioFile,
  onPickVideoForAudio,
  onToggleRecordVoice,
  onOpenAudioMixer,
  onTogglePrimaryAudioMute,
  onUseAmbientPreset,
  onAddSfxEvent,
  onApplyTransitionSfxToAll,
  cutCount = 0,
  existingTransitionSfxCount = 0,
  editingSfxEvent = null,
  onReplaceSfxEvent,
  onSelectEditingSfx,
  onDeleteSfxEvent,
  onVoiceoverGenerated,
  onSeek,
}: AudioBottomSheetProps) {
  const isAr = locale === 'ar';
  const [tab, setTab] = useState<AudioSheetTab>(initialTab);
  const [category, setCategory] = useState<SfxCategoryId>('all');
  const [query, setQuery] = useState('');
  const [selectedSfxId, setSelectedSfxId] = useState<string>(SFX_LIBRARY[0].id);
  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const [justAppliedAll, setJustAppliedAll] = useState(false);
  const [replaceExistingTransitions, setReplaceExistingTransitions] = useState(true);
  const [voText, setVoText] = useState('');
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>(VOICEOVER_PERSONAS[0].id);
  const [voGenerating, setVoGenerating] = useState(false);
  const [voError, setVoError] = useState<string | null>(null);
  const [voSuccess, setVoSuccess] = useState(false);

  React.useEffect(() => {
    if (open) {
      setTab(initialTab);
      if (editingSfxEvent) {
        setSelectedSfxId(editingSfxEvent.sfxId);
        const match = SFX_LIBRARY.find((i) => i.id === editingSfxEvent.sfxId);
        if (match && match.category === 'whoosh') {
          setCategory('whoosh');
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialTab, editingSfxEvent?.id, editingSfxEvent?.sfxId]);

  const filteredSfx = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SFX_LIBRARY.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return item.nameAr.toLowerCase().includes(q) || item.id.toLowerCase().includes(q);
    });
  }, [category, query]);

  const selectedSfx: SfxLibraryItem =
    SFX_LIBRARY.find((item) => item.id === selectedSfxId) ||
    filteredSfx[0] ||
    SFX_LIBRARY[0];

  if (!open) return null;

  const handleSelectSfx = (item: SfxLibraryItem) => {
    setSelectedSfxId(item.id);
    previewLibrarySfx(item.id, 1.0);
  };

  const handleInsertSelected = () => {
    if (editingSfxEvent && onReplaceSfxEvent) {
      onReplaceSfxEvent(
        editingSfxEvent.id,
        selectedSfx.id,
        selectedSfx.nameAr,
        selectedSfx.duration
      );
      previewLibrarySfx(selectedSfx.id, 1.0);
      setJustAddedId(selectedSfx.id);
      window.setTimeout(() => {
        setJustAddedId((curr) => (curr === selectedSfx.id ? null : curr));
      }, 1200);
      return;
    }
    onAddSfxEvent(selectedSfx.id, selectedSfx.nameAr, selectedSfx.duration);
    previewLibrarySfx(selectedSfx.id, 1.0);
    setJustAddedId(selectedSfx.id);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === selectedSfx.id ? null : curr));
    }, 1100);
  };

  const handleApplyToAllCuts = () => {
    if (!onApplyTransitionSfxToAll) return;
    onApplyTransitionSfxToAll(
      selectedSfx.id,
      selectedSfx.nameAr,
      selectedSfx.duration,
      replaceExistingTransitions
    );
    if (cutCount > 0) {
      previewLibrarySfx(selectedSfx.id, 1.0);
      setJustAppliedAll(true);
      window.setTimeout(() => {
        setJustAppliedAll(false);
      }, 1600);
    }
  };

  const showApplyAllTransitions =
    category === 'whoosh' || selectedSfx.category === 'whoosh' || cutCount > 0;

  const selectedPersona =
    VOICEOVER_PERSONAS.find((v) => v.id === selectedVoiceId) || VOICEOVER_PERSONAS[0];

  const handleGenerateVoiceover = async () => {
    if (voGenerating || !voText.trim()) return;
    setVoError(null);
    setVoSuccess(false);
    setVoGenerating(true);
    try {
      const result = await generateGeminiVoiceover(voText, selectedPersona, isAr);
      if (!result.ok || !result.blobUrl || !result.duration) {
        setVoError(
          result.error ||
            (isAr ? 'تعذّر توليد التعليق الصوتي.' : 'Failed to generate voiceover.')
        );
        return;
      }
      onVoiceoverGenerated?.({
        blobUrl: result.blobUrl,
        duration: result.duration,
        peaks: result.peaks || [],
        text: voText.trim(),
        voiceLabel: selectedPersona.shortName,
      });
      setVoSuccess(true);
      setVoText('');
      window.setTimeout(() => {
        setVoSuccess(false);
      }, 2200);
    } catch (err) {
      setVoError(
        (err as Error)?.message ||
          (isAr ? 'حدث خطأ غير متوقع أثناء توليد الصوت.' : 'Unexpected TTS error.')
      );
    } finally {
      setVoGenerating(false);
    }
  };

  const tabItems: { id: AudioSheetTab; labelAr: string; labelEn: string }[] = [
    { id: 'music', labelAr: 'موسيقى', labelEn: 'Music' },
    { id: 'sfx', labelAr: 'مؤثرات', labelEn: 'SFX' },
    { id: 'voiceover', labelAr: 'تعليق صوتي', labelEn: 'Voiceover' },
    { id: 'studio', labelAr: 'صوت استوديو', labelEn: 'Studio' },
  ];

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 h-[70dvh] max-h-[760px] bg-[#11131A] border-t border-white/12 rounded-t-3xl shadow-[0_-14px_45px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden"
      role="dialog"
      aria-modal="false"
      aria-label={isAr ? 'لوحة الصوت والمؤثرات الصوتية' : 'Audio & SFX Panel'}
    >
      {/* Top Drag Handle + Compact Header */}
      <div className="shrink-0 px-4 pt-1.5 pb-2 bg-[#11131A] border-b border-white/[0.06] space-y-1.5">
        <div className="w-10 h-1 rounded-full bg-white/15 mx-auto" />

        <div className="flex items-center justify-between gap-3">
          {/* Right (RTL start): Magenta Music Icon + Title "صوت" */}
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#2A1722] border border-[#EC4899]/35 text-[#F472B6] flex items-center justify-center shrink-0">
              <Music2 className="w-4.5 h-4.5" />
            </span>
            <h2 className="text-base font-extrabold text-white">
              {isAr ? 'صوت' : 'Audio'}
            </h2>
          </div>

          {/* Left (RTL end): Dark Gold Checkmark Confirm/Close button */}
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'تم وإغلاق' : 'Done'}
            className="w-9 h-9 rounded-xl bg-[#252014] hover:bg-[#332B19] border border-[#E2C275]/35 text-[#E2C275] flex items-center justify-center transition-colors shrink-0"
          >
            <Check className="w-4.5 h-4.5 stroke-[2.5]" />
          </button>
        </div>

        {/* Two Pink-Tinted Pill Action Buttons */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onToggleRecordVoice}
            className={`h-10 px-3 rounded-2xl border flex items-center justify-center gap-2 text-[11.5px] font-bold transition-colors whitespace-nowrap ${
              isRecordingVoice
                ? 'bg-rose-600/25 border-rose-400 text-rose-200 animate-pulse'
                : 'bg-[#1F151C] hover:bg-[#2A1B25] border-[#EC4899]/35 text-[#F8FAFC]'
            }`}
          >
            {isRecordingVoice ? (
              <Square className="w-3.5 h-3.5 fill-current text-rose-300 shrink-0" />
            ) : (
              <Mic className="w-3.5 h-3.5 text-[#F472B6] shrink-0" />
            )}
            <span className="truncate">
              {isRecordingVoice
                ? isAr
                  ? `إيقاف (${recordingSeconds}ث)`
                  : `Stop (${recordingSeconds}s)`
                : isAr
                  ? 'سجّل صوتك على الفيديو'
                  : 'Record Voiceover'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAudioMixer();
            }}
            className="h-10 px-3 rounded-2xl bg-[#1F151C] hover:bg-[#2A1B25] border border-[#EC4899]/35 text-[#F8FAFC] flex items-center justify-center gap-1.5 text-[11px] font-bold transition-colors whitespace-nowrap"
          >
            <AudioLines className="w-3.5 h-3.5 text-[#F472B6] shrink-0" />
            <span className="truncate">
              {isAr ? 'عزل الصوت — مجاناً على جهازك' : 'Isolate Voice — Free'}
            </span>
          </button>
        </div>

        {/* 4 Segmented Tab Chips (موسيقى | مؤثرات | تعليق صوتي | صوت استوديو) */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
          {tabItems.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`h-8 px-3.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors shrink-0 ${
                  active
                    ? 'bg-white text-[#090A0F] shadow-sm'
                    : 'bg-[#1B1E27] text-[#C5CBD9] hover:text-white hover:bg-[#232733]'
                }`}
              >
                {isAr ? t.labelAr : t.labelEn}
                {t.id === 'sfx' && sfxEvents.length > 0 && (
                  <span
                    className={`ms-1.5 inline-flex items-center justify-center px-1.5 rounded-full text-[10px] font-mono ${
                      active
                        ? 'bg-[#090A0F]/15 text-[#090A0F]'
                        : 'bg-[#E2C275]/20 text-[#E2C275]'
                    }`}
                  >
                    {sfxEvents.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 min-h-0 overflow-y-auto studio-scroll px-4 py-3 space-y-3">
        {/* Two Large Import Cards (shown on Music tab matching screenshot layout) */}
        {tab === 'music' && (
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onPickAudioFile}
              className="p-3 rounded-2xl bg-[#1E151B] hover:bg-[#291C25] border border-[#EC4899]/35 flex items-center gap-2.5 text-start transition-colors"
            >
              <span className="w-10 h-10 rounded-full bg-[#3A2230] text-[#F472B6] flex items-center justify-center shrink-0">
                <Music2 className="w-5 h-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-extrabold text-white truncate">
                  {isAr ? 'صوت من جهازك' : 'Device Audio'}
                </span>
                <span className="block text-[10px] text-[#B8A5B0] truncate">
                  {isAr ? 'مقطع صوتي أو تسجيل من ملفاتك' : 'Song or recording file'}
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={onPickVideoForAudio}
              className="p-3 rounded-2xl bg-[#1E151B] hover:bg-[#291C25] border border-[#EC4899]/35 flex items-center gap-2.5 text-start transition-colors"
            >
              <span className="w-10 h-10 rounded-full bg-[#3A2230] text-[#F472B6] flex items-center justify-center shrink-0">
                <Film className="w-5 h-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-extrabold text-white truncate">
                  {isAr ? 'صوت من فيديو' : 'Audio from Video'}
                </span>
                <span className="block text-[10px] text-[#B8A5B0] truncate">
                  {isAr ? 'استخراج الصوت من أي فيديو' : 'Extract video audio'}
                </span>
              </span>
            </button>
          </div>
        )}

        {/* TAB 1: SFX ("مؤثرات") — Comprehensive Sound Library */}
        {tab === 'sfx' && (
          <div className="space-y-2">
            {/* 1. Compact Header Card with Subtle Gold Border + "جديد" Badge */}
            <div className="px-3 py-1.5 rounded-xl bg-gradient-to-l from-[#1D1911] via-[#171619] to-[#1D1911] border border-[#E2C275]/45 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Sparkles className="w-3.5 h-3.5 text-[#E2C275] shrink-0" />
                <span className="text-xs font-extrabold text-[#F4E6BE] truncate">
                  {isAr ? 'مكتبة الأصوات الشاملة' : 'Comprehensive SFX Library'}
                </span>
              </div>
              <span className="px-1.5 py-0.5 rounded-full bg-[#E2C275] text-[#090A0F] text-[9px] font-extrabold shrink-0">
                {isAr ? 'جديد' : 'NEW'}
              </span>
            </div>

            {/* Instant Search Bar */}
            <div className="relative">
              <Search className="w-4 h-4 text-[#7D8597] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isAr ? 'ابحث في الأصوات...' : 'Search sounds...'}
                dir="auto"
                className="w-full h-9.5 ps-9 pe-8 rounded-xl bg-[#15171F] border border-white/10 focus:border-[#E2C275]/70 focus:outline-none text-xs text-white placeholder:text-[#7D8597]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label={isAr ? 'مسح البحث' : 'Clear search'}
                  className="absolute end-2.5 top-1/2 -translate-y-1/2 text-[#7D8597] hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* 2. Horizontal Scrollable Category Filter Chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {SFX_CATEGORIES.map((cat) => {
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setCategory(cat.id);
                      if (cat.id !== 'all') {
                        const currentInCat = SFX_LIBRARY.find(
                          (item) => item.id === selectedSfxId && item.category === cat.id
                        );
                        if (!currentInCat) {
                          const firstInCat = SFX_LIBRARY.find((item) => item.category === cat.id);
                          if (firstInCat) {
                            setSelectedSfxId(firstInCat.id);
                            previewLibrarySfx(firstInCat.id, 0.9);
                          }
                        }
                      }
                    }}
                    className={`h-7.5 px-3 rounded-full border text-[11px] font-bold whitespace-nowrap transition-colors shrink-0 ${
                      active
                        ? 'bg-[#E2C275] border-[#E2C275] text-[#090A0F]'
                        : 'bg-[#15171F] border-white/10 text-[#C5CBD9] hover:border-[#E2C275]/45 hover:text-white'
                    }`}
                  >
                    {cat.labelAr}
                  </button>
                );
              })}
            </div>

            {/* Counter line */}
            <div className="flex items-center justify-between text-[11px] text-[#8B949E] px-0.5">
              <span>
                {isAr
                  ? `${filteredSfx.length} مؤثراً صوتياً متاحاً`
                  : `${filteredSfx.length} sounds available`}
              </span>
              <span dir="ltr" className="font-mono text-[#E2C275]/85">
                {isAr ? `موضع الإدراج: ${formatShortTime(currentTime)}` : `At ${formatShortTime(currentTime)}`}
              </span>
            </div>

            {/* 3. Interactive SFX Cards Grid (#15171F) */}
            {filteredSfx.length === 0 ? (
              <div className="p-6 rounded-2xl bg-[#15171F] border border-white/8 text-center text-xs text-[#8B949E]">
                {isAr
                  ? 'لم يُعثر على مؤثرات صوتية مطابقة للبحث.'
                  : 'No sound effects match your search.'}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {filteredSfx.map((item) => {
                  const selected = selectedSfx.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectSfx(item)}
                      className={`px-3 py-2.5 rounded-xl border text-start flex items-center justify-between gap-2 transition-all active:scale-[0.98] ${
                        selected
                          ? 'bg-[#1F1C15] border-[#E2C275] shadow-[0_0_0_1px_rgba(226,194,117,0.35)]'
                          : 'bg-[#15171F] border-white/8 hover:border-[#E2C275]/45'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Volume2
                          className={`w-3.5 h-3.5 shrink-0 ${
                            selected ? 'text-[#E2C275]' : 'text-[#98A0B3]'
                          }`}
                        />
                        <span
                          className={`text-[11.5px] font-bold truncate ${
                            selected ? 'text-white' : 'text-[#E2E8F0]'
                          }`}
                        >
                          {item.nameAr}
                        </span>
                      </span>
                      <span
                        dir="ltr"
                        className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded-md shrink-0 ${
                          selected
                            ? 'bg-[#E2C275]/20 text-[#E2C275]'
                            : 'bg-white/[0.05] text-[#8B949E]'
                        }`}
                      >
                        {item.duration.toFixed(1)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Existing Added Timeline SFX Chips (quick jump & delete) */}
            {sfxEvents.length > 0 && (
              <div className="pt-2 border-t border-white/8 space-y-1.5">
                <div className="text-[10.5px] font-bold text-[#98A0B3]">
                  {isAr
                    ? `المؤثرات المضافة في الخط الزمني (${sfxEvents.length})`
                    : `Added on Timeline (${sfxEvents.length})`}
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {[...sfxEvents]
                    .sort((a, b) => a.start - b.start)
                    .map((ev) => {
                      const isEditingThis = editingSfxEvent?.id === ev.id;
                      return (
                        <div
                          key={ev.id}
                          className={`h-7 ps-2 pe-1 rounded-lg border flex items-center gap-1.5 text-[10.5px] shrink-0 transition-colors ${
                            isEditingThis
                              ? 'bg-[#E2C275]/20 border-[#E2C275] text-[#FDE68A]'
                              : 'bg-[#1A1D28] border-[#E2C275]/30'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onSeek(ev.start);
                              onSelectEditingSfx?.(ev);
                              setSelectedSfxId(ev.sfxId);
                              previewLibrarySfx(ev.sfxId, ev.volume);
                            }}
                            className="flex items-center gap-1 text-[#E6EDF3] hover:text-[#E2C275]"
                          >
                            <span dir="ltr" className="font-mono text-[#E2C275]">
                              {formatShortTime(ev.start)}
                            </span>
                            <span className="font-semibold truncate max-w-[90px]">
                              {ev.name}
                            </span>
                            {ev.kind === 'transition' && (
                              <span className="px-1 rounded bg-[#E2C275]/15 text-[#E2C275] text-[9px] font-bold shrink-0">
                                {isAr ? 'انتقال' : 'Cut'}
                              </span>
                            )}
                          </button>
                          <button
                            type="button"
                            aria-label={isAr ? 'حذف المؤثر' : 'Remove SFX'}
                            onClick={() => {
                              if (isEditingThis) onSelectEditingSfx?.(null);
                              onDeleteSfxEvent(ev.id);
                            }}
                            className="p-0.5 rounded text-[#8B949E] hover:text-rose-400"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: Music ("موسيقى") — Screenshot-Matched List Cards */}
        {tab === 'music' && (
          <div className="space-y-2.5">
            <p className="text-[11px] text-[#8B949E] px-0.5">
              {isAr
                ? 'تُضاف الموسيقى خلف الفيديو بمستوى صوت متوازن أسفل الكلام.'
                : 'Music beds sit smoothly behind speech across your video.'}
            </p>
            <div className="space-y-2">
              {MUSIC_PRESETS.map((track) => (
                <div
                  key={track.id}
                  className="p-2.5 rounded-2xl bg-[#15171F] border border-white/8 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => previewLibrarySfx(track.previewSfx, 0.9)}
                      aria-label={isAr ? `معاينة ${track.nameAr}` : `Preview ${track.nameEn}`}
                      className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${track.gradient} flex items-center justify-center text-white shadow-md shrink-0 active:scale-95 transition-transform`}
                    >
                      <Play className="w-5 h-5 fill-white" />
                    </button>
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold text-white truncate">
                        {isAr ? track.nameAr : track.nameEn}
                      </div>
                      <div
                        dir="ltr"
                        className="text-[11px] font-mono tabular-nums text-[#8B949E] text-start"
                      >
                        {track.bpm} BPM · {track.duration}s
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onUseAmbientPreset(
                        isAr ? track.nameAr : track.nameEn,
                        track.bpm,
                        track.duration
                      );
                      onClose();
                    }}
                    className="h-9 px-4 rounded-xl bg-[#E2C275] hover:bg-[#ECD08B] text-[#090A0F] text-xs font-extrabold shrink-0 transition-colors"
                  >
                    {isAr ? 'استخدم' : 'Use'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: Voiceover ("تعليق صوتي") — Gemini TTS matching screenshot */}
        {tab === 'voiceover' && (
          <div className="space-y-3.5 pt-0.5">
            {/* 1. Text Input & Counter */}
            <div className="space-y-1.5">
              <label
                htmlFor="vo-script-input"
                className="block text-xs font-extrabold text-[#C5CBD9]"
              >
                {isAr ? 'النص' : 'Script'}
              </label>
              <textarea
                id="vo-script-input"
                rows={3}
                dir="auto"
                maxLength={2500}
                value={voText}
                onChange={(e) => {
                  setVoText(e.target.value);
                  if (voError) setVoError(null);
                  if (voSuccess) setVoSuccess(false);
                }}
                placeholder={
                  isAr
                    ? 'اكتب النص الذي تريد تحويله إلى تعليق صوتي...'
                    : 'Type the text you want to convert into a voiceover...'
                }
                className="w-full px-3.5 py-2.5 rounded-2xl bg-[#15171F] border border-white/10 focus:border-[#E2C275]/75 focus:outline-none text-sm text-white placeholder:text-[#6E768A] resize-none leading-relaxed"
              />
              <div className="flex items-center justify-between gap-2 text-[11px] text-[#8B949E] px-0.5">
                <span className="truncate">
                  {isAr
                    ? 'سيُضاف الصوت عند موضع المؤشر، وتُكتب الترجمة تلقائياً'
                    : 'Audio is added at playhead with automatic captions'}
                </span>
                <span dir="ltr" className="font-mono tabular-nums shrink-0 text-[#98A0B3]">
                  {voText.length}/2500
                </span>
              </div>
            </div>

            {/* 2. Voice Selector (6 Voices in 2 Rows of 3 Pills) */}
            <div className="space-y-2">
              <div className="text-xs font-extrabold text-[#C5CBD9]">
                {isAr ? 'الصوت' : 'Voice'}
              </div>
              <div className="flex flex-wrap gap-2">
                {VOICEOVER_PERSONAS.map((persona) => {
                  const selected = selectedVoiceId === persona.id;
                  return (
                    <button
                      key={persona.id}
                      type="button"
                      onClick={() => setSelectedVoiceId(persona.id)}
                      className={`h-9.5 px-3.5 rounded-2xl border text-[11.5px] font-bold whitespace-nowrap transition-all active:scale-[0.98] ${
                        selected
                          ? 'bg-[#E2C275] border-[#E2C275] text-[#090A0F] shadow-[0_2px_14px_rgba(226,194,117,0.3)]'
                          : 'bg-[#15171F] border-white/10 text-[#E6EDF3] hover:border-[#E2C275]/45'
                      }`}
                    >
                      {persona.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {voError && (
              <div className="px-3 py-2 rounded-xl bg-rose-500/12 border border-rose-400/40 text-xs text-rose-200 leading-relaxed">
                {voError}
              </div>
            )}

            {voSuccess && (
              <div className="px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/45 text-xs text-emerald-200 flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0" />
                <span>
                  {isAr
                    ? 'تم توليد التعليق الصوتي وإدراج الصوت والترجمة عند موضع المؤشر.'
                    : 'Voiceover and synced captions added at the playhead.'}
                </span>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: Studio Audio ("صوت استوديو") */}
        {tab === 'studio' && (
          <div className="space-y-2.5">
            <div className="p-3.5 rounded-2xl bg-[#15171F] border border-white/10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                {audio.muted ? (
                  <VolumeX className="w-4.5 h-4.5 text-rose-400 shrink-0" />
                ) : (
                  <Volume2 className="w-4.5 h-4.5 text-[#E2C275] shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">
                    {isAr ? 'الصوت الأصلي للفيديو' : 'Original Video Audio'}
                  </div>
                  <div className="text-[11px] text-[#8B949E]">
                    {audio.muted
                      ? isAr
                        ? 'مكتوم حالياً'
                        : 'Muted'
                      : `${Math.round(audio.volume * 100)}%`}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onTogglePrimaryAudioMute}
                className={`h-8 px-3 rounded-xl text-[11px] font-bold border ${
                  audio.muted
                    ? 'bg-rose-500/15 border-rose-400/45 text-rose-200'
                    : 'bg-[#E2C275] border-[#E2C275] text-[#090A0F]'
                }`}
              >
                {audio.muted
                  ? isAr
                    ? 'إلغاء الكتم'
                    : 'Unmute'
                  : isAr
                    ? 'كتم'
                    : 'Mute'}
              </button>
            </div>

            {audio2?.src && (
              <div className="p-3.5 rounded-2xl bg-[#15171F] border border-white/10 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">
                    {audio2.name}
                  </div>
                  <div className="text-[11px] text-[#8B949E]">
                    {isAr ? 'مسار الصوت الإضافي' : 'Secondary Audio Track'} ·{' '}
                    {Math.round(audio2.volume * 100)}%
                  </div>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAudioMixer();
              }}
              className="w-full h-11 rounded-xl bg-[#1D2230] hover:bg-[#272E42] border border-[#E2C275]/40 text-[#E2C275] text-xs font-extrabold flex items-center justify-center gap-2 transition-colors"
            >
              <AudioLines className="w-4 h-4" />
              <span>{isAr ? 'فتح مازج الصوت المتقدم' : 'Open Full Audio Mixer'}</span>
            </button>
          </div>
        )}
      </div>

      {/* 4. Compact Action Bar for SFX Tab (single horizontal row + inline meta/checkbox) */}
      {tab === 'sfx' && (
        <div className="shrink-0 px-3 pt-1.5 pb-2 pb-safe bg-[#11131A]/98 border-t border-white/10 space-y-1.5">
          {/* Tiny single-line meta bar: Selected label + Replace-existing checkbox + Close X */}
          <div className="flex items-center justify-between gap-2 min-h-5">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[10.5px] font-bold text-[#FDE68A] truncate">
                {editingSfxEvent
                  ? isAr
                    ? `استبدال «${editingSfxEvent.name}» ← «${selectedSfx.nameAr}»`
                    : `Replace "${editingSfxEvent.name}"`
                  : isAr
                    ? `المحدد: «${selectedSfx.nameAr}»`
                    : `Selected: "${selectedSfx.nameAr}"`}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {showApplyAllTransitions && onApplyTransitionSfxToAll && existingTransitionSfxCount > 0 && (
                <label className="flex items-center gap-1 text-[10px] font-bold text-[#C5CBD9] cursor-pointer select-none whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={replaceExistingTransitions}
                    onChange={(e) => setReplaceExistingTransitions(e.target.checked)}
                    className="w-3 h-3 rounded accent-[#E2C275]"
                  />
                  <span>
                    {isAr
                      ? `استبدال الحالية (${existingTransitionSfxCount})`
                      : `Replace (${existingTransitionSfxCount})`}
                  </span>
                </label>
              )}
              <button
                type="button"
                onClick={() => {
                  if (editingSfxEvent && onSelectEditingSfx) {
                    onSelectEditingSfx(null);
                  } else {
                    onClose();
                  }
                }}
                aria-label={
                  editingSfxEvent
                    ? isAr
                      ? 'إلغاء الاستبدال'
                      : 'Cancel replace'
                    : isAr
                      ? 'إغلاق'
                      : 'Close'
                }
                className="w-5 h-5 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-[#98A0B3] hover:text-white flex items-center justify-center shrink-0"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Horizontal Row: Two Compact Buttons Side-by-Side */}
          <div
            className={`grid gap-2 ${
              showApplyAllTransitions && onApplyTransitionSfxToAll ? 'grid-cols-2' : 'grid-cols-1'
            }`}
          >
            <button
              type="button"
              onClick={handleInsertSelected}
              className={`h-9 px-2.5 rounded-xl font-extrabold text-xs flex items-center justify-center gap-1.5 shadow transition-all active:scale-[0.98] whitespace-nowrap ${
                justAddedId === selectedSfx.id
                  ? 'bg-[#22C55E] text-[#090A0F]'
                  : 'bg-[#E2C275] hover:bg-[#ECD08B] text-[#090A0F]'
              }`}
            >
              {justAddedId === selectedSfx.id ? (
                <>
                  <Check className="w-3.5 h-3.5 stroke-[2.8] shrink-0" />
                  <span className="truncate">
                    {editingSfxEvent
                      ? isAr
                        ? 'تم الاستبدال'
                        : 'Replaced'
                      : isAr
                        ? 'تمت الإضافة'
                        : 'Added'}
                  </span>
                </>
              ) : editingSfxEvent ? (
                <>
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {isAr ? 'استبدال المحدد' : 'Replace Selected'}
                  </span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5 stroke-[2.8] shrink-0" />
                  <span className="truncate">
                    {isAr ? 'إضافة الصوت' : 'Add Sound'}
                  </span>
                </>
              )}
            </button>

            {showApplyAllTransitions && onApplyTransitionSfxToAll && (
              <button
                type="button"
                onClick={handleApplyToAllCuts}
                className={`h-9 px-2.5 rounded-xl border font-extrabold text-xs flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] whitespace-nowrap ${
                  justAppliedAll
                    ? 'bg-[#22C55E]/20 border-[#22C55E] text-[#86EFAC]'
                    : 'bg-[#1A1D28] hover:bg-[#232738] border-[#E2C275]/75 text-[#E2C275]'
                }`}
              >
                {justAppliedAll ? (
                  <>
                    <Check className="w-3.5 h-3.5 stroke-[2.8] shrink-0" />
                    <span className="truncate">
                      {isAr ? `تم التطبيق (${cutCount})` : `Applied (${cutCount})`}
                    </span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {isAr
                        ? `تطبيق على الكل${cutCount > 0 ? ` (${cutCount})` : ''}`
                        : `Apply All${cutCount > 0 ? ` (${cutCount})` : ''}`}
                    </span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      )}

      {/* 3. Sticky Bottom Wide Button for Voiceover Tab: توليد التعليق الصوتي */}
      {tab === 'voiceover' && (
        <div className="shrink-0 px-4 pt-2.5 pb-3.5 pb-safe bg-[#11131A] border-t border-white/8">
          <button
            type="button"
            disabled={!voText.trim() || voGenerating}
            onClick={handleGenerateVoiceover}
            className={`w-full h-12 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg transition-all active:scale-[0.99] ${
              voGenerating
                ? 'bg-[#E2C275]/80 text-[#090A0F] cursor-wait'
                : voText.trim()
                  ? 'bg-[#E2C275] hover:bg-[#ECD08B] text-[#090A0F] shadow-[#E2C275]/25'
                  : 'bg-gradient-to-l from-[#6B3B5A] via-[#3A5A60] to-[#346E66] text-white/50 cursor-not-allowed'
            }`}
          >
            {voGenerating ? (
              <>
                <Loader2 className="w-4.5 h-4.5 animate-spin" />
                <span>{isAr ? 'جاري توليد التعليق الصوتي…' : 'Generating voiceover…'}</span>
              </>
            ) : (
              <>
                <Mic className="w-4.5 h-4.5" />
                <span>{isAr ? 'توليد التعليق الصوتي' : 'Generate Voiceover'}</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
