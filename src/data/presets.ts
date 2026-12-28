import {
  AspectRatio,
  BlendMode,
  CaptionSfxSettings,
  CaptionSfxType,
  CaptionStyleId,
  ChromaKeySettings,
  ColorGrade,
  Locale,
  MediaAsset,
  MotionSettings,
  ProjectState,
  SafeZoneMode,
  SpeedRampId,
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
  { id: 'crossfade', labelAr: 'تلاشي متداخل', labelEn: 'Crossfade' },
  { id: 'dip-black', labelAr: 'خفوت إلى الأسود', labelEn: 'Dip to Black' },
  { id: 'dip-white', labelAr: 'وميض إلى الأبيض', labelEn: 'Dip to White' },
  { id: 'wipe-right', labelAr: 'مسح جانبي', labelEn: 'Side Wipe' },
  { id: 'wipe-up', labelAr: 'مسح عمودي', labelEn: 'Vertical Wipe' },
  { id: 'zoom-in', labelAr: 'تقريب سينمائي', labelEn: 'Zoom In' },
  { id: 'slide-left', labelAr: 'انزلاق جانبي', labelEn: 'Slide' },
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
  volume: 0.45,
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
}[] = [
  {
    id: 'bold-pop',
    labelAr: 'كلمة بكلمة (ريلز)',
    labelEn: 'Bold Pop (Reels)',
    descAr: 'خط عريض مع تظليل متوهج يقفز فوق الكلمة المنطوقة',
    descEn: 'Bold text with glowing bouncing pill on the active word',
    defaultHighlight: '#FFE500',
    defaultColor: '#FFFFFF',
  },
  {
    id: 'cinema',
    labelAr: 'سينمائي فاخر',
    labelEn: 'Cinematic Glow',
    descAr: 'خط Cairo Bold أنيق بظل ناعم وحركة ظهور انسيابية',
    descEn: 'Elegant Cairo Bold with soft shadow and slide-up fade',
    defaultHighlight: '#E2C275',
    defaultColor: '#FFFFFF',
  },
  {
    id: 'neon-glow',
    labelAr: 'نيون متوهج',
    labelEn: 'Neon Highlight',
    descAr: 'حواف مضيئة متوهجة بألوان عصرية جذابة',
    descEn: 'Luminous stroke and vivid outer glow',
    defaultHighlight: '#C084FC',
    defaultColor: '#FFFFFF',
  },
  {
    id: 'modern-pill',
    labelAr: 'البطاقة العصرية',
    labelEn: 'Modern Pill',
    descAr: 'خلفية شبه شفافة بحواف دائرية مع حركة نبض خفيفة',
    descEn: 'Frosted rounded pill backdrop with gentle pulse',
    defaultHighlight: '#E2C275',
    defaultColor: '#FFFFFF',
  },
  {
    id: 'lower-third',
    labelAr: 'شريط تعريفي',
    labelEn: 'Lower Third',
    descAr: 'شريط إخباري أنيق بحد جانبي ذهبي',
    descEn: 'Editorial broadcast bar with gold accent edge',
    defaultHighlight: '#E2C275',
    defaultColor: '#FFFFFF',
  },
  {
    id: 'minimal',
    labelAr: 'نص شفاف بسيط',
    labelEn: 'Minimal',
    descAr: 'نص نقي خفيف الظل بدون خلفية',
    descEn: 'Clean shadowed text with no box',
    defaultHighlight: '#FFFFFF',
    defaultColor: '#F1F5F9',
  },
];

export const CAPTION_ACCENT_SWATCHES: Record<'bold-pop' | 'neon-glow' | 'modern-pill', { color: string; labelAr: string }[]> = {
  'bold-pop': [
    { color: '#FFE500', labelAr: 'أصفر' },
    { color: '#39FF14', labelAr: 'أخضر نيون' },
    { color: '#FFFFFF', labelAr: 'أبيض' },
    { color: '#E2C275', labelAr: 'ذهبي' },
  ],
  'neon-glow': [
    { color: '#C084FC', labelAr: 'بنفسجي' },
    { color: '#22D3EE', labelAr: 'سماوي' },
    { color: '#E2C275', labelAr: 'ذهبي' },
    { color: '#F472B6', labelAr: 'وردي' },
  ],
  'modern-pill': [
    { color: '#E2C275', labelAr: 'ذهبي' },
    { color: '#22D3EE', labelAr: 'سماوي' },
    { color: '#C084FC', labelAr: 'بنفسجي' },
    { color: '#FFFFFF', labelAr: 'أبيض' },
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
    labelAr: 'صوت «تش» خفيف',
    labelEn: 'Soft Pop',
    descAr: 'نقرة ناعمة مثالية للريلز والكلمات',
  },
  {
    id: 'whoosh',
    labelAr: 'هواء سريع',
    labelEn: 'Subtle Whoosh',
    descAr: 'انسياب هوائي أنيق عند انتقال الجمل',
  },
  {
    id: 'click',
    labelAr: 'نقرة آلة كاتبة',
    labelEn: 'Digital Click',
    descAr: 'نقرة رقمية واضحة وخاطفة',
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
        text: 'صُنعت بعناية عبر كلير كات',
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
    brand: 'كلير كات',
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
    brand: 'ClearCut',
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
