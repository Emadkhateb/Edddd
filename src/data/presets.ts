import {
  AspectRatio,
  BlendMode,
  CaptionSfxSettings,
  CaptionSfxType,
  CaptionStyleId,
  ChromaKeySettings,
  ColorFilterId,
  ColorGrade,
  Locale,
  MediaAsset,
  MotionSettings,
  ProjectState,
  SafeZoneMode,
  SpeedRampId,
  TextAnimationId,
  TransitionType,
} from '../types/editor';

export const SAMPLE_MEDIA_ASSETS: MediaAsset[] = [
  {
    id: 'asset-coastal',
    name: 'ساحل الغروب',
    kind: 'image',
    src: '/src/assets/images/clip_coastal_dusk_1798222852693.jpg',
    thumbnail: '/src/assets/images/clip_coastal_dusk_1798222852693.jpg',
    duration: 4.5,
    isSample: true,
  },
  {
    id: 'asset-espresso',
    name: 'قهوة الصباح',
    kind: 'image',
    src: '/src/assets/images/clip_cafe_espresso_1798222851375.jpg',
    thumbnail: '/src/assets/images/clip_cafe_espresso_1798222851375.jpg',
    duration: 4.0,
    isSample: true,
  },
  {
    id: 'asset-night',
    name: 'طريق المدينة ليلاً',
    kind: 'image',
    src: '/src/assets/images/clip_night_traffic_1798222853394.jpg',
    thumbnail: '/src/assets/images/clip_night_traffic_1798222853394.jpg',
    duration: 4.2,
    isSample: true,
  },
  {
    id: 'asset-artisan',
    name: 'حِرفة الفخار',
    kind: 'image',
    src: '/src/assets/images/clip_studio_artisan_1798222853986.jpg',
    thumbnail: '/src/assets/images/clip_studio_artisan_1798222853986.jpg',
    duration: 4.3,
    isSample: true,
  },
];

export const DEFAULT_GRADE: ColorGrade = {
  exposure: 0,
  contrast: 0,
  highlights: 0,
  shadows: 0,
  saturation: 0,
  temperature: 0,
  tint: 0,
  fade: 0,
  vignette: 0,
  grain: 0,
  sharpen: 0,
  lutId: 'none',
};

export const DEFAULT_CHROMA: ChromaKeySettings = {
  enabled: false,
  color: '#1f8a52',
  tolerance: 28,
  softness: 18,
  spill: 35,
  backdropColor: '#0d1117',
};

export const DEFAULT_MOTION: MotionSettings = {
  scaleStart: 1.0,
  scaleEnd: 1.0,
  panXStart: 0,
  panYStart: 0,
  panXEnd: 0,
  panYEnd: 0,
  rotation: 0,
  fitMode: 'contain',
  speed: 1,
  speedRamp: 'normal',
};

export interface LutPreset {
  id: string;
  labelAr: string;
  labelEn: string;
  swatch: string;
  values: Partial<ColorGrade>;
}

export const LUT_PRESETS: LutPreset[] = [
  {
    id: 'none',
    labelAr: 'أصلي',
    labelEn: 'Original',
    swatch: 'linear-gradient(135deg, #525d6d 0%, #8c96a5 100%)',
    values: {
      exposure: 0,
      contrast: 0,
      highlights: 0,
      shadows: 0,
      saturation: 0,
      temperature: 0,
      tint: 0,
      fade: 0,
      vignette: 0,
      grain: 0,
    },
  },
  {
    id: 'cinema-amber',
    labelAr: 'كهرمان سينمائي',
    labelEn: 'Cinema Amber',
    swatch: 'linear-gradient(135deg, #1d3948 0%, #d4893b 100%)',
    values: {
      contrast: 18,
      highlights: -10,
      shadows: 8,
      saturation: 12,
      temperature: 22,
      tint: -4,
      vignette: 26,
      grain: 14,
    },
  },
  {
    id: 'desert-gold',
    labelAr: 'ذهبي دافئ',
    labelEn: 'Desert Gold',
    swatch: 'linear-gradient(135deg, #6f4c2b 0%, #e6b873 100%)',
    values: {
      exposure: 8,
      contrast: 12,
      saturation: 18,
      temperature: 34,
      tint: 6,
      fade: 10,
      vignette: 18,
    },
  },
  {
    id: 'nordic-slate',
    labelAr: 'رمادي بارد',
    labelEn: 'Nordic Slate',
    swatch: 'linear-gradient(135deg, #1c2939 0%, #7d96b3 100%)',
    values: {
      contrast: 15,
      highlights: -14,
      shadows: 6,
      saturation: -24,
      temperature: -28,
      tint: -6,
      fade: 14,
    },
  },
  {
    id: 'kodak-matte',
    labelAr: 'فيلم مطفي',
    labelEn: 'Film Matte',
    swatch: 'linear-gradient(135deg, #2d3036 0%, #b59d7e 100%)',
    values: {
      contrast: 10,
      shadows: 14,
      highlights: -12,
      saturation: -8,
      temperature: 10,
      fade: 26,
      grain: 28,
      vignette: 20,
    },
  },
  {
    id: 'noir-silver',
    labelAr: 'أبيض وأسود',
    labelEn: 'Noir Silver',
    swatch: 'linear-gradient(135deg, #111317 0%, #d4d8df 100%)',
    values: {
      exposure: 4,
      contrast: 34,
      highlights: 8,
      shadows: -16,
      saturation: -100,
      vignette: 32,
      grain: 24,
    },
  },
];

export interface ColorFilterPreset {
  id: ColorFilterId;
  labelAr: string;
  labelEn: string;
  swatch: string;
  cssFilter: string;
  overlayMode: GlobalCompositeOperation;
  overlayColor: string;
  overlayAlpha: number;
  splitTopColor?: string;
  splitBottomColor?: string;
  vignette: number;
  lutId: string;
  values: Partial<ColorGrade>;
}

