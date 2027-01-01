import React, { useState } from 'react';
import {
  Activity,
  AudioLines,
  Box,
  ChevronLeft,
  CheckCircle2,
  Clapperboard,
  Droplets,
  FolderOpen,
  Grid2x2,
  Home,
  Layers,
  LayoutGrid,
  Map as MapIcon,
  MessageSquare,
  MoveHorizontal,
  Music2,
  Orbit,
  Palette,
  Play,
  Scissors,
  Settings,
  SmilePlus,
  Sparkles,
  Spline,
  Sticker,
  Subtitles,
  TrendingUp,
  Type,
  User,
  Volume2,
  Wand2,
  Waves,
  Zap,
  ZoomIn,
} from 'lucide-react';
import { AiEditPreset } from '../data/aiPresets';
import { Locale, MediaAsset, ProjectSnapshot, ProjectState } from '../types/editor';
import { getProjectDuration } from '../utils/canvasRenderer';
import { AiPresetGallery } from './AiPresetGallery';

export type QuickToolId =
  | 'ai-auto'
  | 'edit-captions'
  | 'map-route'
  | 'split-screen'
  | 'cinema-looks'
  | 'chroma-key'
  | 'wave-motion'
  | 'text-3d'
  | 'flash'
  | 'scenes-3d'
  | 'stretch-text'
  | 'face-retouch'
  | 'long-to-reels'
  | 'vfx-fx'
  | 'liquid-glass'
  | 'music'
  | 'stickers'
  | 'studio-audio'
  | 'sound-library'
  | 'templates'
  | 'pixel'
  | 'text-path'
  | 'shapes-3d'
  | 'carousel-3d';

interface HomeScreenProps {
  locale: Locale;
  hasApiKey: boolean;
  currentProject: ProjectState;
  resumeTimeSec?: number;
  lastEditedLabel?: string;
  assets: MediaAsset[];
  recentSnapshots: ProjectSnapshot[];
  onStartManual: () => void;
  onContinueCurrentProject?: () => void;
  onOpenAiWithPrompt: (initialPrompt?: string, applyToCurrent?: boolean) => void;
  onOpenPhotoToVideo?: () => void;
  onSelectAiPreset?: (preset: AiEditPreset) => void;
  onOpenProjects: () => void;
  onOpenChat: () => void;
  onOpenSettings: () => void;
  onOpenFeature: (target: 'flash' | 'silence' | 'captions' | 'templates') => void;
  onLaunchQuickTool: (toolId: QuickToolId) => void;
  onRestoreSnapshot: (id: string) => void;
}

type ToolBadgeKind = 'AI' | 'new' | 'free';

interface QuickToolDef {
  id: QuickToolId;
  labelAr: string;
  labelEn: string;
  badge: ToolBadgeKind;
  frameClass: string;
  icon: React.ComponentType<{ className?: string }>;
}

