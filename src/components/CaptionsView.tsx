import React, { useRef, useState } from 'react';
import { Download, Loader2, Play, Plus, Subtitles, Trash2, Upload } from 'lucide-react';
import { CAPTION_STYLES, UI_COPY, formatShortTime } from '../data/presets';
import { CaptionItem, CaptionStyleId, Locale } from '../types/editor';

interface CaptionsViewProps {
  captions: CaptionItem[];
  currentTime: number;
  selectedCaptionId: string | null;
  locale: Locale;
  onSelectCaption: (id: string) => void;
  onAddCaption: () => void;
  onUpdateCaption: (id: string, patch: Partial<CaptionItem>) => void;
  onShiftAllCaptions?: (updates: { id: string; start: number; end: number }[]) => void;
  onDeleteCaption: (id: string) => void;
  onJumpTo: (time: number) => void;
  onImportSRT: (text: string) => void;
  onExportSRT: () => void;
  onExportVTT: () => void;
  onAutoTranscribeVideo?: (onStatus: (msg: string) => void) => Promise<{ count: number; error: string | null }>;
}

export function CaptionsView({
  captions,
  currentTime,
  selectedCaptionId,
  locale,
  onSelectCaption,
  onAddCaption,
  onUpdateCaption,
  onShiftAllCaptions,
  onDeleteCaption,
  onJumpTo,
  onImportSRT,
  onExportSRT,
  onExportVTT,
  onAutoTranscribeVideo,
}: CaptionsViewProps) {
  const copy = UI_COPY[locale];
  const fileRef = useRef<HTMLInputElement>(null);
  const [transcribing, setTranscribing] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [transcribeErr, setTranscribeErr] = useState<string | null>(null);
  const [offsetSec, setOffsetSec] = useState(0);
  const baseTimingsRef = useRef<Map<string, { start: number; end: number }>>(new Map());
  const sorted = [...captions].sort((a, b) => a.start - b.start);

  const applyCaptionOffset = (nextOffset: number) => {
    const clamped = Math.max(-2, Math.min(2, Number(nextOffset.toFixed(2))));
    if (!onShiftAllCaptions || captions.length === 0) {
      setOffsetSec(clamped);
      return;
    }
    // Capture base timings once when starting to shift (or if caption IDs changed)
    const idsMatch =
      baseTimingsRef.current.size === captions.length &&
      captions.every((c) => baseTimingsRef.current.has(c.id));
    if (offsetSec === 0 || !idsMatch) {
      const snap = new Map<string, { start: number; end: number }>();
      captions.forEach((c) => snap.set(c.id, { start: c.start, end: c.end }));
      baseTimingsRef.current = snap;
    }
    setOffsetSec(clamped);
    const updates = captions.map((c) => {
      const base = baseTimingsRef.current.get(c.id) || { start: c.start, end: c.end };
      const start = Math.max(0, Number((base.start + clamped).toFixed(3)));
      const end = Math.max(start + 0.15, Number((base.end + clamped).toFixed(3)));
      return { id: c.id, start, end };
    });
    onShiftAllCaptions(updates);
    if (clamped === 0) {
      baseTimingsRef.current.clear();
    }
  };

  const handleAutoTranscribe = async () => {
    if (!onAutoTranscribeVideo || transcribing) return;
    setTranscribing(true);
    setTranscribeErr(null);
    setStatusMsg(locale === 'ar' ? 'جاري تحليل صوت الفيديو…' : 'Analyzing video audio…');
    try {
      const res = await onAutoTranscribeVideo((m) => setStatusMsg(m));
      if (res.error) {
        setTranscribeErr(res.error);
      } else {
        setStatusMsg('');
      }
    } finally {
      setTranscribing(false);
    }
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    onImportSRT(text);
    e.target.value = '';
  };

  return (
    <div className="flex-1 overflow-y-auto studio-scroll bg-[#0D1117]">
      <div className="max-w-5xl mx-auto p-6 lg:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[rgba(148,163,184,0.14)]">
          <div className="space-y-1">
            <h1 className="text-xl font-semibold text-[#E6EDF3]">
              {locale === 'ar' ? 'استوديو الترجمات والنصوص العربية' : 'Arabic RTL & Subtitle Studio'}
            </h1>
            <p className="text-sm text-[#8B949E]">
              {locale === 'ar'
                ? 'فرّغ كلام الفيديو تلقائياً أو حرّر النصوص بتزامن لحظي، وصدّر أو استورد ملفات SRT و VTT.'
                : 'Auto-transcribe spoken video words or edit synced RTL captions and SRT / VTT files.'}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {onAutoTranscribeVideo && (
              <button
                type="button"
                disabled={transcribing}
                onClick={handleAutoTranscribe}
                className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded bg-[#87B95D] text-[#0D1117] hover:bg-[#97C96D] disabled:opacity-60 whitespace-nowrap"
              >
                {transcribing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Subtitles className="w-3.5 h-3.5" />
                )}
                <span>
                  {transcribing
                    ? locale === 'ar'
                      ? 'جاري التفريغ…'
                      : 'Transcribing…'
                    : locale === 'ar'
                      ? 'تفريغ كلام الفيديو'
                      : 'Auto-Transcribe'}
                </span>
              </button>
            )}
            <input ref={fileRef} type="file" accept=".srt,.vtt,.txt" className="hidden" onChange={handleFile} />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded bg-[#1A212C] hover:bg-[#212936] text-[#E6EDF3] border border-[rgba(148,163,184,0.18)] whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{copy.importSrt}</span>
            </button>
            <button
              type="button"
              onClick={onExportSRT}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded bg-[#1A212C] hover:bg-[#212936] text-[#E6EDF3] border border-[rgba(148,163,184,0.18)] whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-[#E59838]" />
              <span>{copy.exportSrt}</span>
            </button>
            <button
              type="button"
              onClick={onExportVTT}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded bg-[#1A212C] hover:bg-[#212936] text-[#E6EDF3] border border-[rgba(148,163,184,0.18)] whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-[#E59838]" />
              <span>{copy.exportVtt}</span>
            </button>
            <button
              type="button"
              onClick={onAddCaption}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded bg-[#E59838] text-[#0D1117] hover:bg-[#F0A84D] whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{copy.addCaption}</span>
            </button>
          </div>
        </div>

        {transcribing && statusMsg && (
          <div className="p-3 rounded-md bg-[#E59838]/12 border border-[#E59838]/40 text-xs text-[#F5D08A] flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}

        {transcribeErr && !transcribing && (
          <div className="p-3 rounded-md bg-rose-500/12 border border-rose-500/40 text-xs text-rose-200">
            {transcribeErr}
          </div>
        )}

        {sorted.length > 0 && onShiftAllCaptions && (
          <div className="p-4 rounded-md bg-[#141921] border border-[#E59838]/35 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <label htmlFor="captions-global-offset" className="font-semibold text-[#E6EDF3]">
                {locale === 'ar'
                  ? 'إزاحة توقيت الترجمة (Caption Offset) لجميع الجمل'
                  : 'Global Caption Offset (all lines)'}
              </label>
              <span dir="ltr" className="font-mono tabular-nums font-bold text-[#E59838]">
                {offsetSec > 0 ? `+${offsetSec.toFixed(2)}s` : `${offsetSec.toFixed(2)}s`}
              </span>
            </div>
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
              <button
                type="button"
                onClick={() => applyCaptionOffset(offsetSec - 0.2)}
                className="h-8 px-2.5 rounded bg-[#1A212C] hover:bg-[#252E3C] border border-[rgba(148,163,184,0.18)] text-[#E6EDF3] text-xs font-mono"
              >
                -0.2s
              </button>
              <button
                type="button"
                onClick={() => applyCaptionOffset(offsetSec - 0.05)}
                className="h-8 px-2 rounded bg-[#1A212C] hover:bg-[#252E3C] border border-[rgba(148,163,184,0.18)] text-[#C5CDD9] text-xs font-mono"
              >
                -0.05
              </button>
              <input
                id="captions-global-offset"
                type="range"
                min={-2}
                max={2}
                step={0.05}
                value={offsetSec}
                onChange={(e) => applyCaptionOffset(Number(e.target.value))}
                className="studio-range flex-1 min-w-[140px]"
              />
              <button
                type="button"
                onClick={() => applyCaptionOffset(offsetSec + 0.05)}
                className="h-8 px-2 rounded bg-[#1A212C] hover:bg-[#252E3C] border border-[rgba(148,163,184,0.18)] text-[#C5CDD9] text-xs font-mono"
              >
                +0.05
              </button>
              <button
                type="button"
                onClick={() => applyCaptionOffset(offsetSec + 0.2)}
                className="h-8 px-2.5 rounded bg-[#1A212C] hover:bg-[#252E3C] border border-[rgba(148,163,184,0.18)] text-[#E6EDF3] text-xs font-mono"
              >
                +0.2s
              </button>
              <button
                type="button"
                disabled={offsetSec === 0}
                onClick={() => applyCaptionOffset(0)}
                className="h-8 px-3 rounded bg-[#0D1117] hover:bg-[#1A212C] border border-[rgba(148,163,184,0.18)] text-[#C5CDD9] text-xs disabled:opacity-40"
              >
                {locale === 'ar' ? 'تصفير' : 'Reset'}
              </button>
            </div>
            <p className="text-[11px] text-[#8B949E]">
              {locale === 'ar'
                ? 'حرّك المنزلق لليمين (+) لتأخير جميع الترجمات بعد الصوت، أو لليسار (-) لتقديمها قبل الصوت.'
                : 'Drag right (+) to delay all captions later, or left (-) to bring them earlier.'}
            </p>
          </div>
        )}

        {sorted.length === 0 ? (
          <div className="py-12 text-center space-y-3 border border-[rgba(148,163,184,0.14)] rounded-md bg-[#141921]">
            <p className="text-sm text-[#8B949E]">{copy.noCaptionsYet}</p>
            <div className="flex items-center justify-center gap-2 flex-wrap">
              {onAutoTranscribeVideo && (
                <button
                  type="button"
                  disabled={transcribing}
                  onClick={handleAutoTranscribe}
                  className="px-4 py-2 text-xs font-semibold rounded bg-[#87B95D] text-[#0D1117] hover:bg-[#97C96D] disabled:opacity-60"
                >
                  {locale === 'ar' ? 'تفريغ كلام الفيديو تلقائياً' : 'Auto-Transcribe Video'}
                </button>
              )}
              <button
                type="button"
                onClick={onAddCaption}
                className="px-4 py-2 text-xs font-semibold rounded bg-[#E59838] text-[#0D1117]"
              >
                {copy.addCaption}
              </button>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-[rgba(148,163,184,0.14)] border border-[rgba(148,163,184,0.14)] rounded-md bg-[#141921]">
            {sorted.map((cap, idx) => {
              const active = cap.id === selectedCaptionId || (currentTime >= cap.start && currentTime <= cap.end);
              return (
                <div
                  key={cap.id}
                  onClick={() => onSelectCaption(cap.id)}
                  className={`p-4 space-y-3 transition-colors ${active ? 'bg-[#1A212C]' : 'hover:bg-[#171D26]'}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 text-xs">
                      <span className="font-mono tabular-nums text-[#8B949E] w-6">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onJumpTo(cap.start + 0.05);
                        }}
                        className="flex items-center gap-1 px-2 py-1 rounded bg-[#0D1117] text-[#E59838] hover:bg-[#212936] font-mono tabular-nums"
                        title={formatShortTime(cap.start)}
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>{formatShortTime(cap.start)}</span>
                      </button>
                      <span className="text-[#8B949E]">—</span>
                      <input
                        type="number"
                        step="0.05"
                        min={0}
                        value={cap.start}
                        onChange={(e) =>
                          onUpdateCaption(cap.id, {
                            start: Math.max(0, Number(e.target.value)),
                          })
                        }
                        className="w-20 bg-[#0D1117] text-[#E6EDF3] text-xs font-mono tabular-nums px-2 py-1 rounded border border-[rgba(148,163,184,0.16)]"
                      />
                      <span className="text-[#8B949E]">{locale === 'ar' ? 'إلى' : 'to'}</span>
                      <input
                        type="number"
                        step="0.05"
                        min={cap.start + 0.2}
                        value={cap.end}
                        onChange={(e) =>
                          onUpdateCaption(cap.id, {
                            end: Math.max(cap.start + 0.2, Number(e.target.value)),
                          })
                        }
                        className="w-20 bg-[#0D1117] text-[#E6EDF3] text-xs font-mono tabular-nums px-2 py-1 rounded border border-[rgba(148,163,184,0.16)]"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        value={cap.style}
                        onChange={(e) =>
                          onUpdateCaption(cap.id, { style: e.target.value as CaptionStyleId })
                        }
                        className="bg-[#0D1117] text-[#E6EDF3] text-xs px-2.5 py-1 rounded border border-[rgba(148,163,184,0.16)]"
                      >
                        {CAPTION_STYLES.map((st) => (
                          <option key={st.id} value={st.id}>
                            {locale === 'ar' ? st.labelAr : st.labelEn}
                          </option>
                        ))}
                      </select>

                      <input
                        type="color"
                        value={cap.color}
                        onChange={(e) => onUpdateCaption(cap.id, { color: e.target.value })}
                        className="w-8 h-7 rounded bg-[#0D1117] border border-[rgba(148,163,184,0.16)] p-0.5"
                      />

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteCaption(cap.id);
                        }}
                        className="p-1.5 rounded text-[#8B949E] hover:text-rose-400 hover:bg-rose-500/10"
                        aria-label={copy.delete}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <input
                    type="text"
                    dir="auto"
                    value={cap.text}
                    onChange={(e) => onUpdateCaption(cap.id, { text: e.target.value })}
                    className="w-full bg-[#0D1117] text-sm text-[#E6EDF3] px-3 py-2 rounded border border-[rgba(148,163,184,0.16)] focus:border-[#E59838]"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 text-xs">
                    <label className="flex items-center gap-3">
                      <span className="text-[#8B949E] whitespace-nowrap">
                        {locale === 'ar' ? 'الحجم' : 'Scale'}
                      </span>
                      <input
                        type="range"
                        min={0.7}
                        max={1.5}
                        step={0.05}
                        value={cap.fontScale}
                        onChange={(e) =>
                          onUpdateCaption(cap.id, { fontScale: Number(e.target.value) })
                        }
                        className="studio-range flex-1"
                      />
                      <span className="font-mono tabular-nums text-[#E6EDF3] w-10">
                        {cap.fontScale.toFixed(2)}x
                      </span>
                    </label>
                    <label className="flex items-center gap-3">
                      <span className="text-[#8B949E] whitespace-nowrap">
                        {locale === 'ar' ? 'الموضع الرأسي' : 'Vertical Pos'}
                      </span>
                      <input
                        type="range"
                        min={15}
                        max={92}
                        step={1}
                        value={cap.positionY}
                        onChange={(e) =>
                          onUpdateCaption(cap.id, { positionY: Number(e.target.value) })
                        }
                        className="studio-range flex-1"
                      />
                      <span className="font-mono tabular-nums text-[#E6EDF3] w-10">
                        {cap.positionY}%
                      </span>
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