export const COLOR_FILTER_PRESETS: ColorFilterPreset[] = [
  {
    id: 'natural',
    labelAr: 'طبيعي',
    labelEn: 'Natural',
    swatch: 'linear-gradient(135deg, #4b5563 0%, #9ca3af 100%)',
    cssFilter: 'none',
    overlayMode: 'soft-light',
    overlayColor: 'transparent',
    overlayAlpha: 0,
    vignette: 0,
    lutId: 'none',
    values: {
      exposure: 0,
      contrast: 0,
      highlights: 0,
      shadows: 0,
      saturation: 0,
      temperature: 0,
      tint: 0,
      fade: 0,
      vignette: 0,
      grain: 0,
    },
  },
  {
    id: 'cinematic',
    labelAr: 'سينمائي دافئ',
    labelEn: 'Cinematic Warm',
    swatch: 'linear-gradient(135deg, #0f3d4c 0%, #e08a3c 100%)',
    cssFilter: 'contrast(1.14) saturate(1.22) brightness(1.04)',
    overlayMode: 'soft-light',
    overlayColor: 'rgba(245, 166, 78, 0.24)',
    overlayAlpha: 0.24,
    splitTopColor: 'rgba(255, 178, 86, 0.16)',
    splitBottomColor: 'rgba(18, 66, 88, 0.22)',
    vignette: 22,
    lutId: 'cinema-amber',
    values: {
      exposure: 4,
      contrast: 18,
      highlights: -8,
      shadows: 6,
      saturation: 20,
      temperature: 16,
      tint: -2,
      fade: 4,
      vignette: 22,
      grain: 8,
    },
  },
  {
    id: 'vibrant',
    labelAr: 'حيوي ريلز',
    labelEn: 'Vibrant Reels',
    swatch: 'linear-gradient(135deg, #ff5e62 0%, #ff9966 45%, #38bdf8 100%)',
    cssFilter: 'contrast(1.18) saturate(1.36) brightness(1.05)',
    overlayMode: 'overlay',
    overlayColor: 'rgba(255, 198, 128, 0.14)',
    overlayAlpha: 0.14,
    splitTopColor: 'rgba(255, 130, 92, 0.12)',
    splitBottomColor: 'rgba(56, 189, 248, 0.12)',
    vignette: 14,
    lutId: 'vibrant-reels',
    values: {
      exposure: 6,
      contrast: 22,
      highlights: 6,
      shadows: 6,
      saturation: 32,
      temperature: 8,
      tint: 2,
      fade: 0,
      vignette: 14,
      grain: 0,
    },
  },
  {
    id: 'dramatic',
    labelAr: 'تباين حاد',
    labelEn: 'Dramatic',
    swatch: 'linear-gradient(135deg, #090a0f 0%, #434343 55%, #b91c1c 100%)',
    cssFilter: 'contrast(1.30) saturate(1.08) brightness(0.97)',
    overlayMode: 'overlay',
    overlayColor: 'rgba(24, 28, 38, 0.28)',
    overlayAlpha: 0.28,
    splitTopColor: 'rgba(255, 255, 255, 0.06)',
    splitBottomColor: 'rgba(8, 10, 16, 0.34)',
    vignette: 34,
    lutId: 'dramatic-punch',
    values: {
      exposure: -4,
      contrast: 34,
      highlights: 10,
      shadows: -18,
      saturation: 8,
      temperature: -2,
      tint: 0,
      fade: 0,
      vignette: 34,
      grain: 12,
    },
  },
  {
    id: 'cool',
    labelAr: 'ليلي بارد',
    labelEn: 'Cool Night',
    swatch: 'linear-gradient(135deg, #0b1b33 0%, #1d4ed8 52%, #38bdf8 100%)',
    cssFilter: 'contrast(1.15) saturate(1.10) brightness(0.96) hue-rotate(-10deg)',
    overlayMode: 'soft-light',
    overlayColor: 'rgba(56, 152, 255, 0.30)',
    overlayAlpha: 0.30,
    splitTopColor: 'rgba(56, 189, 248, 0.16)',
    splitBottomColor: 'rgba(15, 34, 68, 0.28)',
    vignette: 26,
    lutId: 'nordic-slate',
    values: {
      exposure: -3,
      contrast: 18,
      highlights: -10,
      shadows: 4,
      saturation: 8,
      temperature: -28,
      tint: -6,
      fade: 6,
      vignette: 26,
      grain: 8,
    },
  },
  {
    id: 'luxury-gold',
    labelAr: 'ذهبي فاخر',
    labelEn: 'Luxury Gold',
    swatch: 'linear-gradient(135deg, #2d2111 0%, #c89d47 55%, #f3dea2 100%)',
    cssFilter: 'contrast(1.16) saturate(1.24) brightness(1.04) sepia(0.22)',
    overlayMode: 'soft-light',
    overlayColor: 'rgba(226, 194, 117, 0.34)',
    overlayAlpha: 0.34,
    splitTopColor: 'rgba(245, 208, 122, 0.20)',
    splitBottomColor: 'rgba(38, 28, 12, 0.24)',
    vignette: 22,
    lutId: 'desert-gold',
    values: {
      exposure: 6,
      contrast: 16,
      highlights: 4,
      shadows: 8,
      saturation: 20,
      temperature: 28,
      tint: 4,
      fade: 6,
      vignette: 22,
      grain: 6,
    },
  },
  {
    id: 'vintage',
    labelAr: 'كلاسيكي فينتاج',
    labelEn: 'Vintage Film',
    swatch: 'linear-gradient(135deg, #3c3127 0%, #a58b6f 55%, #d6c3a5 100%)',
    cssFilter: 'contrast(1.08) saturate(0.84) brightness(1.02) sepia(0.30)',
    overlayMode: 'soft-light',
    overlayColor: 'rgba(196, 154, 108, 0.30)',
    overlayAlpha: 0.30,
    splitTopColor: 'rgba(235, 210, 170, 0.16)',
    splitBottomColor: 'rgba(54, 42, 32, 0.24)',
    vignette: 24,
    lutId: 'kodak-matte',
    values: {
      exposure: 2,
      contrast: 10,
      highlights: -10,
      shadows: 14,
      saturation: -16,
      temperature: 18,
      tint: 2,
      fade: 24,
      vignette: 24,
      grain: 24,
    },
  },
  {
    id: 'bw',
    labelAr: 'أبيض وأسود',
    labelEn: 'Black & White',
    swatch: 'linear-gradient(135deg, #090a0f 0%, #64748b 50%, #f1f5f9 100%)',
    cssFilter: 'grayscale(1) contrast(1.28) brightness(1.02)',
    overlayMode: 'color',
    overlayColor: 'rgba(128, 128, 128, 1)',
    overlayAlpha: 1,
    splitTopColor: 'rgba(255, 255, 255, 0.06)',
    splitBottomColor: 'rgba(0, 0, 0, 0.24)',
    vignette: 30,
    lutId: 'noir-silver',
    values: {
      exposure: 4,
      contrast: 32,
      highlights: 8,
      shadows: -14,
      saturation: -100,
      temperature: 0,
      tint: 0,
      fade: 4,
      vignette: 30,
      grain: 18,
    },
  },
];

