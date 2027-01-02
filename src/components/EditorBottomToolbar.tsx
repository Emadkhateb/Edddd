import React from 'react';
import {
  Activity,
  AudioLines,
  Box,
  CopyMinus,
  Droplets,
  Film,
  FolderPlus,
  Gauge,
  Grid2x2,
  ImagePlus,
  Layers,
  LayoutGrid,
  Map as MapIcon,
  Maximize,
  Mic,
  MoveHorizontal,
  Music2,
  Orbit,
  Palette,
  Scissors,
  SlidersHorizontal,
  Smartphone,
  SmilePlus,
  Sparkles,
  Spline,
  Square,
  Sticker,
  Subtitles,
  TrendingUp,
  Type,
  UserRound,
  Wand2,
  Waves,
  Zap,
} from 'lucide-react';
import { Locale } from '../types/editor';

export type EditorToolbarAction =
  | 'ai-auto'
  | 'photo-to-video'
  | 'add-audio'
  | 'cut-repeat'
  | 'bg-lines'
  | 'voiceover'
  | 'isolate-audio'
  | 'color-looks'
  | 'reels'
  | 'chroma-key'
  | 'wave'
  | 'edit-captions'
  | 'map-route'
  | 'popout-3d'
  | 'split-screen'
  | 'stretch-text'
  | 'flash'
  | 'face-retouch'
  | 'speed-ramp'
  | 'caption-styles'
  | 'scenes-3d'
  | 'trim-split'
  | 'add-text'
  | 'liquid-glass'
  | 'stickers'
  | 'visual-fx'
  | 'auto-captions'
  | 'transitions'
  | 'filters'
  | 'adjust-color'
  | 'motion'
  | 'camera-motion'
  | 'templates'
  | 'pixel'
  | 'text-path'
  | 'shapes-3d'
  | 'carousel-3d'
  | 'media'
  | 'aspect-ratio'
  | 'background'
  | 'remove-silence'
  | 'cut-by-speech';

interface EditorBottomToolbarProps {
  locale: Locale;
  isRecordingVoice: boolean;
  onAction: (action: EditorToolbarAction) => void;
}

interface ToolbarItemDef {
  id: EditorToolbarAction;
  labelAr: string;
  labelEn: string;
  isNew?: boolean;
  frameClass: string;
  icon: React.ComponentType<{ className?: string }>;
}