const QUICK_TOOLS: QuickToolDef[] = [
  // Row 1
  {
    id: 'ai-auto',
    labelAr: 'مونتاج تلقائي',
    labelEn: 'Auto Edit',
    badge: 'AI',
    frameClass: 'border-[#A855F7]/50 bg-[#1B1328] text-white',
    icon: Sparkles,
  },
  {
    id: 'edit-captions',
    labelAr: 'تعديل الترجمة',
    labelEn: 'Edit Captions',
    badge: 'new',
    frameClass: 'border-[#2DD4BF]/40 bg-[#0F2020] text-[#5EEAD4]',
    icon: Subtitles,
  },
  {
    id: 'map-route',
    labelAr: 'مسار على الخريطة',
    labelEn: 'Map Route',
    badge: 'new',
    frameClass: 'border-[#F43F5E]/40 bg-[#231219] text-[#FB7185]',
    icon: MapIcon,
  },
  {
    id: 'split-screen',
    labelAr: 'تقسيم الشاشة',
    labelEn: 'Split Screen',
    badge: 'new',
    frameClass: 'border-[#4FD1C5]/40 bg-[#101F22] text-[#5EEAD4]',
    icon: Grid2x2,
  },

  // Row 2
  {
    id: 'cinema-looks',
    labelAr: 'فلاتر سينمائية',
    labelEn: 'Cinema Looks',
    badge: 'new',
    frameClass: 'border-[#E2C275]/45 bg-[#201A10] text-[#E2C275]',
    icon: Palette,
  },
  {
    id: 'chroma-key',
    labelAr: 'إزالة الكروما',
    labelEn: 'Chroma Key',
    badge: 'new',
    frameClass: 'border-[#22C55E]/40 bg-[#0F2018] text-[#4ADE80]',
    icon: Layers,
  },
  {
    id: 'wave-motion',
    labelAr: 'موجة',
    labelEn: 'Wave',
    badge: 'new',
    frameClass: 'border-[#38BDF8]/40 bg-[#0F1B26] text-[#7DD3FC]',
    icon: Waves,
  },
  {
    id: 'text-3d',
    labelAr: 'نص وشعار 3D',
    labelEn: '3D Text & Logo',
    badge: 'new',
    frameClass: 'border-[#60A5FA]/40 bg-[#11192A] text-[#93C5FD]',
    icon: Type,
  },

  // Row 3
  {
    id: 'flash',
    labelAr: 'فلاش',
    labelEn: 'Flash',
    badge: 'new',
    frameClass: 'border-[#38BDF8]/40 bg-[#101A28] text-[#7DD3FC]',
    icon: Zap,
  },
  {
    id: 'scenes-3d',
    labelAr: 'مشاهد 3D',
    labelEn: '3D Scenes',
    badge: 'new',
    frameClass: 'border-[#F43F5E]/40 bg-[#23121A] text-[#FB7185]',
    icon: LayoutGrid,
  },
  {
    id: 'stretch-text',
    labelAr: 'تمديد النص',
    labelEn: 'Stretch Text',
    badge: 'new',
    frameClass: 'border-[#EAB308]/40 bg-[#211B0F] text-[#FACC15]',
    icon: MoveHorizontal,
  },
  {
    id: 'face-retouch',
    labelAr: 'تحسين الوجه',
    labelEn: 'Face Enhance',
    badge: 'new',
    frameClass: 'border-[#FDA4AF]/35 bg-[#201618] text-[#FECDD3]',
    icon: SmilePlus,
  },

  // Row 4
  {
    id: 'long-to-reels',
    labelAr: 'ريلز من فيديو طويل',
    labelEn: 'Long to Reels',
    badge: 'AI',
    frameClass: 'border-[#EC4899]/45 bg-[#1F1223] text-[#F9A8D4]',
    icon: Clapperboard,
  },
  {
    id: 'vfx-fx',
    labelAr: 'مؤثرات بصرية',
    labelEn: 'Visual FX',
    badge: 'new',
    frameClass: 'border-[#84CC16]/40 bg-[#161F10] text-[#A3E635]',
    icon: Wand2,
  },
  {
    id: 'liquid-glass',
    labelAr: 'زجاج سائل',
    labelEn: 'Liquid Glass',
    badge: 'new',
    frameClass: 'border-[#38BDF8]/40 bg-[#0E1D24] text-[#7DD3FC]',
    icon: Droplets,
  },
  {
    id: 'music',
    labelAr: 'موسيقى',
    labelEn: 'Music',
    badge: 'free',
    frameClass: 'border-[#EC4899]/40 bg-[#22121A] text-[#F472B6]',
    icon: Music2,
  },

  // Row 5
  {
    id: 'stickers',
    labelAr: 'ملصقات',
    labelEn: 'Stickers',
    badge: 'new',
    frameClass: 'border-[#D946EF]/40 bg-[#201225] text-[#E879F9]',
    icon: Sticker,
  },
  {
    id: 'studio-audio',
    labelAr: 'صوت استوديو',
    labelEn: 'Studio Audio',
    badge: 'new',
    frameClass: 'border-[#8B5CF6]/40 bg-[#181326] text-[#C4B5FD]',
    icon: AudioLines,
  },
  {
    id: 'sound-library',
    labelAr: 'مكتبة الأصوات',
    labelEn: 'Sound Library',
    badge: 'new',
    frameClass: 'border-[#F59E0B]/40 bg-[#22180E] text-[#FBBF24]',
    icon: Volume2,
  },
  {
    id: 'templates',
    labelAr: 'قوالب',
    labelEn: 'Templates',
    badge: 'new',
    frameClass: 'border-[#F43F5E]/40 bg-[#231218] text-[#FB7185]',
    icon: LayoutGrid,
  },

  // Row 6
  {
    id: 'pixel',
    labelAr: 'بكسل',
    labelEn: 'Pixel',
    badge: 'new',
    frameClass: 'border-[#818CF8]/40 bg-[#161529] text-[#A5B4FC]',
    icon: Activity,
  },
  {
    id: 'text-path',
    labelAr: 'نص على مسار',
    labelEn: 'Text on Path',
    badge: 'new',
    frameClass: 'border-[#EAB308]/40 bg-[#221B0F] text-[#FDE047]',
    icon: Spline,
  },
  {
    id: 'shapes-3d',
    labelAr: 'أشكال 3D',
    labelEn: '3D Shapes',
    badge: 'new',
    frameClass: 'border-[#38BDF8]/40 bg-[#101C26] text-[#7DD3FC]',
    icon: Box,
  },
  {
    id: 'carousel-3d',
    labelAr: 'عرض دائري 3D',
    labelEn: '3D Carousel',
    badge: 'new',
    frameClass: 'border-[#60A5FA]/40 bg-[#11192A] text-[#93C5FD]',
    icon: Orbit,
  },
];

