import React, { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  FolderOpen,
  Layers,
  Music,
  Plus,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Type,
  Wand2,
  Zap,
} from 'lucide-react';
import {
  BLEND_MODES,
  DEFAULT_GRADE,
  LUT_PRESETS,
  mapLutToColorFilter,
  SPEED_PRESETS,
  TRANSITION_OPTIONS,
  UI_COPY,
} from '../data/presets';
import {
  AudioTrackState,
  BlendMode,
  CaptionItem,
  ColorGrade,
  InspectorTab,
  Locale,
  MediaAsset,
  MotionEffectId,
  SpeedRampId,
  TransitionType,
  VideoClip,
} from '../types/editor';
import { ScopesPanel } from './ScopesPanel';

type ExtendedInspectorTab = InspectorTab | 'library' | 'transitions' | 'titles';

interface InspectorPanelProps {
  activeTab: InspectorTab;
  onTabChange: (tab: InspectorTab) => void;
  clip: VideoClip | null;
  captions: CaptionItem[];
  assets: MediaAsset[];
  audio: AudioTrackState;
  audio2: AudioTrackState | null;
  sourceCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  renderTick: number;
  locale: Locale;
  onUpdateClip: (id: string, updater: (clip: VideoClip) => VideoClip) => void;
  onApplyTransitionToAll: (type: TransitionType, duration: number) => void;
  onUpdateAudio: (updater: (audio: AudioTrackState) => AudioTrackState) => void;
  onUpdateAudio2: (updater: (audio: AudioTrackState) => AudioTrackState) => void;
  onAddAudioTrack2: () => void;
  onAddAssetToTimeline: (asset: MediaAsset) => void;
  onAddCaption: () => void;
  onUpdateCaption: (id: string, patch: Partial<CaptionItem>) => void;
  onAutoColor: () => void;
  onOpenAiStudio: () => void;
  onDetectBeats: () => void;
  onDetectSilence: () => void;
}

function ParameterRow({
  label,
  value,
  min,
  max,
  step = 1,
  resetTo = 0,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  resetTo?: number;
  onChange: (next: number) => void;
}) {
  return (
    <div className="grid grid-cols-[minmax(76px,98px)_1fr_56px_18px_12px] items-center gap-2 py-1 text-[11px]">
      <span className="text-[#C5CDD9] truncate">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="studio-range w-full"
      />
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={step < 1 ? Number(value.toFixed(2)) : Math.round(value)}
        onChange={(e) => {
          const parsed = Number(e.target.value);
          if (!Number.isNaN(parsed)) onChange(Math.max(min, Math.min(max, parsed)));
        }}
        dir="ltr"
        className="w-full h-6 px-1.5 text-center bg-[#191C22] text-[#E2E8F0] font-mono tabular-nums text-[11px] rounded-sm border border-[rgba(180,194,214,0.2)]"
      />
      <button
        type="button"
        onClick={() => onChange(resetTo)}
        title="Reset"
        className="text-[#8B949E] hover:text-[#E88224] flex items-center justify-center"
      >
        <RotateCcw className="w-3 h-3" />
      </button>
      <span
        aria-hidden="true"
        className={`w-2 h-2 rotate-45 mx-auto ${value !== resetTo ? 'bg-[#E88224]' : 'bg-[#5C6676]'}`}
      />
    </div>
  );
}

