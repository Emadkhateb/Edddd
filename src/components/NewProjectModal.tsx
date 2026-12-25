import React, { useEffect, useState } from 'react';
import { Film, FilePlus2, Sparkles, X } from 'lucide-react';
import { ASPECT_RATIOS } from '../data/presets';
import { AspectRatio, Locale } from '../types/editor';

export interface NewProjectOptions {
  title: string;
  aspectRatio: AspectRatio;
  fps: number;
  mode: 'empty' | 'demo';
  saveBackup: boolean;
}

interface NewProjectModalProps {
  open: boolean;
  locale: Locale;
  hasCurrentClips: boolean;
  onClose: () => void;
  onCreate: (options: NewProjectOptions) => void;
}

export function NewProjectModal({
  open,
  locale,
  hasCurrentClips,
  onClose,
  onCreate,
}: NewProjectModalProps) {
  const isAr = locale === 'ar';
  const [title, setTitle] = useState(isAr ? 'مشروع جديد' : 'New Project');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [fps, setFps] = useState<number>(30);
  const [mode, setMode] = useState<'empty' | 'demo'>('empty');
  const [saveBackup, setSaveBackup] = useState<boolean>(true);

  useEffect(() => {
    if (open) {
      setTitle(isAr ? 'مشروع جديد' : 'New Project');
      setAspectRatio('16:9');
      setFps(30);
      setMode('empty');
      setSaveBackup(hasCurrentClips);
    }
  }, [open, isAr, hasCurrentClips]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreate({
      title: title.trim() || (isAr ? 'مشروع جديد' : 'New Project'),
      aspectRatio,
      fps,
      mode,
      saveBackup: hasCurrentClips && saveBackup,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-project-title"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[92dvh] overflow-y-auto studio-scroll bg-[#232730] border border-[rgba(180,194,214,0.22)] rounded-sm shadow-2xl flex flex-col"
      >
        {/* Header */}
        <div className="px-4 py-3 bg-[#2A2F3A] border-b border-[#111419] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FilePlus2 className="w-4 h-4 text-[#E88224]" />
            <h2 id="new-project-title" className="text-sm font-bold text-[#E2E8F0]">
              {isAr ? 'بدء مشروع جديد' : 'New Project'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="p-1 rounded-sm text-[#98A3B3] hover:text-[#E2E8F0] hover:bg-[#363D4B]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 space-y-4 text-xs">
          {/* Project Title */}
          <label className="block space-y-1.5">
            <span className="text-[#C5CDD9] font-semibold">
              {isAr ? 'اسم المشروع' : 'Project Name'}
            </span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={isAr ? 'مثال: فيديو القناة الأول' : 'e.g. First Reel Cut'}
              className="w-full h-9 px-3 rounded-sm bg-[#191C22] border border-[rgba(180,194,214,0.2)] text-[#E2E8F0] focus:outline-none focus:border-[#E88224]"
            />
          </label>

          {/* Start Mode */}
          <div className="space-y-1.5">
            <span className="text-[#C5CDD9] font-semibold block">
              {isAr ? 'نوع البداية' : 'Start From'}
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMode('empty')}
                className={`p-2.5 rounded-sm border text-start transition-colors space-y-1 ${
                  mode === 'empty'
                    ? 'bg-[#E88224]/15 border-[#E88224] text-[#E2E8F0]'
                    : 'bg-[#1B1F26] border-[rgba(180,194,214,0.16)] text-[#98A3B3] hover:text-[#E2E8F0]'
                }`}
              >
                <div className="flex items-center gap-1.5 font-semibold">
                  <FilePlus2 className={`w-3.5 h-3.5 ${mode === 'empty' ? 'text-[#E88224]' : ''}`} />
                  <span>{isAr ? 'مشروع فارغ' : 'Blank Project'}</span>
                </div>
                <p className="text-[11px] text-[#98A3B3] leading-snug">
                  {isAr ? 'مخطط زمني نظيف لإضافة ملفاتك مباشرة.' : 'Clean timeline ready for your own clips.'}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setMode('demo')}
                className={`p-2.5 rounded-sm border text-start transition-colors space-y-1 ${
                  mode === 'demo'
                    ? 'bg-[#E88224]/15 border-[#E88224] text-[#E2E8F0]'
                    : 'bg-[#1B1F26] border-[rgba(180,194,214,0.16)] text-[#98A3B3] hover:text-[#E2E8F0]'
                }`}
              >
                <div className="flex items-center gap-1.5 font-semibold">
                  <Sparkles className={`w-3.5 h-3.5 ${mode === 'demo' ? 'text-[#E88224]' : ''}`} />
                  <span>{isAr ? 'مشروع تجريبي' : 'Sample Project'}</span>
                </div>
                <p className="text-[11px] text-[#98A3B3] leading-snug">
                  {isAr ? 'تحميل اللقطات الجاهزة للتجربة السريعة.' : 'Load bundled demo scenes to test tools.'}
                </p>
              </button>
            </div>
          </div>

          {/* Aspect Ratio */}
          <div className="space-y-1.5">
            <span className="text-[#C5CDD9] font-semibold block">
              {isAr ? 'أبعاد الفيديو (Aspect Ratio)' : 'Aspect Ratio'}
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {ASPECT_RATIOS.map((r) => {
                const active = aspectRatio === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setAspectRatio(r.id)}
                    className={`py-2 px-1 rounded-sm border flex flex-col items-center gap-1 transition-colors ${
                      active
                        ? 'bg-[#E88224] border-[#F29238] text-[#111419] font-bold'
                        : 'bg-[#1B1F26] border-[rgba(180,194,214,0.16)] text-[#C5CDD9] hover:border-[#E88224]/50'
                    }`}
                  >
                    <Film className="w-3.5 h-3.5" />
                    <span className="font-mono text-[11px]">{r.id}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Frame Rate */}
          <div className="space-y-1.5">
            <span className="text-[#C5CDD9] font-semibold block">
              {isAr ? 'معدل الإطارات (FPS)' : 'Frame Rate'}
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {[24, 30, 60].map((rate) => {
                const active = fps === rate;
                return (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => setFps(rate)}
                    className={`h-8 rounded-sm border font-mono font-semibold transition-colors ${
                      active
                        ? 'bg-[#E88224] border-[#F29238] text-[#111419]'
                        : 'bg-[#1B1F26] border-[rgba(180,194,214,0.16)] text-[#C5CDD9] hover:border-[#E88224]/50'
                    }`}
                  >
                    {rate} FPS
                  </button>
                );
              })}
            </div>
          </div>

          {/* Backup current project */}
          {hasCurrentClips && (
            <label className="flex items-center gap-2 pt-1 cursor-pointer select-none text-[#C5CDD9]">
              <input
                type="checkbox"
                checked={saveBackup}
                onChange={(e) => setSaveBackup(e.target.checked)}
                className="accent-[#E88224] w-3.5 h-3.5"
              />
              <span>
                {isAr
                  ? 'حفظ المشروع الحالي كنسخة احتياطية قبل البدء'
                  : 'Save current project as a snapshot first'}
              </span>
            </label>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 bg-[#1F232B] border-t border-[#111419] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-3.5 rounded-sm bg-[#2D333F] text-[#C5CDD9] hover:bg-[#3A4252] text-xs font-semibold"
          >
            {isAr ? 'إلغاء' : 'Cancel'}
          </button>
          <button
            type="submit"
            className="h-8 px-4 rounded-sm bg-[#E88224] text-[#111419] hover:bg-[#F29238] text-xs font-bold"
          >
            {isAr ? 'إنشاء المشروع' : 'Create Project'}
          </button>
        </div>
      </form>
    </div>
  );
}