function formatDurationShort(sec: number): string {
  const safe = Math.max(0, Math.round(Number.isFinite(sec) ? sec : 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function getProjectThumb(proj: ProjectState, assets: MediaAsset[]): string | null {
  const firstClip = proj.clips[0];
  if (!firstClip) return null;
  if (firstClip.kind === 'image' && firstClip.src) return firstClip.src;
  const matched = assets.find((a) => a.src === firstClip.src);
  return matched?.thumbnail || null;
}

export function HomeScreen({
  locale,
  hasApiKey,
  currentProject,
  resumeTimeSec = 0,
  lastEditedLabel,
  assets,
  recentSnapshots,
  onStartManual,
  onContinueCurrentProject,
  onOpenAiWithPrompt,
  onOpenPhotoToVideo,
  onSelectAiPreset,
  onOpenProjects,
  onOpenChat,
  onOpenSettings,
  onOpenFeature,
  onLaunchQuickTool,
  onRestoreSnapshot,
}: HomeScreenProps) {
  const isAr = locale === 'ar';
  const [commandText, setCommandText] = useState('');
  const hasActiveProject = currentProject.clips.length > 0;
  const activeProjectTitle =
    currentProject.title || (isAr ? 'المشروع الحالي' : 'Current Project');
  const activeProjectDuration = getProjectDuration(currentProject);
  const activeProjectThumb = hasActiveProject ? getProjectThumb(currentProject, assets) : null;
  const [applyToCurrent, setApplyToCurrent] = useState<boolean>(hasActiveProject);

  const quickShortcuts = [
    {
      id: 'cut',
      label: isAr ? 'قص' : 'Cut',
      prompt: isAr ? 'احذف الصمت والتكرار وقصّ المقاطع بإيقاع سريع' : 'Cut pauses and tighten pacing',
      icon: Scissors,
    },
    {
      id: 'captions',
      label: isAr ? 'ترجمة' : 'Captions',
      prompt: isAr ? 'أضف ترجمة عربية دقيقة متزامنة مع الصوت' : 'Add synced Arabic captions',
      icon: Subtitles,
    },
    {
      id: 'motion',
      label: isAr ? 'حركة' : 'Motion',
      prompt: isAr ? 'أضف حركة ديناميكية وانتقالات ناعمة بين اللقطات' : 'Add dynamic motion and transitions',
      icon: TrendingUp,
    },
    {
      id: 'zoom',
      label: isAr ? 'تكبير' : 'Zoom',
      prompt: isAr ? 'أضف تقريب وتكبير سينمائي في اللحظات المهمة' : 'Add punch-in zoom on key moments',
      icon: ZoomIn,
    },
    {
      id: 'audio',
      label: isAr ? 'صوت' : 'Audio',
      prompt: isAr ? 'أضف موسيقى خلفية متناسقة مع تحسين الصوت' : 'Add background music and balance audio',
      icon: Volume2,
    },
    {
      id: 'color',
      label: isAr ? 'ألوان' : 'Color',
      prompt: isAr ? 'نسّق الألوان بأسلوب سينمائي متكامل' : 'Apply cohesive cinematic color grading',
      icon: Palette,
    },
  ];

  const handleSubmitCommand = (e: React.FormEvent) => {
    e.preventDefault();
    onOpenAiWithPrompt(commandText.trim() || undefined, hasActiveProject && applyToCurrent);
  };

  // Build "Continue where you left off" cards: current project + saved snapshots
  const continueItems = [
    ...(currentProject.clips.length > 0
      ? [
          {
            id: '__current__',
            title: currentProject.title || (isAr ? 'المشروع الحالي' : 'Current Project'),
            duration: getProjectDuration(currentProject),
            thumb: getProjectThumb(currentProject, assets),
            hasAi: currentProject.captions.length > 0 || currentProject.markers.length > 0,
            isCurrent: true,
          },
        ]
      : []),
    ...recentSnapshots.map((snap) => ({
      id: snap.id,
      title: snap.name || snap.project.title,
      duration: getProjectDuration(snap.project),
      thumb: getProjectThumb(snap.project, assets),
      hasAi: snap.project.captions.length > 0 || snap.project.markers.length > 0,
      isCurrent: false,
    })),
  ];

  return (
    <div className="flex-1 min-h-0 flex flex-col home-aura-bg text-[#F4F5F7] relative overflow-hidden">
      {/* Scrollable Main Content */}
      <div className="flex-1 min-h-0 overflow-y-auto studio-scroll">
        <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-28 space-y-7">
          {/* Top App Header */}
          <header className="flex items-center justify-between gap-4">
            {/* Brand mark on right (RTL start) */}
            <div className="flex items-center gap-2.5 shrink-0">
              <img
                src="/icon-192.png"
                alt="Edit.Adel"
                className="w-9 h-9 rounded-xl border border-[#E2C275]/45 object-cover shadow-lg shadow-black/50"
              />
              <span
                dir="ltr"
                className="text-lg font-black tracking-tight whitespace-nowrap text-white"
              >
                Edit<span className="text-[#E2C275]">.</span>Adel
              </span>
            </div>

            {/* Settings Icon (for Gemini API Key) on left (RTL end) */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenSettings}
                className={`h-10 px-3 rounded-full border flex items-center gap-2 transition-colors ${
                  hasApiKey
                    ? 'bg-[#13151D]/90 border-white/10 text-[#F4F5F7] hover:border-[#E2C275]/50'
                    : 'bg-[#E2C275]/15 border-[#E2C275]/50 text-[#E2C275] hover:bg-[#E2C275]/25'
                }`}
                aria-label={isAr ? 'الإعدادات ومفتاح Gemini API' : 'Settings & Gemini API Key'}
                title={isAr ? 'إعدادات مفتاح Gemini API' : 'Gemini API Key Settings'}
              >
                <span className="text-xs font-semibold hidden sm:inline">
                  {hasApiKey
                    ? isAr
                      ? 'الإعدادات'
                      : 'Settings'
                    : isAr
                      ? 'أدخل مفتاح API'
                      : 'Add API Key'}
                </span>
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* 1. Greeting Section */}
          <section className="pt-1 space-y-1">
            <p className="text-sm font-medium text-[#B8BFCE]">
              {isAr ? 'أهلاً بك 👋' : 'Welcome back 👋'}
            </p>
            <h1 className="text-2xl sm:text-4xl font-extrabold text-white leading-tight [text-wrap:balance]">
              {isAr ? 'لنصنع فيديو مبهراً' : "Let's create an extraordinary video"}
            </h1>
          </section>

          {/* 1.5 Prominent Active Draft Resume Bar (directly above Manual Editing card) */}
          {hasActiveProject && (
            <button
              type="button"
              onClick={() => (onContinueCurrentProject || onStartManual)()}
              className="w-full rounded-3xl p-3.5 sm:p-4 bg-gradient-to-l from-[#241E10] via-[#151721] to-[#11131B] border border-[#E2C275]/55 hover:border-[#E2C275] shadow-xl shadow-black/40 flex items-center justify-between gap-3 sm:gap-4 text-start transition-all group"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="relative w-12 h-12 sm:w-14 sm:h-14 rounded-2xl overflow-hidden bg-[#0D0F16] border border-[#E2C275]/35 shrink-0 flex items-center justify-center">
                  {activeProjectThumb ? (
                    <img
                      src={activeProjectThumb}
                      alt={activeProjectTitle}
                      crossOrigin="anonymous"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <Clapperboard className="w-6 h-6 text-[#E2C275]" />
                  )}
                  <span className="absolute bottom-0.5 right-0.5 w-2.5 h-2.5 rounded-full bg-[#E2C275] ring-2 ring-[#0D0F16]" />
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-sm sm:text-base font-extrabold text-white truncate">
                    {isAr
                      ? `🎬 متابعة التعديل: ${activeProjectTitle}`
                      : `🎬 Continue Editing: ${activeProjectTitle}`}
                  </div>
                  <div className="flex items-center gap-2 flex-wrap text-[11px] sm:text-xs text-[#B8BFCE]">
                    <span
                      dir="ltr"
                      className="font-mono tabular-nums text-[#E2C275] font-bold"
                    >
                      {formatDurationShort(resumeTimeSec)} / {formatDurationShort(activeProjectDuration)}
                    </span>
                    <span className="text-white/25">•</span>
                    <span>
                      {lastEditedLabel
                        ? isAr
                          ? `آخر تعديل ${lastEditedLabel}`
                          : `Edited ${lastEditedLabel}`
                        : isAr
                          ? 'مسودة نشطة'
                          : 'Active draft'}
                    </span>
                    <span className="hidden sm:inline text-white/25">•</span>
                    <span className="hidden sm:inline">
                      {currentProject.clips.length}{' '}
                      {isAr ? 'مقطع' : currentProject.clips.length === 1 ? 'clip' : 'clips'}
                    </span>
                  </div>
                </div>
              </div>

              <span className="h-10 sm:h-11 px-3.5 sm:px-5 rounded-2xl bg-[#E2C275] group-hover:bg-[#ECD08B] text-[#090A0F] text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap shadow-lg shadow-[#E2C275]/20 transition-colors">
                <span>{isAr ? 'متابعة التحرير' : 'Continue'}</span>
                <ChevronLeft className={`w-4 h-4 stroke-[2.5] ${isAr ? '' : 'rotate-180'}`} />
              </span>
            </button>
          )}

          {/* Main 2-Column Hero Grid on Desktop / Stacked on Mobile */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
            {/* Large Gold "مونتاج يدوي" Card */}
            <div className="relative rounded-3xl p-5 sm:p-6 bg-gradient-to-br from-[#231E11] via-[#161411] to-[#13151D] border border-[#E2C275]/45 flex flex-col justify-between gap-6 shadow-xl overflow-hidden">
              <div className="flex items-start justify-between gap-4">
                <div className="w-14 h-14 rounded-2xl bg-[#E2C275] text-[#090A0F] flex items-center justify-center shrink-0 shadow-lg shadow-[#E2C275]/20">
                  <Scissors className="w-7 h-7" strokeWidth={2.2} />
                </div>
                <span className="text-xs font-bold text-[#4FD1C5] pt-1">
                  {isAr ? 'مجاني بالكامل' : 'Free forever'}
                </span>
              </div>

              <div className="space-y-3">
                <div className="space-y-1">
                  <h2 className="text-xl sm:text-2xl font-extrabold text-white">
                    {isAr ? 'مونتاج يدوي' : 'Manual Editing'}
                  </h2>
                  <p className="text-sm text-[#B8BFCE] leading-relaxed">
                    {isAr
                      ? 'جميع أدوات المونتاج بين يديك مجاناً'
                      : 'All editing tools right at your fingertips for free'}
                  </p>
                </div>

                <div className="pt-1 flex items-center justify-between gap-3 flex-wrap">
                  <button
                    type="button"
                    onClick={onStartManual}
                    className="h-11 px-6 rounded-2xl bg-[#E2C275] hover:bg-[#ECD08B] text-[#090A0F] text-sm font-extrabold inline-flex items-center gap-2 transition-colors shadow-lg shadow-[#E2C275]/20"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>{isAr ? 'ابدأ مجاناً' : 'Start Free'}</span>
                  </button>
                  <span className="text-xs text-[#98A0B3] truncate max-w-[180px]">
                    {isAr ? 'يبدأ مشروعاً جديداً نظيفاً' : 'Starts a clean new project'}
                  </span>
                </div>
              </div>
            </div>

            {/* "مونتاج كامل بالأوامر" AI Command Card */}
            <div className="rounded-3xl p-5 sm:p-6 bg-gradient-to-br from-[#1C1628] via-[#13151D] to-[#10181D] border border-[#A855F7]/30 flex flex-col justify-between gap-5 shadow-xl">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg sm:text-xl font-extrabold text-white flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[#EC4899]" />
                  <span>{isAr ? 'مونتاج كامل بالأوامر' : 'AI Command Editing'}</span>
                </h2>
                <button
                  type="button"
                  onClick={() => onOpenAiWithPrompt()}
                  className="text-xs font-semibold text-[#4FD1C5] hover:underline whitespace-nowrap"
                >
                  {isAr ? 'فتح المساعد' : 'Open AI'}
                </button>
              </div>

              <form onSubmit={handleSubmitCommand} className="space-y-3.5">
                {hasActiveProject && (
                  <button
                    type="button"
                    onClick={() => setApplyToCurrent((prev) => !prev)}
                    className={`w-full px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 transition-colors ${
                      applyToCurrent
                        ? 'bg-[#E2C275]/15 border-[#E2C275]/60 text-[#FDE68A]'
                        : 'bg-[#090A0F]/60 border-white/10 text-[#98A0B3] hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0 truncate">
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 ${
                          applyToCurrent ? 'text-[#E2C275]' : 'text-[#6B7280]'
                        }`}
                      />
                      <span className="truncate">
                        {isAr
                          ? `تطبيق على مشروعي الحالي: ${activeProjectTitle}`
                          : `Apply to current project: ${activeProjectTitle}`}
                      </span>
                    </span>
                    <span className="text-[10px] font-extrabold shrink-0 text-[#E2C275]">
                      {applyToCurrent
                        ? isAr
                          ? 'مفعّل'
                          : 'Active'
                        : isAr
                          ? 'جديد'
                          : 'New'}
                    </span>
                  </button>
                )}

                <div className="flex items-center gap-2 p-1.5 rounded-2xl bg-[#090A0F]/90 border border-white/10 focus-within:border-[#A855F7]/70 transition-colors">
                  <Sparkles className="w-4 h-4 text-[#4FD1C5] ms-2 shrink-0" />
                  <input
                    type="text"
                    value={commandText}
                    onChange={(e) => setCommandText(e.target.value)}
                    placeholder={
                      isAr
                        ? 'اكتب ما تريد تنفيذه في الفيديو...'
                        : 'Describe what you want to edit...'
                    }
                    className="flex-1 min-w-0 h-10 bg-transparent text-sm text-white placeholder-[#7C8497] focus:outline-none"
                  />
                  <button
                    type="submit"
                    aria-label={isAr ? 'إرسال الأمر للمونتاج الذكي' : 'Send AI command'}
                    className="w-10 h-10 rounded-xl ai-cta-gradient text-white flex items-center justify-center shrink-0 transition-transform active:scale-95"
                  >
                    <ChevronLeft className={`w-5 h-5 ${isAr ? '' : 'rotate-180'}`} />
                  </button>
                </div>

                {/* Quick Shortcut Buttons */}
                <div className="flex flex-wrap gap-2">
                  {quickShortcuts.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          onOpenAiWithPrompt(item.prompt, hasActiveProject && applyToCurrent)
                        }
                        className="h-9 px-3 rounded-xl bg-[#0F181D] hover:bg-[#17262D] border border-[#4FD1C5]/25 text-xs font-semibold text-[#D6F5F0] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                      >
                        <Icon className="w-3.5 h-3.5 text-[#4FD1C5]" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </form>
            </div>
          </div>

          {/* 1.8 Prominent Photo + Audio = Smart Video Banner */}
          {onOpenPhotoToVideo && (
            <button
              type="button"
              onClick={onOpenPhotoToVideo}
              className="w-full rounded-3xl p-4 sm:p-5 bg-gradient-to-l from-[#2A2110] via-[#17151C] to-[#111420] border border-[#E2C275]/55 hover:border-[#E2C275] shadow-xl shadow-black/45 flex items-center justify-between gap-3 sm:gap-5 text-start transition-all group"
            >
              <div className="flex items-center gap-3.5 min-w-0 flex-1">
                <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-2xl bg-[#E2C275] text-[#090A0F] flex items-center justify-center shrink-0 text-2xl shadow-lg shadow-[#E2C275]/25 group-hover:scale-105 transition-transform">
                  🖼️
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-sm sm:text-lg font-extrabold text-white leading-snug">
                      {isAr ? 'صور + صوت = فيديو ذكي' : 'Photos + Audio = Smart Video'}
                    </h2>
                    <span className="px-2 py-0.5 rounded-full bg-[#E2C275] text-[#090A0F] text-[10px] font-black leading-none shrink-0">
                      {isAr ? 'جديد · 6 قوالب' : 'NEW · 6 Templates'}
                    </span>
                  </div>
                  <p className="text-[11.5px] sm:text-xs text-[#C5CBD9] leading-relaxed line-clamp-2">
                    {isAr
                      ? 'اختر صورك وأضف أغنية أو تعليقاً صوتياً بالذكاء الاصطناعي، وسنوزّع الصور بحركة Ken Burns وترجمة عربية متزامنة تلقائياً'
                      : 'Pick your photos and add music or AI voiceover for auto Ken Burns motion and synced captions'}
                  </p>
                </div>
              </div>

              <span className="h-10 sm:h-11 px-3.5 sm:px-5 rounded-2xl bg-[#E2C275] group-hover:bg-[#ECD08B] text-[#090A0F] text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap shadow-lg shadow-[#E2C275]/20 transition-colors">
                <span>{isAr ? 'جرّب الآن' : 'Try Now'}</span>
                <ChevronLeft className={`w-4 h-4 stroke-[2.5] ${isAr ? '' : 'rotate-180'}`} />
              </span>
            </button>
          )}

          {/* 2. Free Features Horizontal Illustrated Cards (matches Screenshot 2) */}
          <section className="space-y-3">
            <div className="space-y-0.5">
              <h2 className="text-lg font-extrabold text-white">
                {isAr ? 'ميزات مجانية في التطبيق' : 'Free Features in the App'}
              </h2>
              <p className="text-xs text-[#98A0B3]">
                {isAr
                  ? 'اضغط على أي ميزة للتعرّف عليها وتجربتها مباشرة على الفيديو'
                  : 'Tap any feature to learn what it does and try it directly on your video'}
              </p>
            </div>

            <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-2 lg:grid-cols-4">
              {/* Card 1: فلاش */}
              <button
                type="button"
                onClick={() => onOpenFeature('flash')}
                className="w-[210px] sm:w-auto shrink-0 rounded-3xl p-3 bg-[#13151D] border border-white/10 hover:border-[#38BDF8]/50 text-start flex flex-col gap-3 transition-all group"
              >
                <div className="w-full h-32 rounded-2xl bg-gradient-to-b from-[#93C5FD] via-[#60A5FA] to-[#3B82F6] relative overflow-hidden flex items-end justify-center shadow-inner">
                  <div className="w-11 h-11 rounded-full bg-[#0F172A] border-2 border-white/85 absolute top-5 shadow-md" />
                  <div className="w-24 h-16 rounded-t-[40px] bg-[#0F172A] border-t-2 border-x-2 border-white/85" />
                  <span className="w-3 h-3 rounded-full bg-white absolute top-6 right-1/2 translate-x-6 blur-[1px]" />
                </div>
                <div className="space-y-1 px-1 pb-1">
                  <div className="flex items-center gap-1.5 text-sm font-extrabold text-white">
                    <Zap className="w-4 h-4 text-[#7DD3FC]" />
                    <span>{isAr ? 'فلاش' : 'Flash'}</span>
                  </div>
                  <p className="text-[11px] text-[#98A0B3] leading-relaxed">
                    {isAr
                      ? 'إضاءة فلاش مع المؤثرات الصوتية في اللحظة التي تختارها'
                      : 'Flash light pulse with sound effect at your chosen moment'}
                  </p>
                </div>
              </button>

              {/* Card 2: حذف الصمت */}
              <button
                type="button"
                onClick={() => onOpenFeature('silence')}
                className="w-[210px] sm:w-auto shrink-0 rounded-3xl p-3 bg-[#13151D] border border-white/10 hover:border-[#22D3EE]/50 text-start flex flex-col gap-3 transition-all group"
              >
                <div className="w-full h-32 rounded-2xl bg-[#0B0E14] border border-white/6 relative overflow-hidden flex flex-col justify-between p-3">
                  <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#98A0B3]">
                    <span>1:12</span>
                    <span className="w-2 h-2 rounded-full bg-[#22D3EE]/60" />
                  </div>
                  <div className="flex items-center justify-center gap-[3px] h-16">
                    {[28, 45, 72, 95, 68, 38, 82, 56, 22, 16, 16, 62, 90, 74, 48, 86, 52, 24, 18, 54, 78, 42].map(
                      (h, i) => (
                        <span
                          key={i}
                          className={`w-[3px] rounded-full ${
                            i === 9 || i === 10 || i === 18
                              ? 'bg-[#EF4444]/80'
                              : 'bg-[#22D3EE]'
                          }`}
                          style={{ height: `${h}%` }}
                        />
                      )
                    )}
                  </div>
                </div>
                <div className="space-y-1 px-1 pb-1">
                  <div className="flex items-center gap-1.5 text-sm font-extrabold text-white">
                    <AudioLines className="w-4 h-4 text-[#22D3EE]" />
                    <span>{isAr ? 'حذف الصمت' : 'Remove Silence'}</span>
                  </div>
                  <p className="text-[11px] text-[#98A0B3] leading-relaxed">
                    {isAr
                      ? 'يحذف فترات الصمت والتوقفات من كلامك تلقائياً'
                      : 'Automatically detects and removes dead air and pauses'}
                  </p>
                </div>
              </button>

              {/* Card 3: ترجمة تلقائية */}
              <button
                type="button"
                onClick={() => onOpenFeature('captions')}
                className="w-[210px] sm:w-auto shrink-0 rounded-3xl p-3 bg-[#13151D] border border-white/10 hover:border-[#4FD1C5]/50 text-start flex flex-col gap-3 transition-all group"
              >
                <div className="w-full h-32 rounded-2xl bg-[#0D0F16] border border-white/6 relative overflow-hidden flex flex-col items-center justify-end pb-4">
                  <div className="w-10 h-10 rounded-full bg-white/15 absolute top-5" />
                  <div className="w-20 h-12 rounded-t-[32px] bg-white/12 absolute bottom-5" />
                  <div className="relative z-10 flex items-center gap-1 text-xs font-extrabold text-white drop-shadow">
                    <span>{isAr ? 'هذا' : 'This'}</span>
                    <span className="px-1.5 py-0.5 rounded bg-[#FACC15] text-[#090A0F]">
                      {isAr ? 'سيُغيّر' : 'changes'}
                    </span>
                    <span>{isAr ? 'كل شيء' : 'everything'}</span>
                  </div>
                </div>
                <div className="space-y-1 px-1 pb-1">
                  <div className="flex items-center gap-1.5 text-sm font-extrabold text-white">
                    <Subtitles className="w-4 h-4 text-[#4ADE80]" />
                    <span>{isAr ? 'ترجمة تلقائية' : 'Auto Captions'}</span>
                  </div>
                  <p className="text-[11px] text-[#98A0B3] leading-relaxed">
                    {isAr
                      ? 'ترجمة كلمة بكلمة بأنماط الريلز الجذابة'
                      : 'Word-by-word captions styled for modern Reels'}
                  </p>
                </div>
              </button>

              {/* Card 4: قوالب جاهزة */}
              <button
                type="button"
                onClick={() => onOpenFeature('templates')}
                className="w-[210px] sm:w-auto shrink-0 rounded-3xl p-3 bg-[#13151D] border border-white/10 hover:border-[#F43F5E]/50 text-start flex flex-col gap-3 transition-all group"
              >
                <div className="w-full h-32 rounded-2xl bg-[#0D0F16] border border-white/6 relative overflow-hidden flex items-center justify-center p-3">
                  <div className="w-full rounded-xl bg-gradient-to-r from-[#1E2230] to-[#261621] border border-white/10 p-2.5 flex items-center gap-2 shadow-lg">
                    <span className="w-1.5 h-8 rounded-full bg-[#F43F5E]" />
                    <div className="space-y-1 text-start min-w-0">
                      <div className="text-[11px] font-extrabold text-white truncate">
                        {isAr ? 'عنوان متحرك' : 'Animated Title'}
                      </div>
                      <div className="inline-block px-1.5 py-0.5 rounded bg-[#F43F5E] text-[9px] font-bold text-white">
                        {isAr ? 'قالب احترافي' : 'Pro Lower Third'}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="space-y-1 px-1 pb-1">
                  <div className="flex items-center gap-1.5 text-sm font-extrabold text-white">
                    <LayoutGrid className="w-4 h-4 text-[#FB7185]" />
                    <span>{isAr ? 'قوالب جاهزة' : 'Ready Templates'}</span>
                  </div>
                  <p className="text-[11px] text-[#98A0B3] leading-relaxed">
                    {isAr
                      ? 'عناوين وإطارات متحركة جاهزة'
                      : 'Ready-made animated titles and motion frames'}
                  </p>
                </div>
              </button>
            </div>
          </section>

          {/* 2.5 Categorized One-Click Smart AI Editing Presets (12 Presets) */}
          <section className="pt-1">
            <AiPresetGallery
              locale={locale}
              onSelectPreset={(preset) => {
                if (onSelectAiPreset) {
                  onSelectAiPreset(preset);
                } else {
                  onOpenAiWithPrompt(isAr ? preset.promptAr : preset.promptEn);
                }
              }}
            />
          </section>

          {/* 3. Quick Tools 4-Column × 6-Row Grid (24 tools matching Screenshots 1 & 2) */}
          <section className="space-y-4">
            <h2 className="text-lg font-extrabold text-white">
              {isAr ? 'أدوات سريعة' : 'Quick Tools'}
            </h2>

            <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-8 gap-x-2.5 gap-y-5">
              {QUICK_TOOLS.map((tool) => {
                const Icon = tool.icon;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => onLaunchQuickTool(tool.id)}
                    className="flex flex-col items-center gap-2 group"
                  >
                    <span
                      className={`relative w-15 h-15 rounded-2xl border flex items-center justify-center shadow-lg transition-transform group-hover:scale-105 group-active:scale-95 ${tool.frameClass}`}
                    >
                      <Icon className="w-6 h-6" />

                      {/* Corner Badge */}
                      {tool.badge === 'AI' && (
                        <span className="absolute -top-2 -right-2 px-1.5 py-[2px] rounded-full bg-gradient-to-r from-[#4FD1C5] to-[#A855F7] text-[#090A0F] text-[9px] font-extrabold leading-none shadow">
                          AI
                        </span>
                      )}
                      {tool.badge === 'new' && (
                        <span className="absolute -top-2 -right-2 px-1.5 py-[2px] rounded-full bg-[#E2C275] text-[#090A0F] text-[9px] font-extrabold leading-none shadow">
                          {isAr ? 'جديد' : 'New'}
                        </span>
                      )}
                      {tool.badge === 'free' && (
                        <span className="absolute -top-2 -right-2 px-1.5 py-[2px] rounded-full bg-[#4FD1C5] text-[#090A0F] text-[9px] font-extrabold leading-none shadow">
                          {isAr ? 'مجاني' : 'Free'}
                        </span>
                      )}
                    </span>

                    <span className="text-[11px] font-semibold text-[#D6DCE8] text-center leading-tight line-clamp-2 max-w-[76px]">
                      {isAr ? tool.labelAr : tool.labelEn}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 4. Continue Where You Left Off (matches bottom of Screenshot 1) */}
          <section className="space-y-3 pt-1">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold text-white">
                {isAr ? 'أكمل من حيث توقفت' : 'Continue Where You Left Off'}
              </h2>
              <button
                type="button"
                onClick={onOpenProjects}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#B8BFCE] hover:text-[#E2C275] transition-colors whitespace-nowrap"
              >
                <span>{isAr ? 'الكل' : 'All'}</span>
                <ChevronLeft className={`w-4 h-4 ${isAr ? '' : 'rotate-180'}`} />
              </button>
            </div>

            {continueItems.length === 0 ? (
              <button
                type="button"
                onClick={onStartManual}
                className="w-full p-5 rounded-3xl bg-[#13151D] border border-dashed border-white/15 hover:border-[#E2C275]/50 text-center space-y-1.5 transition-colors"
              >
                <div className="text-sm font-bold text-white">
                  {isAr ? 'لا توجد مشاريع محفوظة بعد' : 'No saved projects yet'}
                </div>
                <div className="text-xs text-[#98A0B3]">
                  {isAr
                    ? 'اضغط هنا لبدء أول مشروع فيديو لك وحفظه تلقائياً على جهازك'
                    : 'Tap here to start your first video project and save it locally'}
                </div>
              </button>
            ) : (
              <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2 -mx-4 px-4 sm:mx-0 sm:px-0">
                {continueItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      item.isCurrent
                        ? (onContinueCurrentProject || onStartManual)()
                        : onRestoreSnapshot(item.id)
                    }
                    className="relative w-[132px] sm:w-[148px] aspect-[9/14] shrink-0 rounded-2xl overflow-hidden bg-[#13151D] border border-white/10 hover:border-[#E2C275]/55 shadow-xl group transition-all text-start"
                  >
                    {item.thumb ? (
                      <img
                        src={item.thumb}
                        alt={item.title}
                        crossOrigin="anonymous"
                        className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="absolute inset-0 bg-gradient-to-br from-[#231932] via-[#13151D] to-[#0E1E24] flex items-center justify-center">
                        <Clapperboard className="w-8 h-8 text-[#4FD1C5]/60" />
                      </div>
                    )}

                    {/* Subtle dark gradient for crisp overlay legibility */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-black/25" />

                    {/* AI badge top-left */}
                    {item.hasAi && (
                      <span className="absolute top-2.5 left-2.5 px-1.5 py-0.5 rounded-md bg-gradient-to-r from-[#C4B5FD] to-[#E9D5FF] text-[#090A0F] text-[10px] font-extrabold leading-none shadow">
                        AI
                      </span>
                    )}

                    {/* Duration badge + Title bottom */}
                    <div className="absolute inset-x-2.5 bottom-2.5 flex flex-col items-start gap-1">
                      <span
                        dir="ltr"
                        className="px-1.5 py-0.5 rounded bg-black/75 backdrop-blur text-[10px] font-mono font-bold tabular-nums text-white"
                      >
                        {formatDurationShort(item.duration)}
                      </span>
                      <span className="text-[11px] font-bold text-white/95 line-clamp-1 w-full">
                        {item.title}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Fixed Bottom Navigation Bar matching screenshots */}
      <nav
        aria-label={isAr ? 'التنقل الرئيسي' : 'Main Navigation'}
        className="fixed bottom-0 inset-x-0 z-40 bg-[#0A0B10]/95 backdrop-blur-md border-t border-white/8 pb-safe"
      >
        <div className="max-w-lg mx-auto grid grid-cols-5 items-end px-2 pt-1.5 pb-1">
          {/* 1. الرئيسية */}
          <button
            type="button"
            className="flex flex-col items-center justify-center gap-1 py-1 text-[#E2C275] min-h-[48px]"
          >
            <Home className="w-5 h-5" strokeWidth={2.2} />
            <span className="text-[10px] font-bold whitespace-nowrap">
              {isAr ? 'الرئيسية' : 'Home'}
            </span>
            <span className="w-5 h-0.5 rounded-full bg-[#E2C275]" />
          </button>

          {/* 2. مشاريعي */}
          <button
            type="button"
            onClick={onOpenProjects}
            className="flex flex-col items-center justify-center gap-1 py-1 text-[#98A0B3] hover:text-white min-h-[48px] transition-colors"
          >
            <FolderOpen className="w-5 h-5" />
            <span className="text-[10px] font-semibold whitespace-nowrap">
              {isAr ? 'مشاريعي' : 'Projects'}
            </span>
            <span className="w-5 h-0.5" />
          </button>

          {/* 3. Center Big Glowing AI Circle Button */}
          <div className="flex flex-col items-center justify-end -mt-6">
            <button
              type="button"
              onClick={() => onOpenAiWithPrompt()}
              aria-label={isAr ? 'المونتاج الذكي AI' : 'AI Auto-Montage'}
              className="w-15 h-15 rounded-full p-[3px] ai-orb-ring ai-orb-glow flex items-center justify-center transition-transform active:scale-95"
            >
              <span className="w-full h-full rounded-full bg-[#1C1628] flex items-center justify-center">
                <Sparkles className="w-6 h-6 text-white" strokeWidth={2.2} />
              </span>
            </button>
            <span dir="ltr" className="text-[10px] font-extrabold text-[#E2C275] mt-1 whitespace-nowrap">
              Edit.Adel AI
            </span>
          </div>

          {/* 4. المحادثات */}
          <button
            type="button"
            onClick={onOpenChat}
            className="flex flex-col items-center justify-center gap-1 py-1 text-[#98A0B3] hover:text-white min-h-[48px] transition-colors"
          >
            <MessageSquare className="w-5 h-5" />
            <span className="text-[10px] font-semibold whitespace-nowrap">
              {isAr ? 'المحادثات' : 'Chats'}
            </span>
            <span className="w-5 h-0.5" />
          </button>

          {/* 5. حسابي */}
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex flex-col items-center justify-center gap-1 py-1 text-[#98A0B3] hover:text-white min-h-[48px] transition-colors"
          >
            <User className="w-5 h-5" />
            <span className="text-[10px] font-semibold whitespace-nowrap">
              {isAr ? 'حسابي' : 'Account'}
            </span>
            <span className="w-5 h-0.5" />
          </button>
        </div>
      </nav>
    </div>
  );
}
