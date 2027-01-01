import {
  CaptionSfxType,
  CaptionStyleId,
  ColorGrade,
  MotionEffectId,
  MotionTemplateId,
  TextAnimationId,
  TransitionType,
} from '../types/editor';

export type PhotoToVideoTemplateId =
  | 'story-memories'
  | 'beat-sync-reels'
  | 'quote-podcast'
  | 'product-showcase'
  | 'cinematic-documentary'
  | 'celebration-events';

export interface PhotoToVideoTemplate {
  id: PhotoToVideoTemplateId;
  emoji: string;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  badgeAr: string;
  badgeEn: string;
  previewGradient: string;
  accentColor: string;
  syncMode: 'even' | 'beat-sync';
  motionPattern: Array<'zoom-in' | 'zoom-out' | 'pan-left' | 'pan-right'>;
  motionIntensity: number;
  transitions: TransitionType[];
  transitionDuration: number;
  grade: ColorGrade;
  captionStyle: CaptionStyleId;
  captionPosY: number;
  captionColor: string;
  captionHighlightColor: string;
  captionFontScale: number;
  captionAnim: TextAnimationId;
  captionSfxType: CaptionSfxType;
  introMotionGraphic?: {
    templateId: MotionTemplateId;
    defaultTextAr: string;
    defaultTextEn: string;
    subTextAr: string;
    subTextEn: string;
    duration: number;
    sfxId?: CaptionSfxType;
  };
}

