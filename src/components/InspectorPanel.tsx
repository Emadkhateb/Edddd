import React from 'react';
import { Activity, RotateCcw, Wand2 } from 'lucide-react';
import {
  BLEND_MODES,
  DEFAULT_GRADE,
  LUT_PRESETS,
  SPEED_PRESETS,
  TRANSITION_OPTIONS,
  UI_COPY,
} from '../data/presets';
import {
  AudioTrackState,
  BlendMode,
  ColorGrade,
  InspectorTab,
  Locale,
  SpeedRampId,
  TransitionType,
  VideoClip,
} from '../types/editor';
import { ScopesPanel } from './ScopesPanel';

interface InspectorPanelProps {
  activeTab: InspectorTab;
  onTabChange: (tab: InspectorTab) => void;
  clip: VideoClip | null;
  audio: AudioTrackState;
  sourceCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  renderTick: number;
  locale: Locale;
  onUpdateClip: (id: string, updater: (clip: VideoClip) => VideoClip) => void;
  onUpdateAudio: (updater: (audio: AudioTrackState) => AudioTrackState) => void;
  onAutoColor: () => void;
  onDetectBeats: () => void;
  onDetectSilence: () => void;
}

function SliderRow({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (next: number) => void;
}) {
  return (
    <label className="block space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-[#8B949E]">{label}</span>
        <span className="font-mono tabular-nums text-[#E6EDF3]">
          {step < 1 ? value.toFixed(2) : Math.round(value)}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="studio-range w-full"
      />
    </label>
  );
}