export function mapLutToColorFilter(lutId?: string): ColorFilterId {
  switch (lutId) {
    case 'cinema-amber':
    case 'warm-film':
    case 'teal-orange':
      return 'cinematic';
    case 'desert-gold':
    case 'golden-hour':
    case 'noir-gold':
      return 'luxury-gold';
    case 'nordic-slate':
    case 'clean-studio':
      return 'cool';
    case 'kodak-matte':
      return 'vintage';
    case 'noir-silver':
      return 'bw';
    case 'vibrant-reels':
      return 'vibrant';
    case 'dramatic-punch':
      return 'dramatic';
    case 'warm':
      return 'warm';
    default:
      return 'natural';
  }
}

export function getColorFilterPreset(id?: ColorFilterId | null): ColorFilterPreset {
  if (id === 'warm') {
    return COLOR_FILTER_PRESETS.find((p) => p.id === 'cinematic') || COLOR_FILTER_PRESETS[0];
  }
  return (
    COLOR_FILTER_PRESETS.find((p) => p.id === id) || COLOR_FILTER_PRESETS[0]
  );
}

export interface SpeedPreset {
  id: SpeedRampId;
  labelAr: string;
  labelEn: string;
  speed: number;
  descAr: string;
  descEn: string;
}

export const SPEED_PRESETS: SpeedPreset[] = [
  { id: 'normal', labelAr: 'سرعة ثابتة', labelEn: 'Normal', speed: 1, descAr: 'حركة خطّية متوازنة', descEn: 'Linear constant pace' },
  { id: 'slow-mo', labelAr: 'بطيء ناعم', labelEn: 'Slow Mo', speed: 0.5, descAr: 'نصف السرعة الأساسية', descEn: 'Half-speed playback' },
  { id: 'hyper', labelAr: 'تسريع مضاعف', labelEn: 'Hyper 2x', speed: 2, descAr: 'مضاعفة الإيقاع للقطات', descEn: 'Double-time montage' },
  { id: 'flash-in', labelAr: 'دخول خاطف', labelEn: 'Flash In', speed: 1.25, descAr: 'سريع بالبداية ثم يستقر', descEn: 'Fast start, smooth hold' },
  { id: 'hero-slow', labelAr: 'لحظة بطولية', labelEn: 'Hero Slow', speed: 0.75, descAr: 'يتباطأ في منتصف اللقطة', descEn: 'Dips slow at mid-clip' },
  { id: 'ease-out', labelAr: 'تهدئة ختامية', labelEn: 'Ease Out', speed: 1, descAr: 'يتباطأ بنعومة في النهاية', descEn: 'Decelerates into the cut' },
  { id: 'montage', labelAr: 'نبض مونتاج', labelEn: 'Montage', speed: 1.5, descAr: 'تدرّج حيوي سريع وبطيء', descEn: 'Rhythmic fast-slow pulse' },
];

export const TRANSITION_OPTIONS: { id: TransitionType; labelAr: string; labelEn: string }[] = [
  { id: 'none', labelAr: 'بدون انتقال (قطع مباشر)', labelEn: 'Cut' },
  { id: 'crossfade', labelAr: 'تلاشي ناعم', labelEn: 'Crossfade' },
  { id: 'dip-black', labelAr: 'تلاشي إلى الأسود', labelEn: 'Dip to Black' },
  { id: 'dip-white', labelAr: 'تلاشي إلى الأبيض', labelEn: 'Flash White' },
  { id: 'wipe-right', labelAr: 'مسح لليمين', labelEn: 'Wipe Right' },
  { id: 'wipe-left', labelAr: 'مسح لليسار', labelEn: 'Wipe Left' },
  { id: 'wipe-up', labelAr: 'مسح للأعلى', labelEn: 'Wipe Up' },
  { id: 'wipe-down', labelAr: 'مسح للأسفل', labelEn: 'Wipe Down' },
  { id: 'iris-circle', labelAr: 'فتحة دائرية', labelEn: 'Iris Circle' },
  { id: 'zoom-in', labelAr: 'تكبير سريع', labelEn: 'Zoom In' },
  { id: 'zoom-out', labelAr: 'تصغير سريع', labelEn: 'Zoom Out' },
  { id: 'slide-left', labelAr: 'انزلاق لليسار', labelEn: 'Slide Left' },
  { id: 'slide-right', labelAr: 'انزلاق لليمين', labelEn: 'Slide Right' },
  { id: 'whip-right', labelAr: 'خطف سريع يمين', labelEn: 'Whip Right' },
  { id: 'whip-left', labelAr: 'خطف سريع يسار', labelEn: 'Whip Left' },
  { id: 'whip-up', labelAr: 'خطف سريع أعلى', labelEn: 'Whip Up' },
  { id: 'whip-down', labelAr: 'خطف سريع أسفل', labelEn: 'Whip Down' },
  { id: 'spin-cw', labelAr: 'دوران سينمائي', labelEn: 'Spin' },
  { id: 'glitch', labelAr: 'تشويش تلفزيوني', labelEn: 'Glitch' },
  { id: 'rgb-split', labelAr: 'انزياح لوني RGB', labelEn: 'RGB Split' },
  { id: 'split-h', labelAr: 'انقسام أفقي', labelEn: 'Split Horizontal' },
  { id: 'split-v', labelAr: 'انقسام عمودي', labelEn: 'Split Vertical' },
  { id: 'ripple', labelAr: 'تموّج عدسة', labelEn: 'Ripple Warp' },
  { id: 'pixelate', labelAr: 'بيكسل رقمي', labelEn: 'Pixelate' },
  { id: 'light-leak', labelAr: 'وميض ضوئي دافئ', labelEn: 'Light Leak' },
  { id: 'motion-blur', labelAr: 'ضبابية حركة', labelEn: 'Motion Blur' },
  { id: 'cinema-bars', labelAr: 'ستارة سينمائية', labelEn: 'Cinema Bars' },
  { id: 'golden-fade', labelAr: 'تلاشي ذهبي دافئ', labelEn: 'Golden Fade' },
  { id: 'flash-burst', labelAr: 'انفجار ضوئي', labelEn: 'Flash Burst' },
];