const TOOLBAR_ITEMS: ToolbarItemDef[] = [
  // Group 1: AI, Transitions & Audio (#2–#8; #1 مونتاج AI is rendered first as glowing circle)
  {
    id: 'transitions',
    labelAr: 'انتقالات',
    labelEn: 'Transitions',
    isNew: true,
    frameClass: 'border-[#E2C275]/80 bg-[#1D1911] text-[#E2C275]',
    icon: Film,
  },
  {
    id: 'photo-to-video',
    labelAr: 'صور + صوت',
    labelEn: 'Photo Video',
    isNew: true,
    frameClass: 'border-[#E2C275]/85 bg-gradient-to-br from-[#2A2211] to-[#13151D] text-[#E2C275]',
    icon: ImagePlus,
  },
  {
    id: 'add-audio',
    labelAr: 'أضف صوتاً',
    labelEn: 'Add Audio',
    isNew: true,
    frameClass: 'border-[#EC4899]/50 bg-[#1B1218] text-[#F472B6]',
    icon: Music2,
  },
  {
    id: 'camera-motion',
    labelAr: 'حركة وتكبير',
    labelEn: 'Zoom & Motion',
    isNew: true,
    frameClass: 'border-[#E2C275]/70 bg-[#1D1911] text-[#E2C275]',
    icon: Maximize,
  },
  {
    id: 'cut-repeat',
    labelAr: 'حذف التكرار',
    labelEn: 'Cut Repeat',
    isNew: true,
    frameClass: 'border-[#22D3EE]/50 bg-[#101C22] text-[#22D3EE]',
    icon: CopyMinus,
  },
  {
    id: 'bg-lines',
    labelAr: 'خطوط خلفية',
    labelEn: 'Back Lines',
    isNew: true,
    frameClass: 'border-[#6366F1]/50 bg-[#141729] text-[#818CF8]',
    icon: UserRound,
  },
  {
    id: 'voiceover',
    labelAr: 'تعليق صوتي',
    labelEn: 'Voiceover',
    isNew: true,
    frameClass: 'border-[#F43F5E]/50 bg-[#1E1318] text-[#FB7185]',
    icon: Mic,
  },
  {
    id: 'isolate-audio',
    labelAr: 'عزل الصوت',
    labelEn: 'Isolate',
    isNew: true,
    frameClass: 'border-[#EC4899]/50 bg-[#1D121E] text-[#F472B6]',
    icon: AudioLines,
  },
  {
    id: 'color-looks',
    labelAr: 'ألوان / فلاتر',
    labelEn: 'Color & Filters',
    isNew: true,
    frameClass: 'border-[#E2C275]/55 bg-[#1D1911] text-[#E2C275]',
    icon: Palette,
  },
  {
    id: 'reels',
    labelAr: 'ريلز',
    labelEn: 'Reels',
    isNew: true,
    frameClass: 'border-[#F59E0B]/50 bg-[#1D1710] text-[#FBBF24]',
    icon: Smartphone,
  },

  // Group 2: Motion & Effects (#9–#16)
  {
    id: 'chroma-key',
    labelAr: 'إزالة الكروما',
    labelEn: 'Chroma Key',
    isNew: true,
    frameClass: 'border-[#22C55E]/50 bg-[#101D17] text-[#4ADE80]',
    icon: Layers,
  },
  {
    id: 'wave',
    labelAr: 'موجة',
    labelEn: 'Wave',
    isNew: true,
    frameClass: 'border-[#38BDF8]/50 bg-[#111A24] text-[#7DD3FC]',
    icon: Waves,
  },
  {
    id: 'edit-captions',
    labelAr: 'تعديل الترجمة',
    labelEn: 'Edit Captions',
    isNew: true,
    frameClass: 'border-[#2DD4BF]/50 bg-[#101D1D] text-[#5EEAD4]',
    icon: Subtitles,
  },
  {
    id: 'map-route',
    labelAr: 'مسار الخريطة',
    labelEn: 'Map Route',
    isNew: true,
    frameClass: 'border-[#F43F5E]/50 bg-[#1F1317] text-[#FB7185]',
    icon: MapIcon,
  },
  {
    id: 'popout-3d',
    labelAr: 'بروز ثلاثي الأبعاد',
    labelEn: '3D Pop-out',
    isNew: true,
    frameClass: 'border-[#E2C275]/50 bg-[#1C1812] text-[#E2C275]',
    icon: Box,
  },
  {
    id: 'split-screen',
    labelAr: 'تقسيم الشاشة',
    labelEn: 'Split Screen',
    isNew: true,
    frameClass: 'border-[#4FD1C5]/50 bg-[#101C1F] text-[#5EEAD4]',
    icon: Grid2x2,
  },
  {
    id: 'stretch-text',
    labelAr: 'تمديد النص',
    labelEn: 'Stretch Text',
    isNew: true,
    frameClass: 'border-[#EAB308]/50 bg-[#1E1A11] text-[#FACC15]',
    icon: MoveHorizontal,
  },
  {
    id: 'flash',
    labelAr: 'إضاءة فلاش',
    labelEn: 'Flash Light',
    isNew: true,
    frameClass: 'border-[#38BDF8]/50 bg-[#111925] text-[#7DD3FC]',
    icon: Zap,
  },

  // Group 3: Enhancement & Styles (#17–#24)
  {
    id: 'face-retouch',
    labelAr: 'تحسين الوجه',
    labelEn: 'Face Enhance',
    isNew: true,
    frameClass: 'border-[#FDA4AF]/45 bg-[#1D1618] text-[#FECDD3]',
    icon: SmilePlus,
  },
  {
    id: 'speed-ramp',
    labelAr: 'منحنى السرعة',
    labelEn: 'Speed Ramp',
    isNew: true,
    frameClass: 'border-[#F97316]/50 bg-[#1E1611] text-[#FB923C]',
    icon: Gauge,
  },
  {
    id: 'caption-styles',
    labelAr: 'أنماط الترجمة',
    labelEn: '76 Styles',
    isNew: true,
    frameClass: 'border-[#34D399]/50 bg-[#101C19] text-[#6EE7B7]',
    icon: Subtitles,
  },
  {
    id: 'scenes-3d',
    labelAr: 'مشاهد 3D',
    labelEn: '3D Scenes',
    isNew: true,
    frameClass: 'border-[#F43F5E]/50 bg-[#1E1318] text-[#FB7185]',
    icon: LayoutGrid,
  },
  {
    id: 'trim-split',
    labelAr: 'تعديل وقص',
    labelEn: 'Split',
    frameClass: 'border-white/20 bg-[#141720] text-[#E6E9F2]',
    icon: Scissors,
  },
  {
    id: 'add-text',
    labelAr: 'نص',
    labelEn: 'Text',
    frameClass: 'border-[#E2C275]/55 bg-[#1D1911] text-[#E2C275]',
    icon: Type,
  },
  {
    id: 'liquid-glass',
    labelAr: 'زجاج سائل',
    labelEn: 'Liquid Glass',
    isNew: true,
    frameClass: 'border-[#38BDF8]/50 bg-[#101C22] text-[#7DD3FC]',
    icon: Droplets,
  },
  {
    id: 'stickers',
    labelAr: 'ملصقات',
    labelEn: 'Stickers',
    isNew: true,
    frameClass: 'border-[#D946EF]/50 bg-[#1C1322] text-[#E879F9]',
    icon: Sticker,
  },

  // Group 4: Effects & Media (#25–#40)
  {
    id: 'visual-fx',
    labelAr: 'مؤثرات بصرية',
    labelEn: 'Effects',
    frameClass: 'border-[#84CC16]/50 bg-[#151E11] text-[#A3E635]',
    icon: Wand2,
  },
  {
    id: 'auto-captions',
    labelAr: 'ترجمة تلقائية',
    labelEn: 'Auto Caption',
    frameClass: 'border-[#4ADE80]/50 bg-[#111E15] text-[#86EFAC]',
    icon: Sparkles,
  },
  {
    id: 'filters',
    labelAr: 'فلاتر',
    labelEn: 'Filters',
    frameClass: 'border-[#A78BFA]/50 bg-[#171525] text-[#C4B5FD]',
    icon: Palette,
  },
  {
    id: 'adjust-color',
    labelAr: 'ضبط الألوان',
    labelEn: 'Adjust',
    frameClass: 'border-[#64748B]/50 bg-[#141720] text-[#CBD5E1]',
    icon: SlidersHorizontal,
  },
  {
    id: 'motion',
    labelAr: 'تحريك',
    labelEn: 'Motion',
    frameClass: 'border-[#FB7185]/50 bg-[#1E1318] text-[#FDA4AF]',
    icon: TrendingUp,
  },
  {
    id: 'templates',
    labelAr: 'قوالب جاهزة',
    labelEn: 'Templates',
    frameClass: 'border-[#F43F5E]/50 bg-[#1F1317] text-[#FB7185]',
    icon: LayoutGrid,
  },
  {
    id: 'pixel',
    labelAr: 'بكسل',
    labelEn: 'Pixel',
    frameClass: 'border-[#818CF8]/50 bg-[#151526] text-[#A5B4FC]',
    icon: Activity,
  },
  {
    id: 'text-path',
    labelAr: 'نص على مسار',
    labelEn: 'Text Path',
    frameClass: 'border-[#EAB308]/50 bg-[#1E1A11] text-[#FDE047]',
    icon: Spline,
  },
  {
    id: 'shapes-3d',
    labelAr: 'أشكال 3D',
    labelEn: '3D Shapes',
    isNew: true,
    frameClass: 'border-[#38BDF8]/50 bg-[#111B24] text-[#7DD3FC]',
    icon: Box,
  },
  {
    id: 'carousel-3d',
    labelAr: 'عرض دائري 3D',
    labelEn: '3D Carousel',
    frameClass: 'border-[#60A5FA]/50 bg-[#121927] text-[#93C5FD]',
    icon: Orbit,
  },
  {
    id: 'media',
    labelAr: 'وسائط',
    labelEn: 'Media',
    frameClass: 'border-[#2DD4BF]/50 bg-[#111D1E] text-[#5EEAD4]',
    icon: FolderPlus,
  },
  {
    id: 'aspect-ratio',
    labelAr: 'المقاس',
    labelEn: 'Aspect Ratio',
    frameClass: 'border-white/20 bg-[#141720] text-[#E2E8F0]',
    icon: Maximize,
  },
  {
    id: 'background',
    labelAr: 'الخلفية',
    labelEn: 'Background',
    frameClass: 'border-white/20 bg-[#141720] text-[#CBD5E1]',
    icon: Layers,
  },
  {
    id: 'remove-silence',
    labelAr: 'حذف الصمت',
    labelEn: 'Cut Silence',
    frameClass: 'border-[#22D3EE]/50 bg-[#101C22] text-[#22D3EE]',
    icon: AudioLines,
  },
  {
    id: 'cut-by-speech',
    labelAr: 'قص بالكلام',
    labelEn: 'Cut Speech',
    frameClass: 'border-[#94A3B8]/45 bg-[#141720] text-[#E2E8F0]',
    icon: Subtitles,
  },
];

