import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  Clapperboard,
  FilePlus2,
  Film,
  FolderOpen,
  Music2,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { UI_COPY, formatShortTime } from '../data/presets';
import { Locale, MediaAsset, ProjectSnapshot, ProjectState } from '../types/editor';
import { getProjectDuration } from '../utils/canvasRenderer';

interface MediaViewProps {
  assets: MediaAsset[];
  snapshots: ProjectSnapshot[];
  locale: Locale;
  initialSection?: 'projects' | 'media';
  currentProject?: ProjectState;
  resumeTimeSec?: number;
  onContinueCurrentProject?: () => void;
  onImportFiles: (files: FileList) => void;
  onAddAssetToTimeline: (asset: MediaAsset) => void;
  onSaveSnapshot: (name: string) => void;
  onRestoreSnapshot: (id: string) => void;
  onDeleteSnapshot: (id: string) => void;
  onNewProject: () => void;
  onExtractAudioFromAsset?: (asset: MediaAsset) => void;
}

export function MediaView({
  assets,
  snapshots,
  locale,
  initialSection = 'media',
  currentProject,
  resumeTimeSec = 0,
  onContinueCurrentProject,
  onImportFiles,
  onAddAssetToTimeline,
  onSaveSnapshot,
  onRestoreSnapshot,
  onDeleteSnapshot,
  onNewProject,
  onExtractAudioFromAsset,
}: MediaViewProps) {
  const copy = UI_COPY[locale];
  const isAr = locale === 'ar';
  const fileRef = useRef<HTMLInputElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [snapName, setSnapName] = useState('');
  const [section, setSection] = useState<'projects' | 'media'>(initialSection);

  useEffect(() => {
    setSection(initialSection);
    scrollContainerRef.current?.scrollTo({ top: 0 });
  }, [initialSection]);

  const handleSave = () => {
    const label = snapName.trim() || `${isAr ? 'نسخة' : 'Snapshot'} ${snapshots.length + 1}`;
    onSaveSnapshot(label);
    setSnapName('');
  };

  const hasActiveDraft = Boolean(currentProject && currentProject.clips.length > 0);
  const activeThumb = (() => {
    if (!currentProject || currentProject.clips.length === 0) return null;
    const first = currentProject.clips[0];
    if (first.kind === 'image' && first.src) return first.src;
    return assets.find((a) => a.src === first.src)?.thumbnail || null;
  })();

  const projectsSection = (
    <section className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[rgba(148,163,184,0.14)]">
        <div className="space-y-1">
          <h1 className="text-xl font-bold text-[#E6EDF3] flex items-center gap-2">
            <FolderOpen className="w-5 h-5 text-[#E2C275]" />
            <span>{isAr ? 'مشاريعي والمسودات' : 'My Projects & Drafts'}</span>
          </h1>
          <p className="text-sm text-[#8B949E]">
            {isAr
              ? 'تابع التعديل على مشروعك النشط أو استرجع أي نسخة محفوظة محلياً فوراً.'
              : 'Resume your active draft or restore any locally saved checkpoint immediately.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onNewProject}
          className="flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-extrabold rounded-xl bg-[#E2C275] text-[#090A0F] hover:bg-[#ECD08B] transition-colors whitespace-nowrap shrink-0"
        >
          <FilePlus2 className="w-4 h-4" />
          <span>{isAr ? 'مشروع جديد' : 'New Project'}</span>
        </button>
      </div>

      {/* Active Draft Card Right at the Top */}
      {hasActiveDraft && currentProject && (
        <button
          type="button"
          onClick={() => onContinueCurrentProject?.()}
          className="w-full rounded-2xl p-4 bg-gradient-to-l from-[#241E10] via-[#151721] to-[#11131B] border border-[#E2C275]/55 hover:border-[#E2C275] flex items-center justify-between gap-4 text-start transition-all group shadow-xl"
        >
          <div className="flex items-center gap-3.5 min-w-0 flex-1">
            <div className="w-14 h-14 rounded-xl overflow-hidden bg-[#0D0F16] border border-[#E2C275]/35 shrink-0 flex items-center justify-center">
              {activeThumb ? (
                <img
                  src={activeThumb}
                  alt={currentProject.title}
                  crossOrigin="anonymous"
                  className="w-full h-full object-cover"
                />
              ) : (
                <Clapperboard className="w-6 h-6 text-[#E2C275]" />
              )}
            </div>
            <div className="min-w-0 space-y-1">
              <div className="text-sm sm:text-base font-extrabold text-white truncate">
                {isAr
                  ? `🎬 متابعة التعديل: ${currentProject.title || 'المشروع الحالي'}`
                  : `🎬 Active Draft: ${currentProject.title || 'Current Project'}`}
              </div>
              <div className="text-xs text-[#B8BFCE] font-mono tabular-nums">
                {formatShortTime(resumeTimeSec)} / {formatShortTime(getProjectDuration(currentProject))} ·{' '}
                {currentProject.clips.length} {isAr ? 'لقطات' : 'clips'} ·{' '}
                {currentProject.captions.length} {isAr ? 'ترجمات' : 'captions'}
              </div>
            </div>
          </div>
          <span className="h-10 px-4 rounded-xl bg-[#E2C275] group-hover:bg-[#ECD08B] text-[#090A0F] text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap">
            <span>{isAr ? 'متابعة التحرير' : 'Continue'}</span>
            <ChevronLeft className={`w-4 h-4 ${isAr ? '' : 'rotate-180'}`} />
          </span>
        </button>
      )}

      {/* Save Checkpoint Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 pb-3 border-b border-[rgba(148,163,184,0.14)]">
        <div className="space-y-0.5">
          <h2 className="text-base font-semibold text-[#E6EDF3]">{copy.snapshots}</h2>
          <p className="text-xs text-[#8B949E]">
            {isAr
              ? 'احفظ نسخاً متتابعة من مونتاجك محلياً واسترجعها في أي لحظة.'
              : 'Save versioned editing checkpoints locally and restore anytime.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={snapName}
            onChange={(e) => setSnapName(e.target.value)}
            placeholder={isAr ? 'اسم النسخة (اختياري)...' : 'Snapshot label...'}
            className="bg-[#13151D] text-xs text-[#E6EDF3] px-3 py-2 rounded-lg border border-[rgba(148,163,184,0.18)] w-48"
          />
          <button
            type="button"
            onClick={handleSave}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#1A212C] hover:bg-[#212936] text-[#E6EDF3] border border-[rgba(148,163,184,0.18)] whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5 text-[#E2C275]" />
            <span>{copy.saveSnapshot}</span>
          </button>
        </div>
      </div>

      {snapshots.length === 0 ? (
        <p className="text-sm text-[#8B949E] py-4">
          {isAr
            ? 'لا توجد نسخ إضافية محفوظة بعد. يمكنك حفظ نسخة جديدة من مشروعك الحالي في أي وقت.'
            : 'No saved checkpoints yet. Capture a snapshot of your current project anytime.'}
        </p>
      ) : (
        <div className="divide-y divide-[rgba(148,163,184,0.12)] border-b border-[rgba(148,163,184,0.12)]">
          {snapshots.map((snap) => (
            <div key={snap.id} className="py-3.5 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="text-sm font-medium text-[#E6EDF3] truncate">{snap.name}</div>
                <div className="text-xs text-[#8B949E] font-mono tabular-nums mt-0.5">
                  {snap.savedAt} · {snap.project.clips.length}{' '}
                  {isAr ? 'لقطات' : 'clips'} · {snap.project.captions.length}{' '}
                  {isAr ? 'ترجمات' : 'captions'}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onRestoreSnapshot(snap.id)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#1A212C] hover:bg-[#212936] text-[#E6EDF3] border border-[#E2C275]/35"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#E2C275]" />
                  <span>{copy.restore}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteSnapshot(snap.id)}
                  className="p-1.5 rounded-lg text-[#8B949E] hover:text-rose-400 hover:bg-rose-500/10"
                  aria-label={copy.delete}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );

  return (
    <div ref={scrollContainerRef} className="flex-1 overflow-y-auto studio-scroll bg-[#090A0F]">
      <div className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        {/* Top Quick Switch Tabs */}
        <div className="flex items-center gap-2 p-1 rounded-2xl bg-[#13151D] border border-white/10 w-fit">
          <button
            type="button"
            onClick={() => setSection('projects')}
            className={`h-9 px-4 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              section === 'projects'
                ? 'bg-[#E2C275] text-[#090A0F]'
                : 'text-[#B8BFCE] hover:text-white'
            }`}
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>
              {isAr
                ? `المشاريع والمسودات (${snapshots.length + (hasActiveDraft ? 1 : 0)})`
                : `Projects (${snapshots.length + (hasActiveDraft ? 1 : 0)})`}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSection('media')}
            className={`h-9 px-4 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              section === 'media'
                ? 'bg-[#E2C275] text-[#090A0F]'
                : 'text-[#B8BFCE] hover:text-white'
            }`}
          >
            <Film className="w-3.5 h-3.5" />
            <span>{isAr ? `مكتبة الوسائط (${assets.length})` : `Media (${assets.length})`}</span>
          </button>
        </div>

        {section === 'projects' ? projectsSection : null}

        {/* Media Library Header & Upload */}
        {section === 'media' && <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[rgba(148,163,184,0.14)]">
            <div className="space-y-1">
              <h1 className="text-xl font-semibold text-[#E6EDF3]">
                {locale === 'ar' ? 'مكتبة الوسائط' : 'Media Library'}
              </h1>
              <p className="text-sm text-[#8B949E]">
                {locale === 'ar'
                  ? 'أضف مقاطع فيديو أو صور أو ملفات صوتية من جهازك، أو أدرج اللقطات الجاهزة مباشرةً.'
                  : 'Import videos, images, or audio directly from your device with zero cloud upload.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onNewProject}
                className="flex items-center gap-2 px-3.5 py-2.5 text-sm font-semibold rounded-sm bg-[#2D333F] text-[#E2E8F0] hover:bg-[#3A4252] border border-[rgba(180,194,214,0.18)] transition-colors whitespace-nowrap shrink-0"
              >
                <FilePlus2 className="w-4 h-4 text-[#E2C275]" />
                <span>{locale === 'ar' ? 'مشروع جديد' : 'New Project'}</span>
              </button>
              <input
                ref={fileRef}
                type="file"
                multiple
                accept="video/*,image/*,audio/*"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    onImportFiles(e.target.files);
                    e.target.value = '';
                  }
                }}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-sm bg-[#E2C275] text-[#111419] hover:bg-[#ECD08B] transition-colors whitespace-nowrap shrink-0"
              >
                <Upload className="w-4 h-4" />
                <span>{copy.uploadMedia}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {assets.map((asset) => (
              <div
                key={asset.id}
                className="flex flex-col rounded-md overflow-hidden bg-[#13151D] border border-[rgba(148,163,184,0.14)]"
              >
                <div className="aspect-video bg-[#0A0E13] relative overflow-hidden flex items-center justify-center">
                  {asset.kind === 'image' ? (
                    <img
                      src={asset.src}
                      alt={asset.name}
                      crossOrigin="anonymous"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : asset.kind === 'video' ? (
                    <div className="flex flex-col items-center gap-1.5 text-[#8B949E]">
                      <Film className="w-7 h-7 text-[#E2C275]" />
                      <span className="text-xs font-mono">{formatShortTime(asset.duration)}</span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-1.5 text-[#8B949E]">
                      <Music2 className="w-7 h-7 text-emerald-400" />
                      <span className="text-xs font-mono">{formatShortTime(asset.duration)}</span>
                    </div>
                  )}
                </div>

                <div className="p-3.5 space-y-3 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-[#E6EDF3] truncate">{asset.name}</h3>
                    <p className="text-xs text-[#8B949E] mt-0.5 font-mono tabular-nums">
                      {asset.kind === 'image'
                        ? locale === 'ar'
                          ? 'صورة'
                          : 'Image'
                        : asset.kind === 'video'
                          ? locale === 'ar'
                            ? 'فيديو'
                            : 'Video'
                          : locale === 'ar'
                            ? 'صوت'
                            : 'Audio'}
                      {' · '}
                      {formatShortTime(asset.duration)}
                    </p>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={() => onAddAssetToTimeline(asset)}
                      className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-sm text-xs font-medium bg-[#1A212C] hover:bg-[#212936] text-[#E6EDF3] border border-[rgba(148,163,184,0.16)] transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#E2C275]" />
                      <span>{copy.addToTimeline}</span>
                    </button>
                    {asset.kind === 'video' && onExtractAudioFromAsset && (
                      <button
                        type="button"
                        onClick={() => onExtractAudioFromAsset(asset)}
                        className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-sm text-[11px] font-medium bg-[#223042]/70 hover:bg-[#2D4F6E] text-[#C5CDD9] hover:text-white border border-[#4A7AA8]/45 transition-colors"
                      >
                        <Music2 className="w-3 h-3 text-[#60A5FA]" />
                        <span>{locale === 'ar' ? 'استخراج الصوت فقط' : 'Extract Audio Only'}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>}

        {section === 'media' && projectsSection}
      </div>
    </div>
  );
}