export const BLEND_MODES: { id: BlendMode; labelAr: string; labelEn: string }[] = [
  { id: 'source-over', labelAr: 'عادي', labelEn: 'Normal' },
  { id: 'multiply', labelAr: 'مضاعفة (تغميق)', labelEn: 'Multiply' },
  { id: 'screen', labelAr: 'شاشة (تفتيح)', labelEn: 'Screen' },
  { id: 'overlay', labelAr: 'تراكب متوازن', labelEn: 'Overlay' },
  { id: 'hard-light', labelAr: 'إضاءة قوية', labelEn: 'Hard Light' },
  { id: 'soft-light', labelAr: 'إضاءة ناعمة', labelEn: 'Soft Light' },
  { id: 'difference', labelAr: 'فرق لوني', labelEn: 'Difference' },
];

export const ASPECT_RATIOS: { id: AspectRatio; label: string; labelAr: string; width: number; height: number; descAr: string; descEn: string }[] = [
  { id: '16:9', label: '16:9', labelAr: 'أفقي 16:9', width: 1280, height: 720, descAr: 'يوتيوب وعرض سينمائي', descEn: 'YouTube / Widescreen' },
  { id: '9:16', label: '9:16', labelAr: 'عمودي 9:16', width: 720, height: 1280, descAr: 'ريلز وتيك توك وشورتس', descEn: 'Reels / TikTok' },
  { id: '1:1', label: '1:1', labelAr: 'مربّع 1:1', width: 1080, height: 1080, descAr: 'منشور مربّع', descEn: 'Square Feed' },
  { id: '4:5', label: '4:5', labelAr: 'طولي 4:5', width: 864, height: 1080, descAr: 'منشور عمودي', descEn: 'Portrait Post' },
];

export const SAFE_ZONES: { id: SafeZoneMode; labelAr: string; labelEn: string }[] = [
  { id: 'none', labelAr: 'بدون إطار أمان', labelEn: 'No Guides' },
  { id: 'reels', labelAr: 'مناطق أمان ريلز', labelEn: 'Reels Zones' },
  { id: 'tiktok', labelAr: 'مناطق أمان تيك توك', labelEn: 'TikTok Zones' },
  { id: 'shorts', labelAr: 'مناطق أمان شورتس', labelEn: 'Shorts Zones' },
  { id: 'broadcast', labelAr: 'منطقة أمان العناوين', labelEn: 'Title Safe' },
];

export const DEFAULT_CAPTION_SFX: CaptionSfxSettings = {
  enabled: false,
  type: 'soft-pop',
  volume: 1.0,
  trigger: 'line',
};