export const PHOTO_TO_VIDEO_TEMPLATES: PhotoToVideoTemplate[] = [
  {
    id: 'story-memories',
    emoji: '✨',
    titleAr: 'قصة وذكريات',
    titleEn: 'Story & Memories',
    descAr: 'حركة تكبير وتصغير ناعمة (Ken Burns)، انتقالات تلاشي دافئة، وترجمة أنيقة في الأسفل.',
    descEn: 'Soft Ken Burns zoom & pan, warm fades, and clean bottom subtitles.',
    badgeAr: 'ناعم ودافئ',
    badgeEn: 'Warm Fade',
    previewGradient: 'from-[#2A2013] via-[#171312] to-[#0F111A]',
    accentColor: '#E2C275',
    syncMode: 'even',
    motionPattern: ['zoom-in', 'pan-right', 'zoom-out', 'pan-left'],
    motionIntensity: 0.95,
    transitions: ['crossfade', 'golden-fade', 'light-leak', 'crossfade'],
    transitionDuration: 0.65,
    grade: {
      exposure: 4,
      contrast: 10,
      highlights: -4,
      shadows: 8,
      saturation: 12,
      temperature: 14,
      tint: 2,
      fade: 8,
      vignette: 22,
      grain: 6,
      sharpen: 8,
      lutId: 'warm-film',
    },
    captionStyle: 'cinema',
    captionPosY: 82,
    captionColor: '#FFFFFF',
    captionHighlightColor: '#E2C275',
    captionFontScale: 1.0,
    captionAnim: 'fade',
    captionSfxType: 'none',
  },
  {
    id: 'beat-sync-reels',
    emoji: '🔥',
    titleAr: 'ريلز إيقاعي سريع',
    titleEn: 'Beat-Sync Reels',
    descAr: 'تغيير الصور تلقائياً على نبضات الصوت، انتقالات حركة خاطفة (Whip Pan & Zoom)، وترجمة في المنتصف.',
    descEn: 'Photos switch on detected audio beats with whip transitions and center captions.',
    badgeAr: 'إيقاع تلقائي',
    badgeEn: 'Beat-Sync',
    previewGradient: 'from-[#2B141E] via-[#181224] to-[#0E1320]',
    accentColor: '#F59E0B',
    syncMode: 'beat-sync',
    motionPattern: ['zoom-in', 'pan-left', 'zoom-out', 'pan-right'],
    motionIntensity: 1.35,
    transitions: ['whip-zoom-in', 'whip-right', 'zoom-in', 'whip-left', 'whip-zoom-out'],
    transitionDuration: 0.28,
    grade: {
      exposure: 3,
      contrast: 22,
      highlights: 4,
      shadows: 4,
      saturation: 20,
      temperature: 4,
      tint: 0,
      fade: 0,
      vignette: 18,
      grain: 0,
      sharpen: 18,
      lutId: 'vibrant-reels',
    },
    captionStyle: 'bold-pop',
    captionPosY: 50,
    captionColor: '#FFFFFF',
    captionHighlightColor: '#E2C275',
    captionFontScale: 1.22,
    captionAnim: 'pop',
    captionSfxType: 'soft-pop',
  },
  {
    id: 'quote-podcast',
    emoji: '🎙️',
    titleAr: 'بودكاست واقتباسات',
    titleEn: 'Quote & Podcast',
    descAr: 'خلفية داكنة أنيقة، حركة كاميرا بطيئة، وترجمة كلمة بكلمة متوهجة بالذهبي.',
    descEn: 'Dark refined aesthetic, slow camera drift, and golden glowing word-by-word captions.',
    badgeAr: 'توهج ذهبي',
    badgeEn: 'Gold Glow',
    previewGradient: 'from-[#211C10] via-[#12131B] to-[#090A0F]',
    accentColor: '#E2C275',
    syncMode: 'even',
    motionPattern: ['zoom-in', 'zoom-out', 'pan-left', 'pan-right'],
    motionIntensity: 0.72,
    transitions: ['dip-black', 'crossfade', 'lens-blur', 'crossfade'],
    transitionDuration: 0.6,
    grade: {
      exposure: -10,
      contrast: 18,
      highlights: -8,
      shadows: -6,
      saturation: -12,
      temperature: 6,
      tint: 0,
      fade: 6,
      vignette: 42,
      grain: 8,
      sharpen: 10,
      lutId: 'noir-gold',
    },
    captionStyle: 'luxury-gold',
    captionPosY: 58,
    captionColor: '#FFFFFF',
    captionHighlightColor: '#E2C275',
    captionFontScale: 1.15,
    captionAnim: 'typewriter',
    captionSfxType: 'none',
  },
  {
    id: 'product-showcase',
    emoji: '🛍️',
    titleAr: 'عرض منتجات وإعلان',
    titleEn: 'Product Showcase',
    descAr: 'تكبير تدريجي على تفاصيل كل صورة، نصوص ترويجية بارزة، وانتقالات وميض خاطفة.',
    descEn: 'Detail zoom-ins, bold promo titles, and crisp flash transitions.',
    badgeAr: 'إعلاني بارز',
    badgeEn: 'Commercial',
    previewGradient: 'from-[#292011] via-[#191614] to-[#0E1622]',
    accentColor: '#FACC15',
    syncMode: 'even',
    motionPattern: ['zoom-in', 'pan-right', 'zoom-in', 'pan-left'],
    motionIntensity: 1.2,
    transitions: ['camera-flash', 'flash-burst', 'zoom-in', 'slide-left'],
    transitionDuration: 0.34,
    grade: {
      exposure: 6,
      contrast: 20,
      highlights: 6,
      shadows: 10,
      saturation: 18,
      temperature: 2,
      tint: 0,
      fade: 0,
      vignette: 10,
      grain: 0,
      sharpen: 24,
      lutId: 'clean-studio',
    },
    captionStyle: 'modern-pill',
    captionPosY: 78,
    captionColor: '#FFFFFF',
    captionHighlightColor: '#E2C275',
    captionFontScale: 1.1,
    captionAnim: 'slide-up',
    captionSfxType: 'click',
    introMotionGraphic: {
      templateId: 'stamp-badge',
      defaultTextAr: 'عرض خاص',
      defaultTextEn: 'Featured Drop',
      subTextAr: 'اكتشف التفاصيل',
      subTextEn: 'Discover more',
      duration: 3.0,
      sfxId: 'soft-pop',
    },
  },
  {
    id: 'cinematic-documentary',
    emoji: '📖',
    titleAr: 'وثائقي وسرد قصصي',
    titleEn: 'Cinematic Documentary',
    descAr: 'ألوان سينمائية عميقة، تحريك أفقي بطيء للصور، وعناوين فصول احترافية.',
    descEn: 'Deep cinema grade, slow horizontal panning, and chapter title cards.',
    badgeAr: 'سينمائي عميق',
    badgeEn: 'Documentary',
    previewGradient: 'from-[#102028] via-[#12151E] to-[#1A1610]',
    accentColor: '#38BDF8',
    syncMode: 'even',
    motionPattern: ['pan-left', 'zoom-in', 'pan-right', 'zoom-out'],
    motionIntensity: 0.9,
    transitions: ['dip-black', 'cinema-bars', 'crossfade', 'film-burn'],
    transitionDuration: 0.78,
    grade: {
      exposure: -4,
      contrast: 24,
      highlights: -10,
      shadows: 6,
      saturation: -6,
      temperature: -8,
      tint: 3,
      fade: 10,
      vignette: 32,
      grain: 12,
      sharpen: 12,
      lutId: 'teal-orange',
    },
    captionStyle: 'cinema',
    captionPosY: 84,
    captionColor: '#FFFFFF',
    captionHighlightColor: '#E2C275',
    captionFontScale: 0.98,
    captionAnim: 'fade',
    captionSfxType: 'none',
    introMotionGraphic: {
      templateId: 'chapter-start',
      defaultTextAr: 'بداية الحكاية',
      defaultTextEn: 'Chapter One',
      subTextAr: 'الفصل الأول',
      subTextEn: 'PROLOGUE',
      duration: 3.2,
    },
  },
  {
    id: 'celebration-events',
    emoji: '🎉',
    titleAr: 'مناسبات وتهاني',
    titleEn: 'Celebration & Events',
    descAr: 'إطارات ذهبية، انتقالات مبهجة، ونصوص تهنئة متحركة جاهزة للمشاركة.',
    descEn: 'Golden frames, joyful transitions, and animated greeting titles.',
    badgeAr: 'مناسبة ذهبية',
    badgeEn: 'Festive Gold',
    previewGradient: 'from-[#2D210E] via-[#21151B] to-[#12141E]',
    accentColor: '#FDE047',
    syncMode: 'even',
    motionPattern: ['zoom-out', 'pan-right', 'zoom-in', 'pan-left'],
    motionIntensity: 1.05,
    transitions: ['golden-fade', 'light-leak', 'iris-circle', 'zoom-in'],
    transitionDuration: 0.55,
    grade: {
      exposure: 8,
      contrast: 12,
      highlights: 4,
      shadows: 12,
      saturation: 22,
      temperature: 18,
      tint: 4,
      fade: 4,
      vignette: 16,
      grain: 0,
      sharpen: 10,
      lutId: 'golden-hour',
    },
    captionStyle: 'luxury-gold',
    captionPosY: 76,
    captionColor: '#FFFFFF',
    captionHighlightColor: '#E2C275',
    captionFontScale: 1.12,
    captionAnim: 'bounce',
    captionSfxType: 'ding',
    introMotionGraphic: {
      templateId: 'full-title-card',
      defaultTextAr: 'كل عام وأنتم بخير',
      defaultTextEn: 'Happy Celebration',
      subTextAr: 'لحظات لا تُنسى',
      subTextEn: 'Unforgettable Moments',
      duration: 3.0,
      sfxId: 'ding',
    },
  },
];

