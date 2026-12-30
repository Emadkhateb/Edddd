import React, { useState } from 'react';
import { Camera, CheckCircle2, FileCode2, FileJson, Film, Share2, Subtitles } from 'lucide-react';
import { ASPECT_RATIOS, UI_COPY, formatShortTime } from '../data/presets';
import { AspectRatio, Locale, ProjectState } from '../types/editor';
import { VideoExportResult } from '../utils/exporters';

interface ExportViewProps {
  project: ProjectState;
  duration: number;
  locale: Locale;
  onUpdateTitle: (title: string) => void;
  onAspectChange: (ratio: AspectRatio) => void;
  onExportWebM: (onProgress: (pct: number) => void) => Promise<VideoExportResult>;
  onShareExport?: (result: VideoExportResult) => Promise<{ shared: boolean; error?: string }>;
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
  onShareExport,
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
  const [lastExport, setLastExport] = useState<VideoExportResult | null>(null);
  const [sharing, setSharing] = useState(false);

  const ratioObj = ASPECT_RATIOS.find((r) => r.id === project.aspectRatio) || ASPECT_RATIOS[0];

  const handleWebM = async () => {
    setDoneMsg('');
    setErrMsg('');
    setLastExport(null);
    setRendering(true);
    setProgress(2);
    try {
      const res = await onExportWebM((pct) => setProgress(pct));
      if (res.ok) {
        setLastExport(res);
        setDoneMsg(
          res.isNative && res.displayPath
            ? locale === 'ar'
              ? `تم حفظ الفيديو في ذاكرة الهاتف: ${res.displayPath}`
              : `Video saved to device storage: ${res.displayPath}`
            : res.fileName
              ? locale === 'ar'
                ? `تم تنزيل الفيديو بنجاح: ${res.fileName}`
                : `Video downloaded: ${res.fileName}`
              : copy.downloadReady
        );
      } else {
        setErrMsg(
          res.error === 'MEDIA_RECORDER_UNAVAILABLE'
            ? locale === 'ar'
              ? 'المتصفح لا يدعم تسجيل الفيديو حالياً. يمكنك حفظ الإطار كصورة أو تصدير قائمة التقطيع.'
              : 'Video MediaRecorder is unavailable in this browser. Try PNG or EDL export.'
            : locale === 'ar'
              ? `تعذّر حفظ الفيديو المُصدّر (${res.error || 'خطأ غير معروف'}).`
              : `Failed to save exported video (${res.error || 'Unknown error'}).`
        );
      }
    } finally {
      setRendering(false);
    }
  };

  const handleShare = async () => {
    if (!lastExport || !onShareExport || sharing) return;
    setSharing(true);
    setErrMsg('');
    try {
      const sRes = await onShareExport(lastExport);
      if (sRes.error) setErrMsg(sRes.error);
    } finally {
      setSharing(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto studio-scroll bg-[#090A0F]">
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
          <div className="lg:col-span-3 p-5 rounded-md bg-[#13151D] border border-[rgba(148,163,184,0.14)] space-y-5">
            <div className="space-y-2">
              <label className="block text-xs font-medium text-[#8B949E]">{copy.projectTitle}</label>
              <input
                type="text"
                dir="auto"
                value={project.title}
                onChange={(e) => onUpdateTitle(e.target.value)}
                className="w-full bg-[#090A0F] text-sm text-[#E6EDF3] px-3.5 py-2.5 rounded border border-[rgba(148,163,184,0.18)]"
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
                          ? 'border-[#E2C275] bg-[#E2C275]/12 text-[#E6EDF3]'
                          : 'border-[rgba(148,163,184,0.14)] bg-[#090A0F] text-[#8B949E] hover:text-[#E6EDF3]'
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
                className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-md text-sm font-semibold bg-[#E2C275] text-[#090A0F] hover:bg-[#ECD08B] disabled:opacity-60 transition-colors"
              >
                <Film className="w-4 h-4" />
                <span>{rendering ? `${copy.rendering} ${progress}%` : copy.exportWebm}</span>
              </button>

              {rendering && (
                <div className="w-full h-2 rounded-full bg-[#090A0F] overflow-hidden border border-[rgba(148,163,184,0.14)]">
                  <div
                    className="h-full bg-[#E2C275] transition-[width] duration-150"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              )}

              {doneMsg && (
                <div className="p-3 rounded-md bg-emerald-500/12 border border-emerald-500/35 space-y-2.5">
                  <div className="flex items-start gap-2 text-xs text-emerald-300">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <div className="space-y-0.5 min-w-0">
                      <div className="font-semibold break-all">{doneMsg}</div>
                      {lastExport?.fileName && lastExport.isNative && (
                        <div className="text-[11px] text-emerald-200/80 font-mono break-all" dir="ltr">
                          {lastExport.fileName}
                        </div>
                      )}
                    </div>
                  </div>
                  {lastExport?.uri && onShareExport && (
                    <button
                      type="button"
                      disabled={sharing}
                      onClick={handleShare}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-[#E2C275] hover:bg-[#ECD08B] text-[#090A0F] text-xs font-bold disabled:opacity-60 transition-colors"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>
                        {sharing
                          ? locale === 'ar'
                            ? 'جاري فتح المشاركة…'
                            : 'Opening share…'
                          : locale === 'ar'
                            ? 'مشاركة الفيديو أو حفظه في المعرض'
                            : 'Share or Save to Gallery'}
                      </span>
                    </button>
                  )}
                </div>
              )}

              {errMsg && <p className="text-xs text-rose-400">{errMsg}</p>}
            </div>
          </div>

          {/* Interchange & Still Exports */}
          <div className="lg:col-span-2 divide-y divide-[rgba(148,163,184,0.14)] border border-[rgba(148,163,184,0.14)] rounded-md bg-[#13151D]">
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
              <Camera className="w-4 h-4 text-[#E2C275] shrink-0" />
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
              <Subtitles className="w-4 h-4 text-[#E2C275] shrink-0" />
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
              <FileCode2 className="w-4 h-4 text-[#E2C275] shrink-0" />
            </button>

            <button
              type="button"
              onClick={onExportJSON}
              className="w-full p-4 flex items-center justify-between gap-3 text-start hover:bg-[#1A212C] transition-colors"
            >
              <div className="space-y-0.5">
                <div className="text-sm font-medium text-[#E6EDF3]">{copy.exportJson}</div>
                <div className="text-xs text-[#8B949E]">
                  {locale === 'ar' ? 'أرشيف المشروع الكامل للاستعادة لاحقاً' : 'Complete Edit.Adel JSON project'}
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