export const CAPTION_STYLES: {
  id: CaptionStyleId;
  labelAr: string;
  labelEn: string;
  descAr: string;
  descEn: string;
  defaultHighlight: string;
  defaultColor: string;
  defaultAnimation: TextAnimationId;
}[] = [
  {
    id: 'word-pop',
    labelAr: 'قالب ريلز كلمة كلمة المتوهج (Word-Pop)',
    labelEn: 'Viral Word-Pop Style',
    descAr: 'كلمة منطوقة علوية كبيرة متوهجة (#F59E0B) مع نبض، وباقي الكلمات بيضاء أسفلها بدون صندوق',
    descEn: 'Extra-large glowing active word on top with crisp white context words below, no box',
    defaultHighlight: '#F59E0B',
    defaultColor: '#FFFFFF',
    defaultAnimation: 'word-reveal',
  },
  {
    id: 'editorial-news',
    labelAr: '🎙️ قالب ريلز إخباري ووثائقي (Editorial News Style)',
    labelEn: '🎙️ Editorial News Style',
    descAr: 'الترجمة العلوية بأسلوب العربية: خط 46px أبيض + أحمر #EF4444 (52px) + أرقام عملاقة 72px بتدرج أزرق #60A5FA←#2563EB وحد أبيض، وحركة نبضة وتوهج 0.18ث',
    descEn: 'Upper-zone Al Arabiya reels style: 46px white / 52px glowing #EF4444 red / 72px gradient #60A5FA→#2563EB blue numbers, 0.18s pop & motion blur',
    defaultHighlight: '#EF4444',
    defaultColor: '#FFFFFF',
    defaultAnimation: 'news-ticker',
  },
  {
    id: 'bold-pop',
    labelAr: 'ريلز الأصفر المتفاعل',
    labelEn: 'Reels Yellow Pop',
    descAr: 'خلفية صفراء #FACC15 تتحرك مع الكلمة المنطوقة ونص أسود عريض',
    descEn: 'Vibrant yellow moving pill with bold black text',
    defaultHighlight: '#FACC15',
    defaultColor: '#FFFFFF',
    defaultAnimation: 'elastic-pop',
  },
  {
    id: 'neon-green',
    labelAr: 'ريلز الأخضر النيون',
    labelEn: 'Reels Neon Green',
    descAr: 'خلفية خضراء #22C55E مع نص أبيض عريض وحد أسود',
    descEn: 'Neon green word pill with bold white text and black stroke',
    defaultHighlight: '#22C55E',
    defaultColor: '#FFFFFF',
    defaultAnimation: 'impact-shake',
  },
  {
    id: 'modern-pill',
    labelAr: 'الكبسولة السوداء',
    labelEn: 'Black Pill',
    descAr: 'خلفية سوداء شبه شفافة #000000CC بحواف دائرية ونص أبيض نقي',
    descEn: 'Semi-transparent dark pill with pure white text',
    defaultHighlight: '#FFFFFF',
    defaultColor: '#FFFFFF',
    defaultAnimation: 'smooth-slide-up',
  },
  {
    id: 'white-pill',
    labelAr: 'الكبسولة البيضاء',
    labelEn: 'White Pill',
    descAr: 'خلفية بيضاء #FFFFFF بحواف دائرية ونص أسود فخم',
    descEn: 'Crisp white pill with luxury black text',
    defaultHighlight: '#FFFFFF',
    defaultColor: '#090A0F',
    defaultAnimation: 'dynamic-expand',
  },
  {
    id: 'neon-glow',
    labelAr: 'النيون البنفسجي المتوهج',
    labelEn: 'Purple Neon Glow',
    descAr: 'نص أبيض مع توهج خارجي بنفسجي #A855F7 وحد ملون',
    descEn: 'White text with purple outer bloom and glow stroke',
    defaultHighlight: '#A855F7',
    defaultColor: '#FFFFFF',
    defaultAnimation: 'neon-pulse',
  },
  {
    id: 'luxury-gold',
    labelAr: 'الذهبي الفاخر',
    labelEn: 'Luxury Gold',
    descAr: 'تدرج ذهبي #E2C275 مع ظل أسود عميق وخط عربي عريض',
    descEn: 'Metallic gold gradient with deep shadow',
    defaultHighlight: '#E2C275',
    defaultColor: '#E2C275',
    defaultAnimation: 'dynamic-expand',
  },
  {
    id: 'breaking-red',
    labelAr: 'الأحمر العاجل',
    labelEn: 'Breaking Red',
    descAr: 'خلفية حمراء #EF4444 للتركيز مع نص أبيض عريض',
    descEn: 'Bold crimson backdrop for urgent Reels & news',
    defaultHighlight: '#EF4444',
    defaultColor: '#FFFFFF',
    defaultAnimation: 'news-ticker',
  },
  {
    id: 'cyan-glow',
    labelAr: 'السماوي المضيء',
    labelEn: 'Cyan Highlight',
    descAr: 'نص أبيض مع تظليل أزرق سماوي #0EA5E9 متوهج',
    descEn: 'Crisp white text with glowing sky-blue highlight',
    defaultHighlight: '#0EA5E9',
    defaultColor: '#FFFFFF',
    defaultAnimation: 'blur-flash',
  },
  {
    id: 'cinema',
    labelAr: 'السينمائي الكلاسيكي',
    labelEn: 'Classic Cinema',
    descAr: 'نص أبيض بظل ناعم جداً بدون خلفية وحركة ظهور هادئة',
    descEn: 'Clean white text with ultra-soft shadow and gentle fade',
    defaultHighlight: '#FFFFFF',
    defaultColor: '#FFFFFF',
    defaultAnimation: 'smooth-slide-up',
  },
  {
    id: 'bold-stroke',
    labelAr: 'المخطط الحاد',
    labelEn: 'Bold Stroke',
    descAr: 'نص أبيض بحد أسود سميك لوضوح تام فوق أي خلفية',
    descEn: 'White text with thick crisp black outline',
    defaultHighlight: '#000000',
    defaultColor: '#FFFFFF',
    defaultAnimation: 'impact-shake',
  },
  {
    id: 'fire-gradient',
    labelAr: 'التدرج الناري',
    labelEn: 'Fire Gradient',
    descAr: 'خلفية متدرجة بين البرتقالي والوردي مع نص أبيض',
    descEn: 'Vibrant orange-to-pink gradient pill with white text',
    defaultHighlight: '#F97316',
    defaultColor: '#FFFFFF',
    defaultAnimation: 'elastic-pop',
  },
  {
    id: 'frosted-glass',
    labelAr: 'الزجاج الشفاف',
    labelEn: 'Frosted Glass',
    descAr: 'خلفية ضبابية زجاجية مع إطار أبيض رفيع',
    descEn: 'Translucent glass pill with thin white border',
    defaultHighlight: '#FFFFFF',
    defaultColor: '#FFFFFF',
    defaultAnimation: 'blur-flash',
  },
  {
    id: 'lower-third',
    labelAr: 'شريط تعريفي',
    labelEn: 'Lower Third',
    descAr: 'شريط إخباري أنيق بحد جانبي ذهبي',
    descEn: 'Editorial broadcast bar with gold accent edge',
    defaultHighlight: '#E2C275',
    defaultColor: '#FFFFFF',
    defaultAnimation: 'news-ticker',
  },
  {
    id: 'minimal',
    labelAr: 'نص شفاف بسيط',
    labelEn: 'Minimal',
    descAr: 'نص نقي خفيف الظل بدون خلفية',
    descEn: 'Clean shadowed text with no box',
    defaultHighlight: '#FFFFFF',
    defaultColor: '#F1F5F9',
    defaultAnimation: 'fade',
  },
];

export const PRO_CAPTION_TEMPLATE_IDS: CaptionStyleId[] = [
  'word-pop',
  'editorial-news',
  'bold-pop',
  'neon-green',
  'modern-pill',
  'white-pill',
  'neon-glow',
  'luxury-gold',
  'breaking-red',
  'cyan-glow',
  'cinema',
  'bold-stroke',
  'fire-gradient',
  'frosted-glass',
];

