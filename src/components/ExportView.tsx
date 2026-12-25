import React, { useState } from 'react';
import { Camera, CheckCircle2, FileCode2, FileJson, Film, Subtitles } from 'lucide-react';
import { ASPECT_RATIOS, UI_COPY, formatShortTime } from '../data/presets';
import { AspectRatio, Locale, ProjectState } from '../types/editor';

interface ExportViewProps {
  project: ProjectState;
  duration: number;
  locale: Locale;
  onUpdateTitle: (title: string) => void;
  onAspectChange: (ratio: AspectRatio) => void;
  onExportWebM: (onProgress: (pct: number) => void) => Promise<boolean>;
  onExportPNG: () => void;
  onExportSRT: () => void;
  onExportVTT: () => void;
  onExportEDL: () => void;
  onExportJSON: () => void;
}

export function ExportView({
  project,
  duration,
  locale,
  onUpdateTitle,
  onAspectChange,
  onExportWebM,
  onExportPNG,
  onExportSRT,
  onExportVTT,
  onExportEDL,
  onExportJSON,
}: ExportViewProps) {
  const copy = UI_COPY[locale];
  const [rendering, setRendering] = useState(false);
  const [progress, setProgress] = useState(0);
  const [doneMsg, setDoneMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');

  const ratioObj = ASPECT_RATIOS.find((r) => r.id === project.aspectRatio) || ASPECT_RATIOS[0];

  const handleWebM = async () => {
    setDoneMsg('');
    setErrMsg('');
    setRendering(true);
    setProgress(2);
    try {
      const ok = await onExportWebM((pct) => setProgress(pct));
      if (ok) {
        setDoneMsg(copy.downloadReady);
      } else {
        setErrMsg(
          locale === 'ar'
            ? 'المتصفح لا يدعم تسجيل الفيديو حالياً. يمكنك حفظ الإطار كصورة أو تصدير قائمة التقطيع.'
            : 'WebM MediaRecorder is unavailable in this browser. Try PNG or EDL export.'
        );
      }
    } finally {
      setRendering(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto studio-scroll bg-[#0D1117]">
      <div className="max-w-5xl mx-auto p-6 lg:p-8 space-y-8">
        <div className="space-y-1 pb-4 border-b border-[rgba(148,163,184,0.14)]">
          <h1 className="text-xl font-semibold text-[#E6EDF3]">
            {locale === 'ar' ? 'مركز التصدير والمشاركة' : 'Export & Interchange Studio'}
          </h1>
          <p className="text-sm text-[#8B949E]">
            {locale === 'ar'
              ? 'صدّر الفيديو النهائي مباشرةً من المتصفح، أو شارك المخطط الزمني مع برامج المونتاج المكتبية.'
              : 'Render finished video directly in-browser or export open interchange files for desktop editors.'}
          </p>
        </div>

        {/* Project Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 py-4 border-y border-[rgba(148,163,184,0.14)]">
          <div>
            <div className="text-xs text-[#8B949E]">{copy.resolution}</div>
            <div className="text-base font-semibold font-mono tabular-nums text-[#E6EDF3] mt-1">
              {ratioObj.width}×{ratioObj.height}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#8B949E]">{copy.duration}</div>
            <div className="text-base font-semibold font-mono tabular-nums text-[#E6EDF3] mt-1">
              {formatShortTime(duration)}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#8B949E]">{copy.clipsCount}</div>
            <div className="text-base font-semibold font-mono tabular-nums text-[#E6EDF3] mt-1">
              {project.clips.length}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#8B949E]">{copy.captionsCount}</div>
            <div className="text-base font-semibold font-mono tabular-nums text-[#E6EDF3] mt-1">
              {project.captions.length}
            </div>
          </div>
        </div>

        {/* Settings + Video Export */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
          <div className="lg:col-span-3 p-5 rounded-md bg-[#141921] border border-[rgba(148,163,184,0.14)] space-y-5">
            <div className="space-y-2">
              <label className="block text-xs font-medium text-[#8B949E]">{copy.projectTitle}</label>
              <input
                type="text"
                dir="auto"
                value={project.title}
                onChange={(e) => onUpdateTitle(e.target.value)}
                className="w-full bg-[#0D1117] text-sm text-[#E6EDF3] px-3.5 py-2.5 rounded border border-[rgba(148,163,184,0.18)]"
              />
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-medium text-[#8B949E]">{copy.aspectRatio}</span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {ASPECT_RATIOS.map((r) => {
                  const active = project.aspectRatio === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => onAspectChange(r.id)}
                      className={`p-2.5 rounded border text-start transition-colors ${
                        active
                          ? 'border-[#E59838] bg-[#E59838]/12 text-[#E6EDF3]'
                          : 'border-[rgba(148,163,184,0.14)] bg-[#0D1117] text-[#8B949E] hover:text-[#E6EDF3]'
                      }`}
                    >
                      <div className="text-xs font-mono font-semibold">{r.label}</div>
                      <div className="text-[11px] text-[#8B949E] truncate mt-0.5">
                        {locale === 'ar' ? r.descAr : r.descEn}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 space-y-3">
              <button
                type="button"
                disabled={rendering}
                onClick={handleWebM}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-md text-sm font-semibold bg-[#E59838] text-[#0D1117] hover:bg-[#F0A84D] disabled:opacity-60 transition-colors"
              >
                <Film className="w-4 h-4" />
                <span>{rendering ? `${copy.rendering} ${progress}%` : copy.exportWebm}</span>
              </button>

              {rendering && (
                <div className="w-full h-2 rounded-full bg-[#0D1117] overflow-hidden border border-[rgba(148,163,184,0.14)]">
                  <div
                    className="h-full bg-[#E59838] transition-[width] duration-150"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              )}

              {doneMsg && (
                <div className="flex items-center gap-2 text-xs text-emerald-400">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{doneMsg}</span>
                </div>
              )}

              {errMsg && <p className="text-xs text-rose-400">{errMsg}</p>}
            </div>
          </div>

          {/* Interchange & Still Exports */}
          <div className="lg:col-span-2 divide-y divide-[rgba(148,163,184,0.14)] border border-[rgba(148,163,184,0.14)] rounded-md bg-[#141921]">
            <button
              type="button"
              onClick={onExportPNG}
              className="w-full p-4 flex items-center justify-between gap-3 text-start hover:bg-[#1A212C] transition-colors"
            >
              <div className="space-y-0.5">
                <div className="text-sm font-medium text-[#E6EDF3]">{copy.exportPng}</div>
                <div className="text-xs text-[#8B949E]">
                  {locale === 'ar' ? 'الإطار المعدّل عند المؤشر الحالي' : 'Current graded frame snapshot'}
                </div>
              </div>
              <Camera className="w-4 h-4 text-[#E59838] shrink-0" />
            </button>

            <button
              type="button"
              onClick={onExportSRT}
              className="w-full p-4 flex items-center justify-between gap-3 text-start hover:bg-[#1A212C] transition-colors"
            >
              <div className="space-y-0.5">
                <div className="text-sm font-medium text-[#E6EDF3]">{copy.exportSrt}</div>
                <div className="text-xs text-[#8B949E]">
                  {locale === 'ar' ? 'ملف ترجمات قياسي ليوتيوب والبرامج' : 'Standard SubRip captions'}
                </div>
              </div>
              <Subtitles className="w-4 h-4 text-[#E59838] shrink-0" />
            </button>

            <button
              type="button"
              onClick={onExportVTT}
              className="w-full p-4 flex items-center justify-between gap-3 text-start hover:bg-[#1A212C] transition-colors"
            >
              <div className="space-y-0.5">
                <div className="text-sm font-medium text-[#E6EDF3]">{copy.exportVtt}</div>
                <div className="text-xs text-[#8B949E]">
                  {locale === 'ar' ? 'ملف ترجمة متوافق مع المتصفح والمنصّات' : 'Web video text tracks'}
                </div>
              </div>
              <Subtitles className="w-4 h-4 text-[#8B949E] shrink-0" />
            </button>

            <button
              type="button"
              onClick={onExportEDL}
              className="w-full p-4 flex items-center justify-between gap-3 text-start hover:bg-[#1A212C] transition-colors"
            >
              <div className="space-y-0.5">
                <div className="text-sm font-medium text-[#E6EDF3]">{copy.exportEdl}</div>
                <div className="text-xs text-[#8B949E]">
                  {locale === 'ar' ? 'مناسب لفتحه في برامج المونتاج المكتبية' : 'CMX 3600 timeline list'}
                </div>
              </div>
              <FileCode2 className="w-4 h-4 text-[#E59838] shrink-0" />
            </button>

            <button
              type="button"
              onClick={onExportJSON}
              className="w-full p-4 flex items-center justify-between gap-3 text-start hover:bg-[#1A212C] transition-colors"
            >
              <div className="space-y-0.5">
                <div className="text-sm font-medium text-[#E6EDF3]">{copy.exportJson}</div>
                <div className="text-xs text-[#8B949E]">
                  {locale === 'ar' ? 'أرشيف المشروع الكامل للاستعادة لاحقاً' : 'Complete ClearCut JSON project'}
                </div>
              </div>
              <FileJson className="w-4 h-4 text-[#8B949E] shrink-0" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