export function getPhotoMotionParams(
  effect: MotionEffectId,
  intensity = 1.0
): {
  scaleStart: number;
  scaleEnd: number;
  panXStart: number;
  panXEnd: number;
  panYStart: number;
  panYEnd: number;
  motionEffect: MotionEffectId;
  motionIntensity: number;
} {
  const k = Math.max(0.4, Math.min(1.6, intensity));
  switch (effect) {
    case 'zoom-out':
      return {
        scaleStart: Number((1.0 + 0.22 * k).toFixed(2)),
        scaleEnd: 1.03,
        panXStart: 0,
        panXEnd: 0,
        panYStart: 0,
        panYEnd: 0,
        motionEffect: 'zoom-out',
        motionIntensity: k,
      };
    case 'pan-left':
      return {
        scaleStart: Number((1.12 + 0.04 * k).toFixed(2)),
        scaleEnd: Number((1.14 + 0.04 * k).toFixed(2)),
        panXStart: Number((5.5 * k).toFixed(1)),
        panXEnd: Number((-5.5 * k).toFixed(1)),
        panYStart: 0,
        panYEnd: 0,
        motionEffect: 'pan-left',
        motionIntensity: k,
      };
    case 'pan-right':
      return {
        scaleStart: Number((1.12 + 0.04 * k).toFixed(2)),
        scaleEnd: Number((1.14 + 0.04 * k).toFixed(2)),
        panXStart: Number((-5.5 * k).toFixed(1)),
        panXEnd: Number((5.5 * k).toFixed(1)),
        panYStart: 0,
        panYEnd: 0,
        motionEffect: 'pan-right',
        motionIntensity: k,
      };
    case 'zoom-in':
    default:
      return {
        scaleStart: 1.02,
        scaleEnd: Number((1.02 + 0.22 * k).toFixed(2)),
        panXStart: 0,
        panXEnd: 0,
        panYStart: 0,
        panYEnd: Number((-1.2 * k).toFixed(1)),
        motionEffect: 'zoom-in',
        motionIntensity: k,
      };
  }
}
