import React, { useRef, useState } from 'react';
import { FilePlus2, Film, Music2, Plus, RotateCcw, Save, Trash2, Upload } from 'lucide-react';
import { UI_COPY, formatShortTime } from '../data/presets';
import { Locale, MediaAsset, ProjectSnapshot } from '../types/editor';

interface MediaViewProps {
  assets: MediaAsset[];
  snapshots: ProjectSnapshot[];
  locale: Locale;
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
  onImportFiles,
  onAddAssetToTimeline,
  onSaveSnapshot,
  onRestoreSnapshot,
  onDeleteSnapshot,
  onNewProject,
  onExtractAudioFromAsset,
}: MediaViewProps) {
  const copy = UI_COPY[locale];
  const fileRef = useRef<HTMLInputElement>(null);
  const [snapName, setSnapName] = useState('');

  const handleSave = () => {
    const label = snapName.trim() || `${locale === 'ar' ? 'نسخة' : 'Snapshot'} ${snapshots.length + 1}`;
    onSaveSnapshot(label);
    setSnapName('');
  };

  return (
    <div className="flex-1 overflow-y-auto studio-scroll bg-[#090A0F]">
      <div className="max-w-6xl mx-auto p-6 lg:p-8 space-y-10">
        {/* Media Library Header & Upload */}
        <section className="space-y-5">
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
        </section>

        {/* Local Project Snapshots */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[rgba(148,163,184,0.14)]">
            <div className="space-y-0.5">
              <h2 className="text-base font-semibold text-[#E6EDF3]">{copy.snapshots}</h2>
              <p className="text-xs text-[#8B949E]">
                {locale === 'ar'
                  ? 'احفظ نسخاً متتابعة من مونتاجك محلياً في المتصفح واسترجعها في أي لحظة.'
                  : 'Save versioned editing checkpoints locally in your browser and restore anytime.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={snapName}
                onChange={(e) => setSnapName(e.target.value)}
                placeholder={locale === 'ar' ? 'اسم النسخة (اختياري)...' : 'Snapshot label...'}
                className="bg-[#13151D] text-xs text-[#E6EDF3] px-3 py-2 rounded border border-[rgba(148,163,184,0.18)] w-48"
              />
              <button
                type="button"
                onClick={handleSave}
                className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded bg-[#1A212C] hover:bg-[#212936] text-[#E6EDF3] border border-[rgba(148,163,184,0.18)] whitespace-nowrap shrink-0"
              >
                <Save className="w-3.5 h-3.5 text-[#E2C275]" />
                <span>{copy.saveSnapshot}</span>
              </button>
            </div>
          </div>

          {snapshots.length === 0 ? (
            <p className="text-sm text-[#8B949E] py-6">
              {locale === 'ar'
                ? 'لا توجد نسخ محفوظة بعد. احفظ لقطة لحالة مشروعك الحالية قبل التجارب الكبيرة.'
                : 'No snapshots saved yet. Capture a checkpoint before trying major edits.'}
            </p>
          ) : (
            <div className="divide-y divide-[rgba(148,163,184,0.12)] border-b border-[rgba(148,163,184,0.12)]">
              {snapshots.map((snap) => (
                <div key={snap.id} className="py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#E6EDF3] truncate">{snap.name}</div>
                    <div className="text-xs text-[#8B949E] font-mono tabular-nums mt-0.5">
                      {snap.savedAt} · {snap.project.clips.length}{' '}
                      {locale === 'ar' ? 'لقطات' : 'clips'} · {snap.project.captions.length}{' '}
                      {locale === 'ar' ? 'ترجمات' : 'captions'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onRestoreSnapshot(snap.id)}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded bg-[#1A212C] hover:bg-[#212936] text-[#E6EDF3] border border-[rgba(148,163,184,0.16)]"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-[#E2C275]" />
                      <span>{copy.restore}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSnapshot(snap.id)}
                      className="p-1.5 rounded text-[#8B949E] hover:text-rose-400 hover:bg-rose-500/10"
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
      </div>
    </div>
  );
}