export const CAPTION_ACCENT_SWATCHES: Partial<Record<CaptionStyleId, { color: string; labelAr: string }[]>> = {
  'word-pop': [
    { color: '#F59E0B', labelAr: 'برتقالي ذهبي' },
    { color: '#E2C275', labelAr: 'ذهبي دافئ' },
    { color: '#FB923C', labelAr: 'عنبر متوهج' },
    { color: '#FACC15', labelAr: 'أصفر فاقع' },
  ],
  'editorial-news': [
    { color: '#EF4444', labelAr: 'أحمر متوهج' },
    { color: '#F97316', labelAr: 'برتقالي إخباري' },
    { color: '#60A5FA', labelAr: 'أزرق سماوي' },
    { color: '#E2C275', labelAr: 'ذهبي وثائقي' },
  ],
  'bold-pop': [
    { color: '#FACC15', labelAr: 'أصفر' },
    { color: '#22C55E', labelAr: 'أخضر نيون' },
    { color: '#FFFFFF', labelAr: 'أبيض' },
    { color: '#E2C275', labelAr: 'ذهبي' },
  ],
  'neon-green': [
    { color: '#22C55E', labelAr: 'أخضر نيون' },
    { color: '#39FF14', labelAr: 'ليموني' },
    { color: '#10B981', labelAr: 'زمردي' },
    { color: '#FACC15', labelAr: 'أصفر' },
  ],
  'neon-glow': [
    { color: '#A855F7', labelAr: 'بنفسجي' },
    { color: '#0EA5E9', labelAr: 'سماوي' },
    { color: '#E2C275', labelAr: 'ذهبي' },
    { color: '#EC4899', labelAr: 'وردي' },
  ],
  'cyan-glow': [
    { color: '#0EA5E9', labelAr: 'سماوي' },
    { color: '#22D3EE', labelAr: 'فيروزي' },
    { color: '#3B82F6', labelAr: 'أزرق' },
    { color: '#A855F7', labelAr: 'بنفسجي' },
  ],
  'modern-pill': [
    { color: '#FFFFFF', labelAr: 'أبيض' },
    { color: '#E2C275', labelAr: 'ذهبي' },
    { color: '#0EA5E9', labelAr: 'سماوي' },
    { color: '#A855F7', labelAr: 'بنفسجي' },
  ],
};

export const CAPTION_SFX_OPTIONS: {
  id: CaptionSfxType;
  labelAr: string;
  labelEn: string;
  descAr: string;
}[] = [
  {
    id: 'soft-pop',
    labelAr: 'صوت «تش» حاد وواضح',
    labelEn: 'Crisp Pop / Tch',
    descAr: 'نقرة بارزة وواضحة تخترق الصوت',
  },
  {
    id: 'bubble-pop',
    labelAr: 'فقاعة ناعمة',
    labelEn: 'Bubble Pop',
    descAr: 'فرقعة فقاعة مرنة وممتعة',
  },
  {
    id: 'whoosh',
    labelAr: 'سحب هواء سريع',
    labelEn: 'Fast Whoosh',
    descAr: 'اندفاع هوائي قوي وسريع',
  },
  {
    id: 'click',
    labelAr: 'نقرة رقمية حادة',
    labelEn: 'Sharp Click',
    descAr: 'نقرة إلكترونية خاطفة ودقيقة',
  },
  {
    id: 'swoosh',
    labelAr: 'انزلاق',
    labelEn: 'Swoosh',
    descAr: 'حركة انزلاقية ناعمة وعالية الوضوح',
  },
  {
    id: 'ding',
    labelAr: 'تأكيد خفيف',
    labelEn: 'Ding',
    descAr: 'رنّة جرس ناعمة للفت الانتباه',
  },
  {
    id: 'typewriter',
    labelAr: 'آلة كاتبة',
    labelEn: 'Typewriter',
    descAr: 'ضغطة مفتاح ميكانيكية حقيقية',
  },
  {
    id: 'sub-thump',
    labelAr: 'نبضة عميقة',
    labelEn: 'Sub Thump',
    descAr: 'ضربة بيس سينمائية قصيرة وقوية',
  },
];

export const AI_VOICES: { id: string; labelAr: string; labelEn: string; toneAr: string; toneEn: string }[] = [
  { id: 'Charon', labelAr: 'معلّق وثائقي عميق', labelEn: 'Charon (Deep)', toneAr: 'صوت رجالي هادئ ورزين', toneEn: 'Calm documentary narrator' },
  { id: 'Kore', labelAr: 'مقدّمة واضحة وناعمة', labelEn: 'Kore (Clear)', toneAr: 'صوت نسائي احترافي نقي', toneEn: 'Crisp studio presenter' },
  { id: 'Puck', labelAr: 'راوٍ شاب حماسي', labelEn: 'Puck (Upbeat)', toneAr: 'مثالي لمقاطع ريلز وتيك توك', toneEn: 'Energetic social host' },
  { id: 'Fenrir', labelAr: 'صوت إذاعي قوي', labelEn: 'Fenrir (Bold)', toneAr: 'مناسب للإعلانات والعناوين', toneEn: 'Confident promo voice' },
  { id: 'Zephyr', labelAr: 'حكي قصصي دافئ', labelEn: 'Zephyr (Warm)', toneAr: 'إلقاء هادئ للسرد القصصي', toneEn: 'Warm storytelling tone' },
];

export function generateSynthPeaks(length = 96): number[] {
  const peaks: number[] = [];
  for (let i = 0; i < length; i++) {
    const t = i / length;
    const envelope = Math.sin(t * Math.PI) * 0.72 + 0.28;
    const beat = i % 6 === 0 ? 0.34 : i % 3 === 0 ? 0.16 : 0;
    const wave = Math.abs(Math.sin(i * 0.63) * 0.45 + Math.cos(i * 1.41) * 0.25);
    const val = Math.max(0.08, Math.min(1, (wave + beat) * envelope));
    peaks.push(Number(val.toFixed(3)));
  }
  return peaks;
}