export function InspectorPanel({
  activeTab,
  onTabChange,
  clip,
  captions,
  assets,
  audio,
  audio2,
  sourceCanvasRef,
  renderTick,
  locale,
  onUpdateClip,
  onApplyTransitionToAll,
  onUpdateAudio,
  onUpdateAudio2,
  onAddAudioTrack2,
  onAddAssetToTimeline,
  onAddCaption,
  onUpdateCaption,
  onAutoColor,
  onOpenAiStudio,
  onDetectBeats,
  onDetectSilence,
}: InspectorPanelProps) {
  const copy = UI_COPY[locale];
  const isAr = locale === 'ar';
  const [panelMode, setPanelMode] = useState<ExtendedInspectorTab>(activeTab);

  useEffect(() => {
    setPanelMode(activeTab);
  }, [activeTab]);

  const selectMode = (mode: ExtendedInspectorTab) => {
    setPanelMode(mode);
    if (mode !== 'library' && mode !== 'titles' && mode !== 'transitions') {
      onTabChange(mode);
    }
  };

  const patchGrade = (patch: Partial<ColorGrade>) => {
    if (!clip) return;
    onUpdateClip(clip.id, (c) => ({ ...c, grade: { ...c.grade, ...patch } }));
  };

  const railTools: { id: ExtendedInspectorTab; icon: React.ReactNode; label: string }[] = [
    { id: 'library', icon: <FolderOpen className="w-4 h-4" />, label: isAr ? 'المكتبة' : 'Library' },
    { id: 'transitions', icon: <Shuffle className="w-4 h-4" />, label: isAr ? 'الانتقالات' : 'Transitions' },
    { id: 'color', icon: <SlidersHorizontal className="w-4 h-4" />, label: copy.tabColor },
    { id: 'motion', icon: <Zap className="w-4 h-4" />, label: copy.tabMotion },
    { id: 'composite', icon: <Layers className="w-4 h-4" />, label: copy.tabComposite },
    { id: 'titles', icon: <Type className="w-4 h-4" />, label: copy.captionTrack },
    { id: 'audio', icon: <Music className="w-4 h-4" />, label: isAr ? 'مازج الصوت' : 'Audio Mixer' },
    { id: 'scopes', icon: <BarChart3 className="w-4 h-4" />, label: copy.tabScopes },
  ];

  const headerTabs: { id: ExtendedInspectorTab; label: string }[] = [
    { id: 'library', label: isAr ? 'المكتبة' : 'Library' },
    { id: 'transitions', label: isAr ? 'انتقالات' : 'Transitions' },
    { id: 'color', label: isAr ? 'الألوان' : 'Color' },
    { id: 'composite', label: isAr ? 'الكروما' : 'Key/Mask' },
    { id: 'motion', label: isAr ? 'الحركة' : 'Motion' },
    { id: 'titles', label: isAr ? 'النصوص' : 'Title' },
  ];

  return (
    <aside className="order-2 landscape:order-1 lg:order-1 w-full h-[36%] min-h-[150px] landscape:h-auto landscape:min-h-0 landscape:w-[40%] lg:w-[42%] xl:w-[40%] shrink-0 bg-[#232730] border border-[#111419] flex flex-col min-h-0 overflow-hidden">
      {/* Top Panel Mode Bar (Library | Editor | Mask/Key | Title) */}
      <div className="h-8 shrink-0 bg-[#2A2F3A] border-b border-[#111419] px-1.5 flex items-center justify-between gap-1 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-0.5">
          {headerTabs.map((t) => {
            const active = panelMode === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => selectMode(t.id)}
                className={`px-2.5 h-8 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  active
                    ? 'text-[#E88224] border-[#E88224] bg-[#232730]'
                    : 'text-[#B3BCC9] border-transparent hover:text-[#E2E8F0]'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={onOpenAiStudio}
          className="flex items-center gap-1 px-2 py-0.5 rounded-sm text-[11px] font-semibold text-[#E88224] hover:bg-[#323845] whitespace-nowrap shrink-0"
        >
          <Sparkles className="w-3 h-3" />
          <span>{isAr ? 'الذكاء' : 'AI'}</span>
        </button>
      </div>

      {/* Main Dock Body: Vertical Icon Tool Rail + Parameter Surface */}
      <div className="flex-1 min-h-0 flex">
        {/* Classic Narrow Icon Rail */}
        <div className="w-9 shrink-0 bg-[#1F232B] border-e border-[#14171D] py-1.5 flex flex-col items-center gap-1 overflow-y-auto no-scrollbar">
          {railTools.map((tool) => {
            const active = panelMode === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => selectMode(tool.id)}
                title={tool.label}
                aria-label={tool.label}
                className={`w-7 h-7 rounded-sm flex items-center justify-center transition-colors shrink-0 ${
                  active
                    ? 'bg-[#E88224] text-[#111419]'
                    : 'text-[#98A3B3] hover:text-[#E2E8F0] hover:bg-[#2F3542]'
                }`}
              >
                {tool.icon}
              </button>
            );
          })}
        </div>

        {/* Dense Classic Parameter Inspector */}
        <div className="flex-1 min-w-0 overflow-y-auto studio-scroll p-2.5 space-y-3 bg-[#242933]">
          {panelMode === 'library' ? (
            <div className="space-y-2.5">
              <div className="text-[11px] font-semibold text-[#E2E8F0] pb-1 border-b border-[rgba(180,194,214,0.14)]">
                {isAr ? 'الوسائط الجاهزة والمستوردة' : 'Project Media Bin'}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {assets.map((asset) => (
                  <button
                    key={asset.id}
                    type="button"
                    onClick={() => onAddAssetToTimeline(asset)}
                    className="group rounded-sm overflow-hidden bg-[#1B1F26] border border-[rgba(180,194,214,0.16)] hover:border-[#E88224] text-start transition-colors"
                  >
                    <div className="aspect-video bg-[#111419] relative overflow-hidden">
                      {asset.kind === 'image' ? (
                        <img
                          src={asset.src}
                          alt={asset.name}
                          crossOrigin="anonymous"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-150"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[#98A3B3] text-[10px]">
                          {asset.kind === 'video' ? (isAr ? 'فيديو' : 'VIDEO') : isAr ? 'صوت' : 'AUDIO'}
                        </div>
                      )}
                      <span className="absolute bottom-1 end-1 w-5 h-5 rounded-sm bg-[#E88224] text-[#111419] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <Plus className="w-3.5 h-3.5" />
                      </span>
                    </div>
                    <div className="px-1.5 py-1 flex items-center justify-between gap-1 text-[10px]">
                      <span className="text-[#E2E8F0] truncate font-medium">{asset.name}</span>
                      <span dir="ltr" className="text-[#8B949E] font-mono shrink-0">
                        {asset.duration.toFixed(1)}s
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : panelMode === 'transitions' ? (
            <div className="space-y-2.5">
              <div className="px-2 py-1 bg-[#2D333F] rounded-sm flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#E2E8F0]">
                  {isAr ? 'مكتبة الانتقالات' : 'Transitions Library'}
                </span>
                {clip && (
                  <button
                    type="button"
                    onClick={() => onApplyTransitionToAll(clip.transitionIn, clip.transitionDuration)}
                    className="px-2 py-0.5 rounded-sm bg-[#E88224] text-[#111419] font-semibold text-[10px] hover:bg-[#F29238]"
                  >
                    {isAr ? 'تطبيق للكل' : 'Apply All'}
                  </button>
                )}
              </div>
              {clip ? (
                <>
                  <div className="grid grid-cols-2 gap-1.5">
                    {TRANSITION_OPTIONS.map((tr) => {
                      const active = clip.transitionIn === tr.id;
                      return (
                        <button
                          key={tr.id}
                          type="button"
                          onClick={() =>
                            onUpdateClip(clip.id, (c) => ({ ...c, transitionIn: tr.id }))
                          }
                          className={`p-2 rounded-sm border text-start transition-colors flex flex-col gap-1 ${
                            active
                              ? 'bg-[#E88224]/20 border-[#E88224] text-[#F7B270]'
                              : 'bg-[#1B1F26] border-[rgba(180,194,214,0.16)] text-[#C5CDD9] hover:border-[#E88224]/60'
                          }`}
                        >
                          <div className="h-6 rounded-sm bg-gradient-to-r from-[#2D4F6E] via-[#E88224]/50 to-[#3E6696] flex items-center justify-center text-[10px] font-bold text-white/90">
                            ⇄
                          </div>
                          <span className="text-[11px] font-semibold truncate">
                            {isAr ? tr.labelAr : tr.labelEn}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="pt-2 border-t border-[rgba(180,194,214,0.14)]">
                    <ParameterRow
                      label={isAr ? 'مدة الانتقال (ث)' : 'Duration (s)'}
                      value={clip.transitionDuration}
                      min={0.2}
                      max={2}
                      step={0.1}
                      resetTo={0.7}
                      onChange={(v) =>
                        onUpdateClip(clip.id, (c) => ({ ...c, transitionDuration: v }))
                      }
                    />
                  </div>
                </>
              ) : (
                <div className="py-6 text-center text-xs text-[#98A3B3]">{copy.noClipSelected}</div>
              )}
            </div>
          ) : panelMode === 'titles' ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between pb-1.5 border-b border-[rgba(180,194,214,0.14)]">
                <span className="text-[11px] font-semibold text-[#E2E8F0]">
                  {isAr ? 'محرّر النصوص السريع' : 'Quick Titles'}
                </span>
                <button
                  type="button"
                  onClick={onAddCaption}
                  className="flex items-center gap-1 px-2 py-0.5 rounded-sm text-[10px] font-semibold bg-[#E88224] text-[#111419] hover:bg-[#F29238]"
                >
                  <Plus className="w-3 h-3" />
                  <span>{isAr ? 'إضافة نص' : 'Add'}</span>
                </button>
              </div>
              <div className="space-y-2">
                {captions.map((cap, idx) => (
                  <div
                    key={cap.id}
                    className="p-2 rounded-sm bg-[#1B1F26] border border-[rgba(180,194,214,0.16)] space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-[10px] text-[#98A3B3] font-mono" dir="ltr">
                      <span>#{String(idx + 1).padStart(2, '0')}</span>
                      <span>
                        {cap.start.toFixed(1)}s – {cap.end.toFixed(1)}s
                      </span>
                    </div>
                    <input
                      type="text"
                      dir="auto"
                      value={cap.text}
                      onChange={(e) => onUpdateCaption(cap.id, { text: e.target.value })}
                      className="w-full px-2 py-1 text-xs bg-[#262B35] text-[#E2E8F0] rounded-sm border border-[rgba(180,194,214,0.16)]"
                    />
                  </div>
                ))}
              </div>
            </div>
          ) : panelMode === 'scopes' ? (
            <ScopesPanel sourceCanvasRef={sourceCanvasRef} renderTick={renderTick} locale={locale} />
          ) : panelMode === 'audio' ? (
            <div className="space-y-3">
              {/* Track 1 Mixer Channel */}
              <div className="p-2 bg-[#1B1F26] border border-[#4A7AA8]/45 rounded-sm space-y-1.5">
                <div className="flex items-center justify-between text-[11px] pb-1 border-b border-[rgba(180,194,214,0.12)]">
                  <span className="font-semibold text-[#BAE6FD] truncate">
                    {isAr ? `الصوت (1): ${audio.name}` : `Audio (1): ${audio.name}`}
                  </span>
                  <label className="flex items-center gap-1 text-[#98A3B3] shrink-0">
                    <input
                      type="checkbox"
                      checked={audio.muted}
                      onChange={(e) => onUpdateAudio((a) => ({ ...a, muted: e.target.checked }))}
                      className="accent-[#E88224]"
                    />
                    <span>{copy.mute}</span>
                  </label>
                </div>
                <ParameterRow
                  label={isAr ? 'مستوى الصوت' : 'Volume'}
                  value={Math.round(audio.volume * 100)}
                  min={0}
                  max={100}
                  resetTo={80}
                  onChange={(v) => onUpdateAudio((a) => ({ ...a, volume: v / 100 }))}
                />
                <ParameterRow
                  label={isAr ? 'تلاشي الدخول' : 'Fade In'}
                  value={audio.fadeIn}
                  min={0}
                  max={4}
                  step={0.1}
                  resetTo={0.5}
                  onChange={(v) => onUpdateAudio((a) => ({ ...a, fadeIn: v }))}
                />
                <ParameterRow
                  label={isAr ? 'تلاشي الخروج' : 'Fade Out'}
                  value={audio.fadeOut}
                  min={0}
                  max={4}
                  step={0.1}
                  resetTo={0.5}
                  onChange={(v) => onUpdateAudio((a) => ({ ...a, fadeOut: v }))}
                />
              </div>

              {/* Track 2 Mixer Channel */}
              {audio2 ? (
                <div className="p-2 bg-[#14232A] border border-[#0EA5E9]/45 rounded-sm space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] pb-1 border-b border-[rgba(180,194,214,0.12)]">
                    <span className="font-semibold text-[#A5F3FC] truncate">
                      {isAr ? `الصوت (2): ${audio2.name}` : `Audio (2): ${audio2.name}`}
                    </span>
                    <label className="flex items-center gap-1 text-[#98A3B3] shrink-0">
                      <input
                        type="checkbox"
                        checked={audio2.muted}
                        onChange={(e) => onUpdateAudio2((a) => ({ ...a, muted: e.target.checked }))}
                        className="accent-[#0EA5E9]"
                      />
                      <span>{copy.mute}</span>
                    </label>
                  </div>
                  <ParameterRow
                    label={isAr ? 'مستوى الصوت' : 'Volume'}
                    value={Math.round(audio2.volume * 100)}
                    min={0}
                    max={100}
                    resetTo={90}
                    onChange={(v) => onUpdateAudio2((a) => ({ ...a, volume: v / 100 }))}
                  />
                  <ParameterRow
                    label={isAr ? 'تلاشي الدخول' : 'Fade In'}
                    value={audio2.fadeIn}
                    min={0}
                    max={4}
                    step={0.1}
                    resetTo={0}
                    onChange={(v) => onUpdateAudio2((a) => ({ ...a, fadeIn: v }))}
                  />
                  <ParameterRow
                    label={isAr ? 'تلاشي الخروج' : 'Fade Out'}
                    value={audio2.fadeOut}
                    min={0}
                    max={4}
                    step={0.1}
                    resetTo={0}
                    onChange={(v) => onUpdateAudio2((a) => ({ ...a, fadeOut: v }))}
                  />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={onAddAudioTrack2}
                  className="w-full py-2 px-3 rounded-sm border border-dashed border-[#0EA5E9]/60 bg-[#0E7490]/15 hover:bg-[#0E7490]/35 text-[#A5F3FC] text-[11px] font-semibold flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isAr ? 'إضافة حقل صوت ثاني للمازج' : 'Add Audio Track 2'}</span>
                </button>
              )}

              <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-[rgba(180,194,214,0.14)]">
                <button
                  type="button"
                  onClick={onDetectBeats}
                  className="py-1.5 px-2 rounded-sm bg-[#2D333F] hover:bg-[#3A4252] text-[11px] font-medium text-[#E2E8F0] flex items-center justify-center gap-1"
                >
                  <Activity className="w-3 h-3 text-emerald-400" />
                  <span>{copy.detectBeats}</span>
                </button>
                <button
                  type="button"
                  onClick={onDetectSilence}
                  className="py-1.5 px-2 rounded-sm bg-[#2D333F] hover:bg-[#3A4252] text-[11px] font-medium text-[#E2E8F0]"
                >
                  {copy.detectSilence}
                </button>
              </div>
            </div>
          ) : !clip ? (
            <div className="py-8 text-center text-xs text-[#98A3B3]">{copy.noClipSelected}</div>
          ) : panelMode === 'color' ? (
            <div className="space-y-2.5">
              {/* Group Header mimicking reference screenshot */}
              <div className="px-2 py-1 bg-[#2D333F] rounded-sm flex items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold text-[#E2E8F0] truncate">
                  {isAr ? `الألوان: ${clip.name}` : `Color: ${clip.name}`}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={onAutoColor}
                    className="flex items-center gap-1 px-2 py-0.5 rounded-sm bg-[#E88224] text-[#111419] font-semibold text-[10px]"
                  >
                    <Wand2 className="w-3 h-3" />
                    <span>{isAr ? 'موازنة' : 'Auto'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateClip(clip.id, (c) => ({
                        ...c,
                        colorFilter: 'natural',
                        grade: { ...DEFAULT_GRADE },
                      }))
                    }
                    title={copy.resetGrade}
                    className="p-1 text-[#98A3B3] hover:text-[#E2E8F0]"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* Compact LUT swatches */}
              <div className="grid grid-cols-6 gap-1">
                {LUT_PRESETS.map((lut) => (
                  <button
                    key={lut.id}
                    type="button"
                    title={isAr ? lut.labelAr : lut.labelEn}
                    onClick={() =>
                      onUpdateClip(clip.id, (c) => ({
                        ...c,
                        colorFilter: mapLutToColorFilter(lut.id),
                        grade: { ...DEFAULT_GRADE, ...lut.values, lutId: lut.id },
                      }))
                    }
                    className={`h-6 rounded-sm border transition-all ${
                      clip.grade.lutId === lut.id
                        ? 'border-[#E88224] ring-1 ring-[#E88224]'
                        : 'border-[rgba(180,194,214,0.2)] opacity-80 hover:opacity-100'
                    }`}
                    style={{ background: lut.swatch }}
                  />
                ))}
              </div>

              <div className="divide-y divide-[rgba(180,194,214,0.08)]">
                <ParameterRow
                  label={isAr ? 'التعرّض' : 'Exposure'}
                  value={clip.grade.exposure}
                  min={-100}
                  max={100}
                  onChange={(v) => patchGrade({ exposure: v, lutId: 'custom' })}
                />
                <ParameterRow
                  label={isAr ? 'التباين' : 'Contrast'}
                  value={clip.grade.contrast}
                  min={-100}
                  max={100}
                  onChange={(v) => patchGrade({ contrast: v, lutId: 'custom' })}
                />
                <ParameterRow
                  label={isAr ? 'الإضاءات' : 'Highlights'}
                  value={clip.grade.highlights}
                  min={-100}
                  max={100}
                  onChange={(v) => patchGrade({ highlights: v, lutId: 'custom' })}
                />
                <ParameterRow
                  label={isAr ? 'الظلال' : 'Shadows'}
                  value={clip.grade.shadows}
                  min={-100}
                  max={100}
                  onChange={(v) => patchGrade({ shadows: v, lutId: 'custom' })}
                />
                <ParameterRow
                  label={isAr ? 'التشبّع' : 'Saturation'}
                  value={clip.grade.saturation}
                  min={-100}
                  max={100}
                  onChange={(v) => patchGrade({ saturation: v, lutId: 'custom' })}
                />
                <ParameterRow
                  label={isAr ? 'الحرارة' : 'Temp'}
                  value={clip.grade.temperature}
                  min={-100}
                  max={100}
                  onChange={(v) => patchGrade({ temperature: v, lutId: 'custom' })}
                />
                <ParameterRow
                  label={isAr ? 'الصبغة' : 'Tint'}
                  value={clip.grade.tint}
                  min={-100}
                  max={100}
                  onChange={(v) => patchGrade({ tint: v, lutId: 'custom' })}
                />
                <ParameterRow
                  label={isAr ? 'تعتيم الحواف' : 'Vignette'}
                  value={clip.grade.vignette}
                  min={0}
                  max={100}
                  onChange={(v) => patchGrade({ vignette: v, lutId: 'custom' })}
                />
                <ParameterRow
                  label={isAr ? 'حبيبات الفيلم' : 'Grain'}
                  value={clip.grade.grain}
                  min={0}
                  max={100}
                  onChange={(v) => patchGrade({ grain: v, lutId: 'custom' })}
                />
              </div>
            </div>
          ) : panelMode === 'motion' ? (
            <div className="space-y-2.5">
              <div className="px-2 py-1 bg-[#2D333F] rounded-sm text-[11px] font-semibold text-[#E2E8F0]">
                {isAr ? 'حركة الكاميرا والتكبير (Ken Burns)' : 'Camera Motion & Zoom'}
              </div>
              <label className="block space-y-1 text-[11px]">
                <span className="text-[#98A3B3]">{isAr ? 'نوع الحركة' : 'Motion Effect'}</span>
                <select
                  value={clip.motion.motionEffect || 'none'}
                  onChange={(e) =>
                    onUpdateClip(clip.id, (c) => ({
                      ...c,
                      motion: {
                        ...c.motion,
                        motionEffect: e.target.value as MotionEffectId,
                        motionIntensity: c.motion.motionIntensity ?? 1.0,
                      },
                    }))
                  }
                  className="w-full h-7 bg-[#191C22] text-[#E2E8F0] px-1.5 rounded-sm border border-[rgba(180,194,214,0.18)]"
                >
                  <option value="none">{isAr ? 'بدون حركة (ثابت)' : 'None (Static)'}</option>
                  <option value="zoom-in">{isAr ? 'تكبير تدريجي بطيء (Zoom In)' : 'Slow Zoom In'}</option>
                  <option value="zoom-out">{isAr ? 'تصغير تدريجي بطيء (Zoom Out)' : 'Slow Zoom Out'}</option>
                  <option value="punch-zoom">{isAr ? 'تكبير مفاجئ حماسي (Punch Zoom)' : 'Punch Zoom'}</option>
                  <option value="pan-right">{isAr ? 'تحريك أفقي لليمين (Pan Right)' : 'Pan Right'}</option>
                  <option value="pan-left">{isAr ? 'تحريك أفقي لليسار (Pan Left)' : 'Pan Left'}</option>
                  <option value="handheld">{isAr ? 'اهتزاز كاميرا يدوي (Handheld)' : 'Handheld Shake'}</option>
                </select>
              </label>
              <div className="px-2 py-1 bg-[#2D333F] rounded-sm text-[11px] font-semibold text-[#E2E8F0]">
                {isAr ? 'الموضع والحجم والسرعة' : 'Position, Scale & Speed'}
              </div>
              <ParameterRow
                label={isAr ? 'تكبير البداية' : 'Scale Start'}
                value={clip.motion.scaleStart}
                min={0.7}
                max={2.0}
                step={0.02}
                resetTo={1}
                onChange={(v) =>
                  onUpdateClip(clip.id, (c) => ({ ...c, motion: { ...c.motion, scaleStart: v } }))
                }
              />
              <ParameterRow
                label={isAr ? 'تكبير النهاية' : 'Scale End'}
                value={clip.motion.scaleEnd}
                min={0.7}
                max={2.0}
                step={0.02}
                resetTo={1}
                onChange={(v) =>
                  onUpdateClip(clip.id, (c) => ({ ...c, motion: { ...c.motion, scaleEnd: v } }))
                }
              />
              <ParameterRow
                label={isAr ? 'الموضع الأفقي' : 'Position X'}
                value={clip.motion.panXEnd}
                min={-25}
                max={25}
                onChange={(v) =>
                  onUpdateClip(clip.id, (c) => ({ ...c, motion: { ...c.motion, panXEnd: v } }))
                }
              />
              <ParameterRow
                label={isAr ? 'الموضع العمودي' : 'Position Y'}
                value={clip.motion.panYEnd}
                min={-25}
                max={25}
                onChange={(v) =>
                  onUpdateClip(clip.id, (c) => ({ ...c, motion: { ...c.motion, panYEnd: v } }))
                }
              />
              <ParameterRow
                label={isAr ? 'الدوران' : 'Rotation'}
                value={clip.motion.rotation}
                min={-180}
                max={180}
                onChange={(v) =>
                  onUpdateClip(clip.id, (c) => ({ ...c, motion: { ...c.motion, rotation: v } }))
                }
              />

              <div className="pt-2 border-t border-[rgba(180,194,214,0.14)] grid grid-cols-2 gap-2 text-[11px]">
                <label className="space-y-1">
                  <span className="text-[#98A3B3]">{isAr ? 'الانتقال' : 'Transition'}</span>
                  <select
                    value={clip.transitionIn}
                    onChange={(e) =>
                      onUpdateClip(clip.id, (c) => ({ ...c, transitionIn: e.target.value as TransitionType }))
                    }
                    className="w-full h-7 bg-[#191C22] text-[#E2E8F0] px-1.5 rounded-sm border border-[rgba(180,194,214,0.18)]"
                  >
                    {TRANSITION_OPTIONS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {isAr ? t.labelAr : t.labelEn}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[#98A3B3]">{isAr ? 'منحنى السرعة' : 'Speed Ramp'}</span>
                  <select
                    value={clip.motion.speedRamp}
                    onChange={(e) => {
                      const sp = SPEED_PRESETS.find((p) => p.id === e.target.value);
                      onUpdateClip(clip.id, (c) => ({
                        ...c,
                        motion: { ...c.motion, speedRamp: e.target.value as SpeedRampId, speed: sp?.speed ?? 1 },
                      }));
                    }}
                    className="w-full h-7 bg-[#191C22] text-[#E2E8F0] px-1.5 rounded-sm border border-[rgba(180,194,214,0.18)]"
                  >
                    {SPEED_PRESETS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {isAr ? s.labelAr : s.labelEn}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          ) : (
            /* Mask / Chroma Key & Blend Modes */
            <div className="space-y-2.5">
              <div className="px-2 py-1 bg-[#2D333F] rounded-sm flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#E2E8F0]">
                  {isAr ? 'عزل الكروما ومزج الطبقات' : 'Chroma Key & Blending'}
                </span>
                <label className="flex items-center gap-1.5 text-[#E88224] font-semibold">
                  <input
                    type="checkbox"
                    checked={clip.chromaKey.enabled}
                    onChange={(e) =>
                      onUpdateClip(clip.id, (c) => ({
                        ...c,
                        chromaKey: { ...c.chromaKey, enabled: e.target.checked },
                      }))
                    }
                    className="accent-[#E88224]"
                  />
                  <span>{isAr ? 'تفعيل' : 'Active'}</span>
                </label>
              </div>

              <ParameterRow
                label={isAr ? 'الشفافية' : 'Opacity'}
                value={Math.round(clip.opacity * 100)}
                min={10}
                max={100}
                resetTo={100}
                onChange={(v) => onUpdateClip(clip.id, (c) => ({ ...c, opacity: v / 100 }))}
              />

              <label className="flex items-center justify-between gap-2 text-[11px] py-1">
                <span className="text-[#C5CDD9]">{isAr ? 'وضع المزج' : 'Blend Mode'}</span>
                <select
                  value={clip.blendMode}
                  onChange={(e) =>
                    onUpdateClip(clip.id, (c) => ({ ...c, blendMode: e.target.value as BlendMode }))
                  }
                  className="bg-[#191C22] text-[#E2E8F0] px-2 py-1 rounded-sm border border-[rgba(180,194,214,0.18)]"
                >
                  {BLEND_MODES.map((bm) => (
                    <option key={bm.id} value={bm.id}>
                      {isAr ? bm.labelAr : bm.labelEn}
                    </option>
                  ))}
                </select>
              </label>

              <div className="pt-2 border-t border-[rgba(180,194,214,0.14)] space-y-2">
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <label className="flex items-center justify-between gap-1.5 bg-[#1B1F26] px-2 py-1 rounded-sm border border-[rgba(180,194,214,0.14)]">
                    <span className="text-[#98A3B3]">{isAr ? 'اللون المعزول' : 'Key Color'}</span>
                    <input
                      type="color"
                      value={clip.chromaKey.color}
                      onChange={(e) =>
                        onUpdateClip(clip.id, (c) => ({
                          ...c,
                          chromaKey: { ...c.chromaKey, color: e.target.value },
                        }))
                      }
                      className="w-6 h-5 bg-transparent border-0 p-0"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-1.5 bg-[#1B1F26] px-2 py-1 rounded-sm border border-[rgba(180,194,214,0.14)]">
                    <span className="text-[#98A3B3]">{isAr ? 'الخلفية' : 'Backdrop'}</span>
                    <input
                      type="color"
                      value={clip.chromaKey.backdropColor}
                      onChange={(e) =>
                        onUpdateClip(clip.id, (c) => ({
                          ...c,
                          chromaKey: { ...c.chromaKey, backdropColor: e.target.value },
                        }))
                      }
                      className="w-6 h-5 bg-transparent border-0 p-0"
                    />
                  </label>
                </div>

                <ParameterRow
                  label={isAr ? 'درجة الحساسية' : 'Tolerance'}
                  value={clip.chromaKey.tolerance}
                  min={0}
                  max={100}
                  resetTo={28}
                  onChange={(v) =>
                    onUpdateClip(clip.id, (c) => ({
                      ...c,
                      chromaKey: { ...c.chromaKey, tolerance: v },
                    }))
                  }
                />
                <ParameterRow
                  label={isAr ? 'نعومة الحواف' : 'Softness'}
                  value={clip.chromaKey.softness}
                  min={0}
                  max={100}
                  resetTo={18}
                  onChange={(v) =>
                    onUpdateClip(clip.id, (c) => ({
                      ...c,
                      chromaKey: { ...c.chromaKey, softness: v },
                    }))
                  }
                />
                <ParameterRow
                  label={isAr ? 'إزالة الانعكاس' : 'Spill'}
                  value={clip.chromaKey.spill}
                  min={0}
                  max={100}
                  resetTo={35}
                  onChange={(v) =>
                    onUpdateClip(clip.id, (c) => ({
                      ...c,
                      chromaKey: { ...c.chromaKey, spill: v },
                    }))
                  }
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
