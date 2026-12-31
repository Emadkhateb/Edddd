import { TransitionType } from '../types/editor';

export type TransitionCategoryId =
  | 'all'
  | 'cinema'
  | 'camera'
  | 'digital'
  | 'shapes'
  | 'warp';

export interface TransitionCategoryOption {
  id: TransitionCategoryId;
  labelAr: string;
  labelEn: string;
}

export const TRANSITION_CATEGORIES: TransitionCategoryOption[] = [
  { id: 'all', labelAr: 'الكل', labelEn: 'All' },
  { id: 'cinema', labelAr: 'سينمائي وإضاءة', labelEn: 'Cinema & Light' },
  { id: 'camera', labelAr: 'كاميرا وحركة', labelEn: 'Dynamic Camera' },
  { id: 'digital', labelAr: 'تشويش ورقمي', labelEn: 'Glitch & Digital' },
  { id: 'shapes', labelAr: 'أشكال وانقسامات', labelEn: 'Shapes & Splits' },
  { id: 'warp', labelAr: 'تشويه وعدسات', labelEn: 'Warp & Optics' },
];

export type TransitionPreviewKind =
  | 'none'
  | 'fade'
  | 'dip-black'
  | 'dip-white'
  | 'light-leak'
  | 'film-burn'
  | 'cinema-bars'
  | 'cinema-bars-v'
  | 'lens-blur'
  | 'camera-flash'
  | 'golden-fade'
  | 'flash-burst'
  | 'zoom-in'
  | 'zoom-out'
  | 'whip-zoom-in'
  | 'whip-zoom-out'
  | 'slide-left'
  | 'slide-right'
  | 'whip-right'
  | 'whip-left'
  | 'whip-up'
  | 'whip-down'
  | 'spin'
  | 'spin-3d'
  | 'impact-shake'
  | 'motion-blur'
  | 'glitch'
  | 'rgb'
  | 'cyber-slice'
  | 'pixelate'
  | 'vhs-scanline'
  | 'mirror-kaleido'
  | 'wipe-right'
  | 'wipe-left'
  | 'wipe-up'
  | 'wipe-down'
  | 'split-h'
  | 'split-v'
  | 'iris'
  | 'diamond-wipe'
  | 'venetian-blinds'
  | 'page-flip-3d'
  | 'ripple'
  | 'fisheye-warp'
  | 'swirl-vortex'
  | 'elastic-stretch';

export interface TransitionLibraryItem {
  id: TransitionType;
  category: Exclude<TransitionCategoryId, 'all'>;
  labelAr: string;
  labelEn: string;
  descAr: string;
  defaultDuration: number;
  autoSfxId: string;
  autoSfxName: string;
  autoSfxDuration: number;
  previewKind: TransitionPreviewKind;
}