export function EditorBottomToolbar({
  locale,
  isRecordingVoice,
  onAction,
}: EditorBottomToolbarProps) {
  const isAr = locale === 'ar';

  return (
    <nav
      dir={isAr ? 'rtl' : 'ltr'}
      aria-label={isAr ? 'أدوات المحرر' : 'Editor toolbar'}
      className="shrink-0 bg-[#0B0C10] border-t border-white/[0.07] pt-3 pb-safe px-2.5 overflow-x-auto no-scrollbar"
    >
      <div className="flex items-start gap-2.5 min-w-max pe-3">
        {/* #1 — Circular Glowing "مونتاج AI" Orb pinned at far right (RTL start) */}
        <button
          type="button"
          onClick={() => onAction('ai-auto')}
          className="flex flex-col items-center gap-1.5 w-[68px] shrink-0 group"
        >
          <span className="w-13 h-13 rounded-full p-[2.5px] ai-orb-ring ai-orb-glow flex items-center justify-center group-active:scale-95 transition-transform">
            <span className="w-full h-full rounded-full bg-[#141020] flex items-center justify-center text-white">
              <Sparkles className="w-5 h-5" />
            </span>
          </span>
          <span className="text-[11px] font-bold text-[#F472B6] leading-tight whitespace-nowrap">
            {isAr ? 'مونتاج AI' : 'AI Edit'}
          </span>
        </button>

        {/* #2 – #40 Scrollable Colored-Frame Tools */}
        {TOOLBAR_ITEMS.map((item) => {
          const Icon = item.icon;
          const isVoiceActive = item.id === 'voiceover' && isRecordingVoice;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onAction(item.id)}
              className="flex flex-col items-center gap-1.5 w-[68px] shrink-0 group relative"
            >
              <span
                className={`relative w-13 h-13 rounded-2xl border flex items-center justify-center group-active:scale-95 transition-transform ${
                  isVoiceActive
                    ? 'border-red-500 bg-red-500/20 text-red-400 animate-pulse'
                    : item.frameClass
                }`}
              >
                {isVoiceActive ? (
                  <Square className="w-4 h-4 fill-current" />
                ) : (
                  <Icon className="w-5 h-5" />
                )}

                {item.isNew && !isVoiceActive && (
                  <span className="absolute -top-1.5 -right-1.5 px-1.5 py-[1px] rounded-full bg-[#E2C275] text-[#090A0F] text-[9px] font-extrabold leading-tight shadow">
                    {isAr ? 'جديد' : 'New'}
                  </span>
                )}
              </span>

              <span className="text-[10.5px] font-semibold text-[#D6DCE8] text-center leading-tight line-clamp-1 max-w-[70px]">
                {isVoiceActive
                  ? isAr
                    ? 'إيقاف'
                    : 'Stop'
                  : isAr
                    ? item.labelAr
                    : item.labelEn}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