export function createInitialProject(): ProjectState {
  return {
    title: 'مساء في الساحل',
    aspectRatio: '16:9',
    safeZone: 'none',
    fps: 30,
    clips: [
      {
        id: 'clip-1',
        assetId: 'asset-coastal',
        name: 'ساحل الغروب',
        kind: 'image',
        src: SAMPLE_MEDIA_ASSETS[0].src,
        start: 0,
        duration: 4.5,
        sourceIn: 0,
        sourceDuration: 4.5,
        opacity: 1,
        blendMode: 'source-over',
        transitionIn: 'none',
        transitionDuration: 0.7,
        grade: {
          ...DEFAULT_GRADE,
          contrast: 12,
          saturation: 10,
          temperature: 10,
          vignette: 18,
          lutId: 'cinema-amber',
        },
        chromaKey: { ...DEFAULT_CHROMA },
        motion: { ...DEFAULT_MOTION, scaleStart: 1.02, scaleEnd: 1.14, panXEnd: 2 },
        volume: 1,
        muted: false,
      },
      {
        id: 'clip-2',
        assetId: 'asset-espresso',
        name: 'قهوة الصباح',
        kind: 'image',
        src: SAMPLE_MEDIA_ASSETS[1].src,
        start: 4.5,
        duration: 4.0,
        sourceIn: 0,
        sourceDuration: 4.0,
        opacity: 1,
        blendMode: 'source-over',
        transitionIn: 'crossfade',
        transitionDuration: 0.8,
        grade: {
          ...DEFAULT_GRADE,
          contrast: 14,
          shadows: 6,
          temperature: 14,
          vignette: 22,
          grain: 12,
        },
        chromaKey: { ...DEFAULT_CHROMA },
        motion: { ...DEFAULT_MOTION, scaleStart: 1.12, scaleEnd: 1.0, panYEnd: -1.5 },
        volume: 1,
        muted: false,
      },
      {
        id: 'clip-3',
        assetId: 'asset-night',
        name: 'طريق المدينة ليلاً',
        kind: 'image',
        src: SAMPLE_MEDIA_ASSETS[2].src,
        start: 8.5,
        duration: 4.2,
        sourceIn: 0,
        sourceDuration: 4.2,
        opacity: 1,
        blendMode: 'source-over',
        transitionIn: 'wipe-right',
        transitionDuration: 0.7,
        grade: {
          ...DEFAULT_GRADE,
          contrast: 18,
          highlights: -8,
          temperature: -12,
          saturation: 8,
          vignette: 20,
        },
        chromaKey: { ...DEFAULT_CHROMA },
        motion: { ...DEFAULT_MOTION, scaleStart: 1.0, scaleEnd: 1.15, speedRamp: 'hero-slow' },
        volume: 1,
        muted: false,
      },
      {
        id: 'clip-4',
        assetId: 'asset-artisan',
        name: 'حِرفة الفخار',
        kind: 'image',
        src: SAMPLE_MEDIA_ASSETS[3].src,
        start: 12.7,
        duration: 4.3,
        sourceIn: 0,
        sourceDuration: 4.3,
        opacity: 1,
        blendMode: 'source-over',
        transitionIn: 'dip-black',
        transitionDuration: 0.75,
        grade: {
          ...DEFAULT_GRADE,
          contrast: 10,
          fade: 12,
          grain: 18,
          temperature: 8,
          vignette: 16,
          lutId: 'kodak-matte',
        },
        chromaKey: { ...DEFAULT_CHROMA },
        motion: { ...DEFAULT_MOTION, scaleStart: 1.04, scaleEnd: 1.1, panXStart: -2, panXEnd: 2 },
        volume: 1,
        muted: false,
      },
    ],
    captions: [
      {
        id: 'cap-1',
        text: 'كل لحظة تبدأ من زاوية مختلفة',
        start: 0.5,
        end: 3.9,
        style: 'cinema',
        positionY: 84,
        fontScale: 1,
        color: '#FFFFFF',
      },
      {
        id: 'cap-2',
        text: 'هدوء التفاصيل يصنع الحكاية',
        start: 4.9,
        end: 8.1,
        style: 'bold-pop',
        positionY: 82,
        fontScale: 1.05,
        color: '#F5D08A',
      },
      {
        id: 'cap-3',
        text: 'إيقاع المدينة بعد الغروب',
        start: 9.0,
        end: 12.3,
        style: 'lower-third',
        positionY: 84,
        fontScale: 1,
        color: '#FFFFFF',
      },
      {
        id: 'cap-4',
        text: 'صُنعت بعناية عبر Edit.Adel',
        start: 13.2,
        end: 16.6,
        style: 'minimal',
        positionY: 84,
        fontScale: 1,
        color: '#E6EDF3',
      },
    ],
    audio: {
      id: 'audio-main',
      name: 'نبض سينمائي هادئ',
      src: null,
      isAmbientSynth: true,
      start: 0,
      duration: 17.0,
      volume: 0.45,
      fadeIn: 1.0,
      fadeOut: 1.4,
      muted: false,
      peaks: generateSynthPeaks(108),
    },
    markers: [
      { id: 'mk-1', time: 4.5, label: 'قطع 1', kind: 'beat' },
      { id: 'mk-2', time: 8.5, label: 'انتقال', kind: 'beat' },
      { id: 'mk-3', time: 12.7, label: 'خاتمة', kind: 'manual' },
    ],
  };
}

export const UI_COPY: Record<
  Locale,
  {
    brand: string;
    navEditor: string;
    navMedia: string;
    navCaptions: string;
    navAi: string;
    navExport: string;
    exportBtn: string;
    langSwitch: string;
    undo: string;
    redo: string;
    play: string;
    pause: string;
    jumpStart: string;
    jumpEnd: string;
    prevFrame: string;
    nextFrame: string;
    loop: string;
    mute: string;
    unmute: string;
    landscapeLock: string;
    exitFullscreen: string;
    split: string;
    duplicate: string;
    deleteClip: string;
    addMarker: string;
    detectBeats: string;
    detectSilence: string;
    snap: string;
    zoomIn: string;
    zoomOut: string;
    compare: string;
    compareOriginal: string;
    compareGraded: string;
    aspectRatio: string;
    safeZones: string;
    autoColor: string;
    resetGrade: string;
    saveSnapshot: string;
    grabFrameShort: string;
    tabColor: string;
    tabMotion: string;
    tabComposite: string;
    tabAudio: string;
    tabScopes: string;
    videoTrack: string;
    captionTrack: string;
    audioTrack: string;
    uploadMedia: string;
    addToTimeline: string;
    snapshots: string;
    restore: string;
    delete: string;
    importSrt: string;
    exportSrt: string;
    exportVtt: string;
    exportEdl: string;
    exportJson: string;
    exportPng: string;
    exportWebm: string;
    addCaption: string;
    noClipSelected: string;
    noCaptionsYet: string;
    duration: string;
    clipsCount: string;
    captionsCount: string;
    resolution: string;
    projectTitle: string;
    rendering: string;
    downloadReady: string;
  }