export const TRANSITION_LIBRARY: TransitionLibraryItem[] = [
  // ===================== قطع مباشر =====================
  {
    id: 'none',
    category: 'cinema',
    labelAr: 'بدون انتقال',
    labelEn: 'Hard Cut',
    descAr: 'قطع مباشر بين اللقطتين',
    defaultDuration: 0.4,
    autoSfxId: '',
    autoSfxName: '',
    autoSfxDuration: 0,
    previewKind: 'none',
  },

  // ===================== 1. سينمائي وإضاءة (Cinema & Light) =====================
  {
    id: 'light-leak',
    category: 'cinema',
    labelAr: 'وميض ضوئي دافئ',
    labelEn: 'Warm Light Leak',
    descAr: 'تسرّب ضوء ذهبي برتقالي سينمائي',
    defaultDuration: 0.75,
    autoSfxId: 'crystal-shimmer',
    autoSfxName: 'لمعة كريستال',
    autoSfxDuration: 1.0,
    previewKind: 'light-leak',
  },
  {
    id: 'film-burn',
    category: 'cinema',
    labelAr: 'حرق فيلم كلاسيكي',
    labelEn: 'Film Burn',
    descAr: 'احتراق ضوئي كهرماني يحاكي شريط 35mm',
    defaultDuration: 0.7,
    autoSfxId: 'cine-transition',
    autoSfxName: 'انتقال سينمائي',
    autoSfxDuration: 0.8,
    previewKind: 'film-burn',
  },
  {
    id: 'crossfade',
    category: 'cinema',
    labelAr: 'تلاشي سينمائي ناعم',
    labelEn: 'Cinema Crossfade',
    descAr: 'دمج شفاف وسلس بين المشهدين',
    defaultDuration: 0.6,
    autoSfxId: 'air-soft',
    autoSfxName: 'سحب هواء ناعم',
    autoSfxDuration: 0.5,
    previewKind: 'fade',
  },
  {
    id: 'cinema-bars',
    category: 'cinema',
    labelAr: 'ستارة سينمائية أفقية',
    labelEn: 'Cinema Letterbox Wipe',
    descAr: 'إغلاق وفتح شريطين أسودين سينمائيين',
    defaultDuration: 0.75,
    autoSfxId: 'cine-transition',
    autoSfxName: 'انتقال سينمائي',
    autoSfxDuration: 0.8,
    previewKind: 'cinema-bars',
  },
  {
    id: 'cinema-bars-v',
    category: 'cinema',
    labelAr: 'ستارة سينمائية عمودية',
    labelEn: 'Vertical Cinema Curtain',
    descAr: 'ستارتان جانبيتان تنغلقان ثم تكشفان المشهد',
    defaultDuration: 0.75,
    autoSfxId: 'cine-transition',
    autoSfxName: 'انتقال سينمائي',
    autoSfxDuration: 0.8,
    previewKind: 'cinema-bars-v',
  },
  {
    id: 'lens-blur',
    category: 'cinema',
    labelAr: 'ضبابية عدسة ناعمة',
    labelEn: 'Lens Defocus Blur',
    descAr: 'فقدان تركيز بصري ناعم ثم صفاء المشهد التالي',
    defaultDuration: 0.65,
    autoSfxId: 'air-soft',
    autoSfxName: 'سحب هواء ناعم',
    autoSfxDuration: 0.5,
    previewKind: 'lens-blur',
  },
  {
    id: 'camera-flash',
    category: 'cinema',
    labelAr: 'وميض كاميرا خاطف',
    labelEn: 'Camera Flash',
    descAr: 'لقطة فلاش خاطفة بأسلوب المصوّرين المحترفين',
    defaultDuration: 0.35,
    autoSfxId: 'camera-flash',
    autoSfxName: 'وميض فلاش',
    autoSfxDuration: 0.5,
    previewKind: 'camera-flash',
  },
  {
    id: 'golden-fade',
    category: 'cinema',
    labelAr: 'تلاشي ذهبي دافئ',
    labelEn: 'Golden Fade',
    descAr: 'عبور مضيء بدرجة ذهبية فاخرة',
    defaultDuration: 0.7,
    autoSfxId: 'magic-glow',
    autoSfxName: 'سحر متوهج',
    autoSfxDuration: 0.9,
    previewKind: 'golden-fade',
  },
  {
    id: 'dip-black',
    category: 'cinema',
    labelAr: 'تلاشي إلى الأسود',
    labelEn: 'Dip to Black',
    descAr: 'خفوت سينمائي إلى اللون الأسود',
    defaultDuration: 0.7,
    autoSfxId: 'cine-transition',
    autoSfxName: 'انتقال سينمائي',
    autoSfxDuration: 0.8,
    previewKind: 'dip-black',
  },
  {
    id: 'dip-white',
    category: 'cinema',
    labelAr: 'تلاشي إلى الأبيض',
    labelEn: 'Flash White',
    descAr: 'وميض أبيض نقي وسريع',
    defaultDuration: 0.5,
    autoSfxId: 'camera-flash',
    autoSfxName: 'وميض فلاش',
    autoSfxDuration: 0.6,
    previewKind: 'dip-white',
  },
  {
    id: 'flash-burst',
    category: 'cinema',
    labelAr: 'انفجار ضوئي',
    labelEn: 'Flash Burst',
    descAr: 'نبضة إضاءة ساطعة مع ارتداد خفيف',
    defaultDuration: 0.45,
    autoSfxId: 'hit-deep',
    autoSfxName: 'ضربة عميقة',
    autoSfxDuration: 0.6,
    previewKind: 'flash-burst',
  },

  // ===================== 2. كاميرا وحركة ديناميكية (Dynamic Camera) =====================
  {
    id: 'whip-zoom-in',
    category: 'camera',
    labelAr: 'تكبير خاطف مع ضبابية',
    labelEn: 'Whip Zoom In',
    descAr: 'دخول خاطف بالتقريب مع ضبابية حركة سريعة',
    defaultDuration: 0.4,
    autoSfxId: 'whoosh-fast',
    autoSfxName: 'ووش سريع',
    autoSfxDuration: 0.35,
    previewKind: 'whip-zoom-in',
  },
  {
    id: 'whip-zoom-out',
    category: 'camera',
    labelAr: 'تصغير خاطف مع ضبابية',
    labelEn: 'Whip Zoom Out',
    descAr: 'انسحاب خاطف بالعدسة مع ضبابية حركة',
    defaultDuration: 0.4,
    autoSfxId: 'whoosh-fast',
    autoSfxName: 'ووش سريع',
    autoSfxDuration: 0.35,
    previewKind: 'whip-zoom-out',
  },
  {
    id: 'whip-right',
    category: 'camera',
    labelAr: 'سحب سريع لليمين',
    labelEn: 'Whip Pan Right',
    descAr: 'حركة كاميرا خاطفة نحو اليمين',
    defaultDuration: 0.35,
    autoSfxId: 'whoosh-fast',
    autoSfxName: 'ووش سريع',
    autoSfxDuration: 0.3,
    previewKind: 'whip-right',
  },
  {
    id: 'whip-left',
    category: 'camera',
    labelAr: 'سحب سريع لليسار',
    labelEn: 'Whip Pan Left',
    descAr: 'حركة كاميرا خاطفة نحو اليسار',
    defaultDuration: 0.35,
    autoSfxId: 'whoosh-fast',
    autoSfxName: 'ووش سريع',
    autoSfxDuration: 0.3,
    previewKind: 'whip-left',
  },
  {
    id: 'whip-up',
    category: 'camera',
    labelAr: 'سحب سريع للأعلى',
    labelEn: 'Whip Pan Up',
    descAr: 'دفع عمودي خاطف للأعلى',
    defaultDuration: 0.35,
    autoSfxId: 'whoosh-fast',
    autoSfxName: 'ووش سريع',
    autoSfxDuration: 0.3,
    previewKind: 'whip-up',
  },
  {
    id: 'whip-down',
    category: 'camera',
    labelAr: 'سحب سريع للأسفل',
    labelEn: 'Whip Pan Down',
    descAr: 'دفع عمودي خاطف للأسفل',
    defaultDuration: 0.35,
    autoSfxId: 'whoosh-fast',
    autoSfxName: 'ووش سريع',
    autoSfxDuration: 0.3,
    previewKind: 'whip-down',
  },
  {
    id: 'spin-3d',
    category: 'camera',
    labelAr: 'دوران 3D ديناميكي',
    labelEn: '3D Spin & Twist',
    descAr: 'التفاف ثلاثي الأبعاد سريع مع عمق وتكبير',
    defaultDuration: 0.55,
    autoSfxId: 'whoosh-fast',
    autoSfxName: 'ووش سريع',
    autoSfxDuration: 0.4,
    previewKind: 'spin-3d',
  },
  {
    id: 'impact-shake',
    category: 'camera',
    labelAr: 'اهتزاز انتقال قوي',
    labelEn: 'Impact Shake Cut',
    descAr: 'صدمة كاميرا خاطفة عند لحظة القطع',
    defaultDuration: 0.4,
    autoSfxId: 'hit-deep',
    autoSfxName: 'ضربة عميقة',
    autoSfxDuration: 0.5,
    previewKind: 'impact-shake',
  },
  {
    id: 'zoom-in',
    category: 'camera',
    labelAr: 'تكبير سريع',
    labelEn: 'Zoom In',
    descAr: 'دخول خاطف مع تقريب بصري',
    defaultDuration: 0.45,
    autoSfxId: 'whoosh-fast',
    autoSfxName: 'ووش سريع',
    autoSfxDuration: 0.3,
    previewKind: 'zoom-in',
  },
  {
    id: 'zoom-out',
    category: 'camera',
    labelAr: 'تصغير سريع',
    labelEn: 'Zoom Out',
    descAr: 'تراجع سريع يكشف المشهد الجديد',
    defaultDuration: 0.45,
    autoSfxId: 'whoosh-fast',
    autoSfxName: 'ووش سريع',
    autoSfxDuration: 0.3,
    previewKind: 'zoom-out',
  },
  {
    id: 'slide-left',
    category: 'camera',
    labelAr: 'انزلاق لليسار',
    labelEn: 'Slide Left',
    descAr: 'دفع سلس نحو اليسار',
    defaultDuration: 0.5,
    autoSfxId: 'slide-smooth',
    autoSfxName: 'انزلاق',
    autoSfxDuration: 0.4,
    previewKind: 'slide-left',
  },
  {
    id: 'slide-right',
    category: 'camera',
    labelAr: 'انزلاق لليمين',
    labelEn: 'Slide Right',
    descAr: 'دفع سلس نحو اليمين',
    defaultDuration: 0.5,
    autoSfxId: 'slide-smooth',
    autoSfxName: 'انزلاق',
    autoSfxDuration: 0.4,
    previewKind: 'slide-right',
  },
  {
    id: 'spin-cw',
    category: 'camera',
    labelAr: 'دوران سينمائي',
    labelEn: 'Spin',
    descAr: 'تدوير ديناميكي سريع مع تكبير',
    defaultDuration: 0.55,
    autoSfxId: 'whoosh-fast',
    autoSfxName: 'ووش سريع',
    autoSfxDuration: 0.3,
    previewKind: 'spin',
  },
  {
    id: 'motion-blur',
    category: 'camera',
    labelAr: 'ضبابية حركة',
    labelEn: 'Motion Blur',
    descAr: 'اندفاع أطياف ضبابية سريعة بين اللقطتين',
    defaultDuration: 0.45,
    autoSfxId: 'whoosh-fast',
    autoSfxName: 'ووش سريع',
    autoSfxDuration: 0.3,
    previewKind: 'motion-blur',
  },

  // ===================== 3. تشويش ورقمي (Glitch & Digital) =====================
  {
    id: 'rgb-split',
    category: 'digital',
    labelAr: 'تشويش تلفزيوني RGB',
    labelEn: 'RGB Split Glitch',
    descAr: 'فصل قنوات الأحمر والأزرق لحظياً',
    defaultDuration: 0.4,
    autoSfxId: 'glitch-static',
    autoSfxName: 'تشويش جليتش',
    autoSfxDuration: 0.5,
    previewKind: 'rgb',
  },
  {
    id: 'cyber-slice',
    category: 'digital',
    labelAr: 'تقطيع رقمي سريع',
    labelEn: 'Cyber Slice',
    descAr: 'شرائح سايبر تنزلق وتعيد تشكيل الصورة',
    defaultDuration: 0.45,
    autoSfxId: 'glitch-static',
    autoSfxName: 'تشويش جليتش',
    autoSfxDuration: 0.45,
    previewKind: 'cyber-slice',
  },
  {
    id: 'pixelate',
    category: 'digital',
    labelAr: 'تحوّل بيكسل',
    labelEn: 'Pixelate Morph',
    descAr: 'تحوّل تدريجي عبر مربعات البيكسل',
    defaultDuration: 0.55,
    autoSfxId: 'digital-click',
    autoSfxName: 'كليك رقمي',
    autoSfxDuration: 0.2,
    previewKind: 'pixelate',
  },
  {
    id: 'vhs-scanline',
    category: 'digital',
    labelAr: 'موجة تشويش أفقية',
    labelEn: 'VHS Scanline',
    descAr: 'خطوط مسح وتذبذب شريط فيديو قديم',
    defaultDuration: 0.55,
    autoSfxId: 'glitch-static',
    autoSfxName: 'تشويش جليتش',
    autoSfxDuration: 0.5,
    previewKind: 'vhs-scanline',
  },
  {
    id: 'mirror-kaleido',
    category: 'digital',
    labelAr: 'انعكاس مرآة مكسورة',
    labelEn: 'Kaleidoscope Mirror',
    descAr: 'انقسام وانعكاس بصري متماثل كالمرآة',
    defaultDuration: 0.65,
    autoSfxId: 'crystal-shimmer',
    autoSfxName: 'لمعة كريستال',
    autoSfxDuration: 0.7,
    previewKind: 'mirror-kaleido',
  },
  {
    id: 'glitch',
    category: 'digital',
    labelAr: 'تشويش تلفزيوني كلاسيكي',
    labelEn: 'Classic Glitch',
    descAr: 'تقطيعات رقمية واهتزاز شاشة سريع',
    defaultDuration: 0.4,
    autoSfxId: 'glitch-static',
    autoSfxName: 'تشويش جليتش',
    autoSfxDuration: 0.5,
    previewKind: 'glitch',
  },

  // ===================== 4. أشكال وانقسامات (Shapes & Splits) =====================
  {
    id: 'split-v',
    category: 'shapes',
    labelAr: 'انقسام الشاشة عمودياً',
    labelEn: 'Center Split Vertical',
    descAr: 'انفتاح الستارة عمودياً من المركز',
    defaultDuration: 0.55,
    autoSfxId: 'air-soft',
    autoSfxName: 'سحب هواء ناعم',
    autoSfxDuration: 0.5,
    previewKind: 'split-v',
  },
  {
    id: 'split-h',
    category: 'shapes',
    labelAr: 'انقسام الشاشة أفقياً',
    labelEn: 'Center Split Horizontal',
    descAr: 'انفتاح الشاشة أفقياً من المنتصف',
    defaultDuration: 0.55,
    autoSfxId: 'air-soft',
    autoSfxName: 'سحب هواء ناعم',
    autoSfxDuration: 0.5,
    previewKind: 'split-h',
  },
  {
    id: 'iris-circle',
    category: 'shapes',
    labelAr: 'فتح دائري',
    labelEn: 'Circle Iris Open',
    descAr: 'ظهور دائري متسع من المركز',
    defaultDuration: 0.7,
    autoSfxId: 'magic-glow',
    autoSfxName: 'سحر متوهج',
    autoSfxDuration: 0.8,
    previewKind: 'iris',
  },
  {
    id: 'diamond-wipe',
    category: 'shapes',
    labelAr: 'فتح معيّن هندسي',
    labelEn: 'Diamond Wipe',
    descAr: 'كشف هندسي بشكل معيّن متسع من المنتصف',
    defaultDuration: 0.65,
    autoSfxId: 'slide-smooth',
    autoSfxName: 'انزلاق',
    autoSfxDuration: 0.5,
    previewKind: 'diamond-wipe',
  },
  {
    id: 'venetian-blinds',
    category: 'shapes',
    labelAr: 'شرائح متداخلة',
    labelEn: 'Venetian Blinds',
    descAr: 'كشف اللقطة الجديدة عبر شرائح أفقية متتالية',
    defaultDuration: 0.65,
    autoSfxId: 'page-flip',
    autoSfxName: 'قلب صفحة',
    autoSfxDuration: 0.45,
    previewKind: 'venetian-blinds',
  },
  {
    id: 'page-flip-3d',
    category: 'shapes',
    labelAr: 'قلب صفحة ثلاثي الأبعاد',
    labelEn: '3D Page Flip',
    descAr: 'انطواء المشهد كصفحة كتاب ثلاثية الأبعاد',
    defaultDuration: 0.65,
    autoSfxId: 'page-flip',
    autoSfxName: 'قلب صفحة',
    autoSfxDuration: 0.5,
    previewKind: 'page-flip-3d',
  },
  {
    id: 'wipe-right',
    category: 'shapes',
    labelAr: 'مسح إلى اليمين',
    labelEn: 'Wipe Right',
    descAr: 'كشف اللقطة الجديدة من اليسار لليمين',
    defaultDuration: 0.6,
    autoSfxId: 'slide-smooth',
    autoSfxName: 'انزلاق',
    autoSfxDuration: 0.4,
    previewKind: 'wipe-right',
  },
  {
    id: 'wipe-left',
    category: 'shapes',
    labelAr: 'مسح إلى اليسار',
    labelEn: 'Wipe Left',
    descAr: 'كشف اللقطة الجديدة من اليمين لليسار',
    defaultDuration: 0.6,
    autoSfxId: 'slide-smooth',
    autoSfxName: 'انزلاق',
    autoSfxDuration: 0.4,
    previewKind: 'wipe-left',
  },
  {
    id: 'wipe-up',
    category: 'shapes',
    labelAr: 'مسح للأعلى',
    labelEn: 'Wipe Up',
    descAr: 'كشف عمودي صاعد من الأسفل',
    defaultDuration: 0.6,
    autoSfxId: 'page-flip',
    autoSfxName: 'قلب صفحة',
    autoSfxDuration: 0.4,
    previewKind: 'wipe-up',
  },
  {
    id: 'wipe-down',
    category: 'shapes',
    labelAr: 'مسح للأسفل',
    labelEn: 'Wipe Down',
    descAr: 'كشف عمودي هابط من الأعلى',
    defaultDuration: 0.6,
    autoSfxId: 'page-flip',
    autoSfxName: 'قلب صفحة',
    autoSfxDuration: 0.4,
    previewKind: 'wipe-down',
  },

  // ===================== 5. تشويه وعدسات (Warp & Optics) =====================
  {
    id: 'ripple',
    category: 'warp',
    labelAr: 'تموّج مائي',
    labelEn: 'Liquid Ripple',
    descAr: 'انحناء وتموّج بصري يشبه سطح الماء',
    defaultDuration: 0.6,
    autoSfxId: 'pulse-rise',
    autoSfxName: 'نبضة صاعدة',
    autoSfxDuration: 0.8,
    previewKind: 'ripple',
  },
  {
    id: 'fisheye-warp',
    category: 'warp',
    labelAr: 'عين السمكة',
    labelEn: 'Fisheye Warp',
    descAr: 'تقعّر وانبعاج عدسة واسعة عند العبور',
    defaultDuration: 0.55,
    autoSfxId: 'pulse-rise',
    autoSfxName: 'نبضة صاعدة',
    autoSfxDuration: 0.6,
    previewKind: 'fisheye-warp',
  },
  {
    id: 'swirl-vortex',
    category: 'warp',
    labelAr: 'دوامة سريعة',
    labelEn: 'Swirl Vortex',
    descAr: 'التفاف دوامي مركزه منتصف الشاشة',
    defaultDuration: 0.6,
    autoSfxId: 'whoosh-fast',
    autoSfxName: 'ووش سريع',
    autoSfxDuration: 0.5,
    previewKind: 'swirl-vortex',
  },
  {
    id: 'elastic-stretch',
    category: 'warp',
    labelAr: 'تمدد مطاطي',
    labelEn: 'Elastic Stretch',
    descAr: 'مطّ مرن سريع للّقطة قبل استقرارها',
    defaultDuration: 0.5,
    autoSfxId: 'slide-smooth',
    autoSfxName: 'انزلاق',
    autoSfxDuration: 0.4,
    previewKind: 'elastic-stretch',
  },
];

export function getTransitionMeta(id: TransitionType): TransitionLibraryItem {
  return TRANSITION_LIBRARY.find((t) => t.id === id) || TRANSITION_LIBRARY[0];
}
