import React, { useRef } from 'react';
import {
  Check,
  ImagePlus,
  Mic,
  Music2,
  Play,
  Sparkles,
  Trash2,
  X,
  ZoomIn,
} from 'lucide-react';
import { FloatingPipCard, Locale, SpeakerLowerThird } from '../types/editor';
import { formatShortTime } from '../data/presets';

interface EditorialNewsSheetProps {
  open: boolean;
  locale: Locale;
  currentTime: number;
  duration: number;
  editorialSlowZoom: boolean;
  editorialDucking: boolean;
  floatingCards: FloatingPipCard[];
  speakerBadge?: SpeakerLowerThird;
  onClose: () => void;
  onSeek: (time: number) => void;
  onApplyFullSuite: () => void;
  onToggleSlowZoom: (enabled: boolean) => void;
  onToggleDucking: (enabled: boolean) => void;
  onAddFloatingCard: (file: File) => void;
  onUpdateFloatingCard: (id: string, patch: Partial<FloatingPipCard>) => void;
  onDeleteFloatingCard: (id: string) => void;
  onUpdateSpeakerBadge: (patch: Partial<SpeakerLowerThird>) => void;
}

export function EditorialNewsSheet({
  open,
  locale,
  currentTime,
  duration,
  editorialSlowZoom,
  editorialDucking,
  floatingCards,
  speakerBadge,
  onClose,
  onSeek,
  onApplyFullSuite,
  onToggleSlowZoom,
  onToggleDucking,
  onAddFloatingCard,
  onUpdateFloatingCard,
  onDeleteFloatingCard,
  onUpdateSpeakerBadge,
}: EditorialNewsSheetProps) {
  const isAr = locale === 'ar';
  const fileRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const badgeEnabled = Boolean(speakerBadge?.enabled);
  const badgeName = speakerBadge?.name ?? '';
  const badgeRole = speakerBadge?.role ?? '';
  const badgeStart = speakerBadge?.start ?? 0.4;
  const badgeEnd = speakerBadge?.end ?? Math.min(5.5, Math.max(2, duration));

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-50 bg-[#10121B] border-t border-white/12 rounded-t-3xl shadow-[0_-16px_50px_rgba(0,0,0,0.9)] flex flex-col max-h-[84dvh] overflow-hidden"
      role="dialog"
      aria-modal="false"
      aria-label={isAr ? 'أدوات قالب ريلز إخباري ووثائقي' : 'Editorial News Style Tools'}
    >
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            onAddFloatingCard(file);
            e.target.value = '';
          }
        }}
      />

      {/* Header */}
      <div className="shrink-0 px-4 pt-3 pb-2.5 flex items-center justify-between gap-2 border-b border-white/[0.07]">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/40 text-[#EF4444] flex items-center justify-center shrink-0">
            <Mic className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-extrabold text-white truncate">
              {isAr
                ? '🎙️ قالب ريلز إخباري ووثائقي (Editorial News Style)'
                : '🎙️ Editorial News Style'}
            </h2>
            <p className="text-[10.5px] text-[#98A0B3] truncate">
              {isAr
                ? 'ترجمة علوية 46px • أحمر متوهج #EF4444 (52px) • أرقام عملاقة 72px (#60A5FA→#2563EB)'
                : 'Upper captions 46px • Red #EF4444 (52px) • Giant 72px #60A5FA→#2563EB numbers'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={isAr ? 'إغلاق' : 'Close'}
          className="w-9 h-9 rounded-xl bg-white/8 hover:bg-white/15 text-[#D4D8E1] flex items-center justify-center shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 min-h-0 overflow-y-auto studio-scroll px-4 py-3.5 space-y-4">
        {/* One-Click Full Editorial Suite Apply */}
        <button
          type="button"
          onClick={onApplyFullSuite}
          className="w-full py-3 px-4 rounded-2xl bg-gradient-to-l from-[#EF4444] via-[#DC2626] to-[#B91C1C] hover:brightness-110 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-lg shadow-[#EF4444]/20 active:scale-[0.99] transition-all"
        >
          <Sparkles className="w-4 h-4" />
          <span>
            {isAr
              ? 'تطبيق القالب الكامل (ترجمة ذكية + زووم بطيء + انتقالات + موسيقى 12% + ووش 25%)'
              : 'Apply Full Editorial Suite (Captions + Zoom + Music 12% + Whoosh 25%)'}
          </span>
        </button>

        {/* Visual & Audio Quick Toggles */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onToggleSlowZoom(!editorialSlowZoom)}
            className={`p-3 rounded-2xl border flex items-center justify-between gap-2.5 text-start transition-colors ${
              editorialSlowZoom
                ? 'bg-[#EF4444]/12 border-[#EF4444]/70'
                : 'bg-[#15171F] border-white/10 hover:border-white/25'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <ZoomIn className="w-4 h-4 text-[#EF4444] shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">
                  {isAr ? 'تكبير تدريجي بطيء' : 'Slow Zoom In'}
                </div>
                <div className="text-[10px] text-[#98A0B3] truncate" dir="ltr">
                  1.0 → 1.06
                </div>
              </div>
            </div>
            <span
              className={`shrink-0 px-2 py-0.5 rounded-lg text-[10px] font-extrabold ${
                editorialSlowZoom ? 'bg-[#EF4444] text-white' : 'bg-white/10 text-[#98A0B3]'
              }`}
            >
              {editorialSlowZoom ? (isAr ? 'مفعّل' : 'ON') : isAr ? 'إيقاف' : 'OFF'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onToggleDucking(!editorialDucking)}
            className={`p-3 rounded-2xl border flex items-center justify-between gap-2.5 text-start transition-colors ${
              editorialDucking
                ? 'bg-[#38BDF8]/12 border-[#38BDF8]/70'
                : 'bg-[#15171F] border-white/10 hover:border-white/25'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Music2 className="w-4 h-4 text-[#38BDF8] shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">
                  {isAr ? 'موسيقى وثائقية (Auto-Ducking)' : 'Doc Music Auto-Ducking'}
                </div>
                <div className="text-[10px] text-[#98A0B3] truncate">
                  {isAr ? '12% خلفية • صوت المتحدث 100%' : '12% bed • Voice 100%'}
                </div>
              </div>
            </div>
            <span
              className={`shrink-0 px-2 py-0.5 rounded-lg text-[10px] font-extrabold ${
                editorialDucking ? 'bg-[#38BDF8] text-[#090A0F]' : 'bg-white/10 text-[#98A0B3]'
              }`}
            >
              {editorialDucking ? (isAr ? 'مفعّل' : 'ON') : isAr ? 'إيقاف' : 'OFF'}
            </span>
          </button>
        </div>

        {/* Floating PiP Card Tool */}
        <section className="p-3.5 rounded-2xl bg-[#15171F] border border-white/10 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-xs font-extrabold text-white flex items-center gap-1.5">
                <ImagePlus className="w-4 h-4 text-[#E2C275]" />
                <span>
                  {isAr
                    ? 'إدراج بطاقة صورة منبثقة (Floating PiP Card)'
                    : 'Floating PiP Image Card'}
                </span>
              </h3>
              <p className="text-[10.5px] text-[#98A0B3] mt-0.5">
                {isAr
                  ? 'تظهر بالوسط داخل إطار مربع rounded-2xl وحد أبيض رفيع مع صوت ووش ناعم (25%)'
                  : 'Center square rounded-2xl card with thin white border & 25% soft whoosh SFX'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="shrink-0 h-9 px-3 rounded-xl bg-[#E2C275] hover:bg-[#ECD08B] text-[#090A0F] text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>{isAr ? 'اختر صورة' : 'Add Image'}</span>
            </button>
          </div>

          {floatingCards.length === 0 ? (
            <div className="py-3 px-3 rounded-xl bg-[#090A0F]/65 border border-dashed border-white/12 text-center text-[11px] text-[#8B949E]">
              {isAr
                ? `لا توجد بطاقات بعد — سيتم إدراجها عند المؤشر (${formatShortTime(currentTime)})`
                : `No cards yet — added at playhead (${formatShortTime(currentTime)})`}
            </div>
          ) : (
            <div className="space-y-2">
              {floatingCards.map((card) => (
                <div
                  key={card.id}
                  className="p-2.5 rounded-xl bg-[#090A0F] border border-white/10 flex items-center gap-2.5"
                >
                  <img
                    src={card.imageUrl}
                    alt={card.name}
                    className="w-11 h-11 rounded-xl object-cover border border-white/60 shrink-0"
                  />
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="text-[11px] font-bold text-white truncate">{card.name}</div>
                    <div className="flex items-center gap-2 text-[10px] text-[#98A0B3]">
                      <label className="inline-flex items-center gap-1">
                        <span>{isAr ? 'من' : 'In'}</span>
                        <input
                          type="number"
                          step={0.1}
                          min={0}
                          max={Math.max(0.5, card.end - 0.3)}
                          value={Number(card.start.toFixed(1))}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            onUpdateFloatingCard(card.id, {
                              start: Math.min(val, Math.max(0, card.end - 0.4)),
                            });
                          }}
                          dir="ltr"
                          className="w-14 h-6 px-1.5 rounded bg-[#15171F] border border-white/10 text-white font-mono text-[10px]"
                        />
                      </label>
                      <label className="inline-flex items-center gap-1">
                        <span>{isAr ? 'إلى' : 'Out'}</span>
                        <input
                          type="number"
                          step={0.1}
                          min={card.start + 0.4}
                          max={Math.max(card.start + 2, duration + 10)}
                          value={Number(card.end.toFixed(1))}
                          onChange={(e) => {
                            const val = Math.max(card.start + 0.4, Number(e.target.value) || card.end);
                            onUpdateFloatingCard(card.id, { end: val });
                          }}
                          dir="ltr"
                          className="w-14 h-6 px-1.5 rounded bg-[#15171F] border border-white/10 text-white font-mono text-[10px]"
                        />
                      </label>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onSeek(card.start)}
                      title={isAr ? 'معاينة' : 'Preview'}
                      className="w-8 h-8 rounded-lg bg-white/8 hover:bg-white/15 text-[#E2C275] flex items-center justify-center"
                    >
                      <Play className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteFloatingCard(card.id)}
                      title={isAr ? 'حذف' : 'Delete'}
                      className="w-8 h-8 rounded-lg bg-rose-500/12 hover:bg-rose-500/25 text-rose-300 flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Speaker Lower Third Badge */}
        <section className="p-3.5 rounded-2xl bg-[#15171F] border border-white/10 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-xs font-extrabold text-white flex items-center gap-1.5">
                <Mic className="w-4 h-4 text-[#EF4444]" />
                <span>
                  {isAr ? 'شريط تعريف المتحدث (Lower Third Badge)' : 'Speaker Lower Third Badge'}
                </span>
              </h3>
              <p className="text-[10.5px] text-[#98A0B3] mt-0.5">
                {isAr
                  ? 'شريط زجاجي شبه شفاف على يمين الشاشة مع أيقونة ميكروفون'
                  : 'Semi-transparent glass badge on right side with mic icon'}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateSpeakerBadge({
                  enabled: !badgeEnabled,
                  name: badgeName || (isAr ? 'المتحدث الرئيسي' : 'Speaker'),
                  role: badgeRole,
                  start: badgeStart,
                  end: badgeEnd,
                })
              }
              className={`shrink-0 h-8 px-3 rounded-xl text-[11px] font-extrabold inline-flex items-center gap-1 ${
                badgeEnabled
                  ? 'bg-[#EF4444] text-white'
                  : 'bg-white/10 text-[#B8BFCE] hover:text-white'
              }`}
            >
              {badgeEnabled && <Check className="w-3.5 h-3.5" />}
              <span>{badgeEnabled ? (isAr ? 'مفعّل' : 'ON') : isAr ? 'تفعيل' : 'Enable'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              dir="auto"
              value={badgeName}
              onChange={(e) =>
                onUpdateSpeakerBadge({
                  enabled: badgeEnabled || e.target.value.trim().length > 0,
                  name: e.target.value,
                  role: badgeRole,
                  start: badgeStart,
                  end: badgeEnd,
                })
              }
              placeholder={isAr ? 'اسم المتحدث (مثال: د. أحمد خالد)' : 'Speaker Name'}
              className="h-9 px-3 rounded-xl bg-[#090A0F] border border-white/10 focus:border-[#EF4444]/65 focus:outline-none text-xs text-white placeholder:text-[#6E768A]"
            />
            <input
              type="text"
              dir="auto"
              value={badgeRole}
              onChange={(e) =>
                onUpdateSpeakerBadge({
                  enabled: badgeEnabled,
                  name: badgeName || (isAr ? 'المتحدث الرئيسي' : 'Speaker'),
                  role: e.target.value,
                  start: badgeStart,
                  end: badgeEnd,
                })
              }
              placeholder={isAr ? 'الصفة (اختياري — مثال: محلل اقتصادي)' : 'Role / Title (optional)'}
              className="h-9 px-3 rounded-xl bg-[#090A0F] border border-white/10 focus:border-[#EF4444]/65 focus:outline-none text-xs text-white placeholder:text-[#6E768A]"
            />
          </div>

          <div className="flex items-center gap-3 text-[11px] text-[#98A0B3]">
            <label className="inline-flex items-center gap-1.5">
              <span>{isAr ? 'يظهر من:' : 'Start:'}</span>
              <input
                type="number"
                step={0.1}
                min={0}
                value={Number(badgeStart.toFixed(1))}
                onChange={(e) =>
                  onUpdateSpeakerBadge({
                    enabled: badgeEnabled,
                    name: badgeName || (isAr ? 'المتحدث الرئيسي' : 'Speaker'),
                    role: badgeRole,
                    start: Math.max(0, Number(e.target.value) || 0),
                    end: Math.max(badgeEnd, (Number(e.target.value) || 0) + 1),
                  })
                }
                dir="ltr"
                className="w-16 h-7 px-2 rounded-lg bg-[#090A0F] border border-white/10 text-white font-mono text-[11px]"
              />
            </label>
            <label className="inline-flex items-center gap-1.5">
              <span>{isAr ? 'حتى:' : 'End:'}</span>
              <input
                type="number"
                step={0.1}
                min={badgeStart + 0.5}
                value={Number(badgeEnd.toFixed(1))}
                onChange={(e) =>
                  onUpdateSpeakerBadge({
                    enabled: badgeEnabled,
                    name: badgeName || (isAr ? 'المتحدث الرئيسي' : 'Speaker'),
                    role: badgeRole,
                    start: badgeStart,
                    end: Math.max(badgeStart + 0.5, Number(e.target.value) || badgeEnd),
                  })
                }
                dir="ltr"
                className="w-16 h-7 px-2 rounded-lg bg-[#090A0F] border border-white/10 text-white font-mono text-[11px]"
              />
            </label>
            <button
              type="button"
              onClick={() => onSeek(badgeStart)}
              className="ms-auto h-7 px-2.5 rounded-lg bg-white/8 hover:bg-white/15 text-[#E2C275] text-[10.5px] font-bold inline-flex items-center gap-1"
            >
              <Play className="w-3 h-3" />
              <span>{isAr ? 'معاينة' : 'Preview'}</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