> = {
  ar: {
    brand: 'Edit.Adel',
    navEditor: 'المحرّر',
    navMedia: 'الوسائط',
    navCaptions: 'الترجمات',
    navAi: 'استوديو الذكاء',
    navExport: 'التصدير',
    exportBtn: 'تصدير الفيديو',
    langSwitch: 'EN',
    undo: 'تراجع',
    redo: 'إعادة',
    play: 'تشغيل',
    pause: 'إيقاف مؤقت',
    jumpStart: 'البداية',
    jumpEnd: 'النهاية',
    prevFrame: 'الإطار السابق',
    nextFrame: 'الإطار التالي',
    loop: 'تكرار العرض',
    mute: 'كتم الصوت',
    unmute: 'إلغاء الكتم',
    landscapeLock: 'الوضع الأفقي',
    exitFullscreen: 'إنهاء الملء',
    split: 'تقسيم عند المؤشر',
    duplicate: 'تكرار اللقطة',
    deleteClip: 'حذف اللقطة',
    addMarker: 'إضافة علامة',
    detectBeats: 'رصد الإيقاع',
    detectSilence: 'رصد الصمت',
    snap: 'التقاط مغناطيسي',
    zoomIn: 'تكبير المخطط',
    zoomOut: 'تصغير المخطط',
    compare: 'مقارنة قبل / بعد',
    compareOriginal: 'الأصل',
    compareGraded: 'بعد التعديل',
    aspectRatio: 'الأبعاد',
    safeZones: 'مناطق الأمان',
    autoColor: 'موازنة لونية تلقائية',
    resetGrade: 'إعادة ضبط الألوان',
    saveSnapshot: 'حفظ نسخة مشروع',
    grabFrameShort: 'لقطة إطار',
    tabColor: 'الألوان',
    tabMotion: 'الحركة',
    tabComposite: 'المزج والكروما',
    tabAudio: 'الصوت',
    tabScopes: 'القياسات',
    videoTrack: 'الفيديو',
    captionTrack: 'الترجمات',
    audioTrack: 'الصوت',
    uploadMedia: 'استيراد فيديو أو صور أو صوت',
    addToTimeline: 'إضافة للمخطط الزمني',
    snapshots: 'النسخ المحفوظة محلياً',
    restore: 'استعادة',
    delete: 'حذف',
    importSrt: 'استيراد ترجمة',
    exportSrt: 'تحميل ملف ترجمة قياسي',
    exportVtt: 'تحميل ترجمة الويب',
    exportEdl: 'قائمة تقطيع احترافية',
    exportJson: 'ملف أرشيف المشروع',
    exportPng: 'حفظ الإطار الحالي كصورة',
    exportWebm: 'تصدير الفيديو النهائي',
    addCaption: 'إضافة ترجمة عند المؤشر',
    noClipSelected: 'اختر لقطة من المخطط الزمني لتعديل خصائصها.',
    noCaptionsYet: 'لا توجد ترجمات بعد. أضف أول جملة أو استورد ملف ترجمة.',
    duration: 'المدة',
    clipsCount: 'اللقطات',
    captionsCount: 'الترجمات',
    resolution: 'الدقّة',
    projectTitle: 'اسم المشروع',
    rendering: 'جارٍ تصدير الإطارات...',
    downloadReady: 'اكتمل التصدير وتم تحميل الملف.',
  },
  en: {
    brand: 'Edit.Adel',
    navEditor: 'Editor',
    navMedia: 'Media',
    navCaptions: 'Captions',
    navAi: 'AI Studio',
    navExport: 'Export',
    exportBtn: 'Export Video',
    langSwitch: 'عربي',
    undo: 'Undo',
    redo: 'Redo',
    play: 'Play',
    pause: 'Pause',
    jumpStart: 'Start',
    jumpEnd: 'End',
    prevFrame: 'Prev Frame',
    nextFrame: 'Next Frame',
    loop: 'Loop',
    mute: 'Mute',
    unmute: 'Unmute',
    landscapeLock: 'Landscape',
    exitFullscreen: 'Exit Full',
    split: 'Split',
    duplicate: 'Duplicate',
    deleteClip: 'Delete',
    addMarker: 'Marker',
    detectBeats: 'Detect Beats',
    detectSilence: 'Find Silence',
    snap: 'Snap',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    compare: 'Before / After',
    compareOriginal: 'Original',
    compareGraded: 'Graded',
    aspectRatio: 'Aspect',
    safeZones: 'Safe Zones',
    autoColor: 'Auto Color',
    resetGrade: 'Reset',
    saveSnapshot: 'Save Snapshot',
    grabFrameShort: 'Grab Frame',
    tabColor: 'Color',
    tabMotion: 'Motion',
    tabComposite: 'Blend & Key',
    tabAudio: 'Audio',
    tabScopes: 'Scopes',
    videoTrack: 'Video',
    captionTrack: 'Captions',
    audioTrack: 'Audio',
    uploadMedia: 'Import Video, Image, or Audio',
    addToTimeline: 'Add to Timeline',
    snapshots: 'Local Project Snapshots',
    restore: 'Restore',
    delete: 'Delete',
    importSrt: 'Import SRT',
    exportSrt: 'Download SRT',
    exportVtt: 'Download VTT',
    exportEdl: 'Export EDL',
    exportJson: 'Export JSON',
    exportPng: 'Grab Frame PNG',
    exportWebm: 'Export WebM Video',
    addCaption: 'Add Caption at Playhead',
    noClipSelected: 'Select a clip on the timeline to inspect and edit it.',
    noCaptionsYet: 'No captions yet. Add a line at the playhead or import an SRT file.',
    duration: 'Duration',
    clipsCount: 'Clips',
    captionsCount: 'Captions',
    resolution: 'Resolution',
    projectTitle: 'Project Title',
    rendering: 'Rendering frames...',
    downloadReady: 'Export complete and downloaded.',
  },
};

export function formatTimecode(seconds: number, fps = 30): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const frames = Math.floor((safe - Math.floor(safe)) * fps);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}:${String(frames).padStart(2, '0')}`;
}

export function formatShortTime(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = (safe % 60).toFixed(1).padStart(4, '0');
  return `${mins}:${secs}`;
}