export function InspectorPanel({
  activeTab,
  onTabChange,
  clip,
  audio,
  sourceCanvasRef,
  renderTick,
  locale,
  onUpdateClip,
  onUpdateAudio,
  onAutoColor,
  onDetectBeats,
  onDetectSilence,
}: InspectorPanelProps) {
  const copy = UI_COPY[locale];

  const tabs: { id: InspectorTab; label: string }[] = [
    { id: 'color', label: copy.tabColor },
    { id: 'motion', label: copy.tabMotion },
    { id: 'composite', label: copy.tabComposite },
    { id: 'audio', label: copy.tabAudio },
    { id: 'scopes', label: copy.tabScopes },
  ];

  const patchGrade = (patch: Partial<ColorGrade>) => {
    if (!clip) return;
    onUpdateClip(clip.id, (c) => ({ ...c, grade: { ...c.grade, ...patch } }));
  };

  return (
    <aside className="w-full lg:w-[340px] xl:w-[360px] shrink-0 bg-[#141921] border-s border-[rgba(148,163,184,0.14)] flex flex-col min-h-0">
      {/* Inspector Tab Strip */}
      <div className="px-3 pt-2.5 border-b border-[rgba(148,163,184,0.14)] flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`relative px-2.5 pb-2.5 pt-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                isActive ? 'text-[#E59838]' : 'text-[#8B949E] hover:text-[#E6EDF3]'
              }`}
            >
              {tab.label}
              {isActive && <span className="absolute inset-x-1 bottom-0 h-[2px] bg-[#E59838]" />}
            </button>
          );
        })}
      </div>

      {/* Scrollable Inspector Body */}
      <div className="flex-1 overflow-y-auto studio-scroll p-4 space-y-5">
        {activeTab === 'scopes' ? (
          <ScopesPanel sourceCanvasRef={sourceCanvasRef} renderTick={renderTick} locale={locale} />
        ) : activeTab === 'audio' ? (
          <div className="space-y-5">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-[#E6EDF3]">
                {locale === 'ar' ? 'إعدادات المسار الصوتي' : 'Audio Track Mixer'}
              </h3>
              <p className="text-xs text-[#8B949E] truncate">{audio.name}</p>
            </div>

            <SliderRow
              label={locale === 'ar' ? 'مستوى الصوت الرئيسي' : 'Master Volume'}
              value={Math.round(audio.volume * 100)}
              min={0}
              max={100}
              unit="%"
              onChange={(v) => onUpdateAudio((a) => ({ ...a, volume: v / 100 }))}
            />
            <SliderRow
              label={locale === 'ar' ? 'تلاشي الدخول' : 'Fade In'}
              value={audio.fadeIn}
              min={0}
              max={4}
              step={0.1}
              unit="s"
              onChange={(v) => onUpdateAudio((a) => ({ ...a, fadeIn: v }))}
            />
            <SliderRow
              label={locale === 'ar' ? 'تلاشي الخروج' : 'Fade Out'}
              value={audio.fadeOut}
              min={0}
              max={4}
              step={0.1}
              unit="s"
              onChange={(v) => onUpdateAudio((a) => ({ ...a, fadeOut: v }))}
            />

            <label className="flex items-center justify-between text-xs py-2 border-t border-[rgba(148,163,184,0.12)]">
              <span className="text-[#8B949E]">{locale === 'ar' ? 'كتم الصوت الرئيسي' : 'Mute Audio Track'}</span>
              <input
                type="checkbox"
                checked={audio.muted}
                onChange={(e) => onUpdateAudio((a) => ({ ...a, muted: e.target.checked }))}
                className="accent-[#E59838] w-4 h-4"
              />
            </label>

            {clip && (
              <div className="pt-3 border-t border-[rgba(148,163,184,0.12)] space-y-3">
                <h4 className="text-xs font-semibold text-[#E6EDF3]">
                  {locale === 'ar' ? `صوت اللقطة: ${clip.name}` : `Clip Audio: ${clip.name}`}
                </h4>
                <SliderRow
                  label={locale === 'ar' ? 'مستوى اللقطة' : 'Clip Gain'}
                  value={Math.round(clip.volume * 100)}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(v) => onUpdateClip(clip.id, (c) => ({ ...c, volume: v / 100 }))}
                />
              </div>
            )}

            <div className="pt-3 border-t border-[rgba(148,163,184,0.12)] space-y-2">
              <h4 className="text-xs font-semibold text-[#E6EDF3]">
                {locale === 'ar' ? 'تحليل الإيقاع والصمت' : 'Audio Analysis'}
              </h4>
              <p className="text-xs text-[#8B949E] leading-relaxed">
                {locale === 'ar'
                  ? 'يضيف علامات التقاط تلقائية عند نبضات الإيقاع أو مناطق الصمت على المخطط الزمني.'
                  : 'Drops snap markers at rhythmic peaks or detected quiet intervals on the timeline.'}
              </p>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={onDetectBeats}
                  className="flex items-center justify-center gap-1.5 py-2 px-3 rounded bg-[#1A212C] hover:bg-[#212936] text-xs font-medium text-[#E6EDF3] border border-[rgba(148,163,184,0.18)]"
                >
                  <Activity className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{copy.detectBeats}</span>
                </button>
                <button
                  type="button"
                  onClick={onDetectSilence}
                  className="py-2 px-3 rounded bg-[#1A212C] hover:bg-[#212936] text-xs font-medium text-[#E6EDF3] border border-[rgba(148,163,184,0.18)]"
                >
                  {copy.detectSilence}
                </button>
              </div>
            </div>
          </div>
        ) : !clip ? (
          <div className="py-10 text-center text-xs text-[#8B949E] leading-relaxed">
            {copy.noClipSelected}
          </div>
        ) : activeTab === 'color' ? (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#E6EDF3] truncate">{clip.name}</span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onAutoColor}
                  className="flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded bg-[#E59838]/15 text-[#E59838] hover:bg-[#E59838]/25 transition-colors whitespace-nowrap"
                >
                  <Wand2 className="w-3 h-3" />
                  <span>{locale === 'ar' ? 'تلقائي' : 'Auto'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => patchGrade({ ...DEFAULT_GRADE })}
                  title={copy.resetGrade}
                  className="p-1.5 rounded bg-[#1A212C] text-[#8B949E] hover:text-[#E6EDF3]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* LUT Presets */}
            <div className="space-y-2">
              <span className="text-xs font-medium text-[#8B949E]">
                {locale === 'ar' ? 'أنماط الألوان (LUTs)' : 'Look Presets (LUTs)'}
              </span>
              <div className="grid grid-cols-3 gap-2">
                {LUT_PRESETS.map((lut) => {
                  const active = clip.grade.lutId === lut.id;
                  return (
                    <button
                      key={lut.id}
                      type="button"
                      onClick={() => patchGrade({ ...DEFAULT_GRADE, ...lut.values, lutId: lut.id })}
                      className={`p-1.5 rounded border text-center transition-colors ${
                        active
                          ? 'border-[#E59838] bg-[#E59838]/10 text-[#E6EDF3]'
                          : 'border-[rgba(148,163,184,0.14)] bg-[#0D1117] text-[#8B949E] hover:text-[#E6EDF3]'
                      }`}
                    >
                      <span
                        className="block h-5 w-full rounded-sm mb-1"
                        style={{ background: lut.swatch }}
                      />
                      <span className="block text-[10px] font-medium truncate">
                        {locale === 'ar' ? lut.labelAr : lut.labelEn}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Color Sliders */}
            <div className="space-y-3.5 pt-2 border-t border-[rgba(148,163,184,0.12)]">
              <SliderRow
                label={locale === 'ar' ? 'التعرّض الضوئي' : 'Exposure'}
                value={clip.grade.exposure}
                min={-100}
                max={100}
                onChange={(v) => patchGrade({ exposure: v, lutId: 'custom' })}
              />
              <SliderRow
                label={locale === 'ar' ? 'التباين' : 'Contrast'}
                value={clip.grade.contrast}
                min={-100}
                max={100}
                onChange={(v) => patchGrade({ contrast: v, lutId: 'custom' })}
              />
              <SliderRow
                label={locale === 'ar' ? 'الإضاءات العالية' : 'Highlights'}
                value={clip.grade.highlights}
                min={-100}
                max={100}
                onChange={(v) => patchGrade({ highlights: v, lutId: 'custom' })}
              />
              <SliderRow
                label={locale === 'ar' ? 'الظلال' : 'Shadows'}
                value={clip.grade.shadows}
                min={-100}
                max={100}
                onChange={(v) => patchGrade({ shadows: v, lutId: 'custom' })}
              />
              <SliderRow
                label={locale === 'ar' ? 'التشبّع اللوني' : 'Saturation'}
                value={clip.grade.saturation}
                min={-100}
                max={100}
                onChange={(v) => patchGrade({ saturation: v, lutId: 'custom' })}
              />
              <SliderRow
                label={locale === 'ar' ? 'حرارة اللون' : 'Temperature'}
                value={clip.grade.temperature}
                min={-100}
                max={100}
                onChange={(v) => patchGrade({ temperature: v, lutId: 'custom' })}
              />
              <SliderRow
                label={locale === 'ar' ? 'الصبغة (أخضر/أرجواني)' : 'Tint'}
                value={clip.grade.tint}
                min={-100}
                max={100}
                onChange={(v) => patchGrade({ tint: v, lutId: 'custom' })}
              />
              <SliderRow
                label={locale === 'ar' ? 'بهتان سينمائي' : 'Matte Fade'}
                value={clip.grade.fade}
                min={0}
                max={100}
                onChange={(v) => patchGrade({ fade: v, lutId: 'custom' })}
              />
              <SliderRow
                label={locale === 'ar' ? 'تعتيم الحواف' : 'Vignette'}
                value={clip.grade.vignette}
                min={0}
                max={100}
                onChange={(v) => patchGrade({ vignette: v, lutId: 'custom' })}
              />
              <SliderRow
                label={locale === 'ar' ? 'حبيبات الفيلم' : 'Film Grain'}
                value={clip.grade.grain}
                min={0}
                max={100}
                onChange={(v) => patchGrade({ grain: v, lutId: 'custom' })}
              />
            </div>
          </div>
        ) : activeTab === 'motion' ? (
          <div className="space-y-5">
            <div className="space-y-2">
              <span className="text-xs font-medium text-[#8B949E]">
                {locale === 'ar' ? 'الانتقال عند دخول اللقطة' : 'Transition In'}
              </span>
              <select
                value={clip.transitionIn}
                onChange={(e) =>
                  onUpdateClip(clip.id, (c) => ({ ...c, transitionIn: e.target.value as TransitionType }))
                }
                className="w-full bg-[#0D1117] text-[#E6EDF3] text-xs px-3 py-2 rounded border border-[rgba(148,163,184,0.18)]"
              >
                {TRANSITION_OPTIONS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {locale === 'ar' ? t.labelAr : t.labelEn}
                  </option>
                ))}
              </select>
              {clip.transitionIn !== 'none' && (
                <SliderRow
                  label={locale === 'ar' ? 'مدة الانتقال' : 'Transition Duration'}
                  value={clip.transitionDuration}
                  min={0.2}
                  max={1.8}
                  step={0.05}
                  unit="s"
                  onChange={(v) => onUpdateClip(clip.id, (c) => ({ ...c, transitionDuration: v }))}
                />
              )}
            </div>

            <div className="space-y-2 pt-3 border-t border-[rgba(148,163,184,0.12)]">
              <span className="text-xs font-medium text-[#8B949E]">
                {locale === 'ar' ? 'منحنى السرعة (Speed Ramp)' : 'Speed Ramp Preset'}
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {SPEED_PRESETS.map((sp) => {
                  const active = clip.motion.speedRamp === sp.id;
                  return (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() =>
                        onUpdateClip(clip.id, (c) => ({
                          ...c,
                          motion: { ...c.motion, speedRamp: sp.id as SpeedRampId, speed: sp.speed },
                        }))
                      }
                      className={`p-2 rounded border text-start transition-colors ${
                        active
                          ? 'border-[#E59838] bg-[#E59838]/12 text-[#E6EDF3]'
                          : 'border-[rgba(148,163,184,0.14)] bg-[#0D1117] text-[#8B949E] hover:text-[#E6EDF3]'
                      }`}
                    >
                      <div className="text-[11px] font-semibold truncate">
                        {locale === 'ar' ? sp.labelAr : sp.labelEn}
                      </div>
                      <div className="text-[10px] text-[#8B949E] truncate">
                        {locale === 'ar' ? sp.descAr : sp.descEn}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3.5 pt-3 border-t border-[rgba(148,163,184,0.12)]">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#8B949E]">{locale === 'ar' ? 'طريقة الملاءمة' : 'Fit Mode'}</span>
                <div className="flex gap-1 p-0.5 rounded bg-[#0D1117] border border-[rgba(148,163,184,0.14)]">
                  {(['cover', 'contain'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() =>
                        onUpdateClip(clip.id, (c) => ({ ...c, motion: { ...c.motion, fitMode: m } }))
                      }
                      className={`px-2.5 py-1 text-[11px] rounded ${
                        clip.motion.fitMode === m ? 'bg-[#212936] text-[#E6EDF3]' : 'text-[#8B949E]'
                      }`}
                    >
                      {m === 'cover'
                        ? locale === 'ar'
                          ? 'ملء'
                          : 'Cover'
                        : locale === 'ar'
                          ? 'احتواء'
                          : 'Fit'}
                    </button>
                  ))}
                </div>
              </div>

              <SliderRow
                label={locale === 'ar' ? 'تكبير البداية' : 'Start Scale'}
                value={clip.motion.scaleStart}
                min={0.7}
                max={2.0}
                step={0.02}
                unit="x"
                onChange={(v) =>
                  onUpdateClip(clip.id, (c) => ({ ...c, motion: { ...c.motion, scaleStart: v } }))
                }
              />
              <SliderRow
                label={locale === 'ar' ? 'تكبير النهاية' : 'End Scale'}
                value={clip.motion.scaleEnd}
                min={0.7}
                max={2.0}
                step={0.02}
                unit="x"
                onChange={(v) =>
                  onUpdateClip(clip.id, (c) => ({ ...c, motion: { ...c.motion, scaleEnd: v } }))
                }
              />
              <SliderRow
                label={locale === 'ar' ? 'تحريك أفقي (النهاية)' : 'Pan X (End)'}
                value={clip.motion.panXEnd}
                min={-25}
                max={25}
                unit="%"
                onChange={(v) =>
                  onUpdateClip(clip.id, (c) => ({ ...c, motion: { ...c.motion, panXEnd: v } }))
                }
              />
              <SliderRow
                label={locale === 'ar' ? 'تحريك عمودي (النهاية)' : 'Pan Y (End)'}
                value={clip.motion.panYEnd}
                min={-25}
                max={25}
                unit="%"
                onChange={(v) =>
                  onUpdateClip(clip.id, (c) => ({ ...c, motion: { ...c.motion, panYEnd: v } }))
                }
              />
              <SliderRow
                label={locale === 'ar' ? 'الدوران' : 'Rotation'}
                value={clip.motion.rotation}
                min={-180}
                max={180}
                unit="°"
                onChange={(v) =>
                  onUpdateClip(clip.id, (c) => ({ ...c, motion: { ...c.motion, rotation: v } }))
                }
              />
            </div>
          </div>
        ) : (
          /* Composite & Live Chroma Key */
          <div className="space-y-5">
            <div className="space-y-3.5">
              <SliderRow
                label={locale === 'ar' ? 'الشفافية' : 'Opacity'}
                value={Math.round(clip.opacity * 100)}
                min={10}
                max={100}
                unit="%"
                onChange={(v) => onUpdateClip(clip.id, (c) => ({ ...c, opacity: v / 100 }))}
              />

              <label className="block space-y-1.5">
                <span className="text-xs text-[#8B949E]">
                  {locale === 'ar' ? 'وضع مزج الطبقات' : 'Composite Blend Mode'}
                </span>
                <select
                  value={clip.blendMode}
                  onChange={(e) =>
                    onUpdateClip(clip.id, (c) => ({ ...c, blendMode: e.target.value as BlendMode }))
                  }
                  className="w-full bg-[#0D1117] text-[#E6EDF3] text-xs px-3 py-2 rounded border border-[rgba(148,163,184,0.18)]"
                >
                  {BLEND_MODES.map((bm) => (
                    <option key={bm.id} value={bm.id}>
                      {locale === 'ar' ? bm.labelAr : bm.labelEn}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="pt-4 border-t border-[rgba(148,163,184,0.12)] space-y-3.5">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-semibold text-[#E6EDF3]">
                    {locale === 'ar' ? 'إزالة الخلفية اللونية (كروما)' : 'Live Chroma Key'}
                  </h4>
                  <p className="text-[11px] text-[#8B949E]">
                    {locale === 'ar' ? 'عزل لون محدّد لحظياً مع تنعيم الحواف' : 'Pixel-level keying with edge feathering'}
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={clip.chromaKey.enabled}
                  onChange={(e) =>
                    onUpdateClip(clip.id, (c) => ({
                      ...c,
                      chromaKey: { ...c.chromaKey, enabled: e.target.checked },
                    }))
                  }
                  className="accent-[#E59838] w-4 h-4"
                />
              </div>

              {clip.chromaKey.enabled && (
                <div className="space-y-3.5 pt-1">
                  <div className="grid grid-cols-2 gap-3">
                    <label className="space-y-1 text-xs">
                      <span className="text-[#8B949E] block">
                        {locale === 'ar' ? 'اللون المراد عزله' : 'Key Color'}
                      </span>
                      <input
                        type="color"
                        value={clip.chromaKey.color}
                        onChange={(e) =>
                          onUpdateClip(clip.id, (c) => ({
                            ...c,
                            chromaKey: { ...c.chromaKey, color: e.target.value },
                          }))
                        }
                        className="w-full h-9 rounded border border-[rgba(148,163,184,0.2)] bg-[#0D1117] p-1"
                      />
                    </label>

                    <label className="space-y-1 text-xs">
                      <span className="text-[#8B949E] block">
                        {locale === 'ar' ? 'لون الخلفية البديل' : 'Backdrop Color'}
                      </span>
                      <input
                        type="color"
                        value={clip.chromaKey.backdropColor}
                        onChange={(e) =>
                          onUpdateClip(clip.id, (c) => ({
                            ...c,
                            chromaKey: { ...c.chromaKey, backdropColor: e.target.value },
                          }))
                        }
                        className="w-full h-9 rounded border border-[rgba(148,163,184,0.2)] bg-[#0D1117] p-1"
                      />
                    </label>
                  </div>

                  <SliderRow
                    label={locale === 'ar' ? 'الحساسية (Tolerance)' : 'Tolerance'}
                    value={clip.chromaKey.tolerance}
                    min={0}
                    max={100}
                    onChange={(v) =>
                      onUpdateClip(clip.id, (c) => ({
                        ...c,
                        chromaKey: { ...c.chromaKey, tolerance: v },
                      }))
                    }
                  />
                  <SliderRow
                    label={locale === 'ar' ? 'نعومة الحواف' : 'Edge Softness'}
                    value={clip.chromaKey.softness}
                    min={0}
                    max={100}
                    onChange={(v) =>
                      onUpdateClip(clip.id, (c) => ({
                        ...c,
                        chromaKey: { ...c.chromaKey, softness: v },
                      }))
                    }
                  />
                  <SliderRow
                    label={locale === 'ar' ? 'تقليل انعكاس اللون' : 'Spill Suppression'}
                    value={clip.chromaKey.spill}
                    min={0}
                    max={100}
                    onChange={(v) =>
                      onUpdateClip(clip.id, (c) => ({
                        ...c,
                        chromaKey: { ...c.chromaKey, spill: v },
                      }))
                    }
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
