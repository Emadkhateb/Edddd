import { TransitionType } from '../types/editor';

export type TransitionCategoryId = 'all' | 'basic' | 'motion' | 'digital' | 'cinema';

export interface TransitionCategoryOption {
  id: TransitionCategoryId;
  labelAr: string;
  labelEn: string;
}

export const TRANSITION_CATEGORIES: TransitionCategoryOption[] = [
  { id: 'all', labelAr: 'الكل', labelEn: 'All' },
  { id: 'basic', labelAr: 'أساسية وناعمة', labelEn: 'Basic' },
  { id: 'motion', labelAr: 'حركة وتكبير', labelEn: 'Zoom & Slide' },
  { id: 'digital', labelAr: 'تشويش ورقمي', labelEn: 'Glitch & Digital' },
  { id: 'cinema', labelAr: 'ضوء وسينما', labelEn: 'Light & Cinema' },
];

export interface TransitionLibraryItem {
  id: TransitionType;
  category: Exclude<TransitionCategoryId, 'all'>;
  labelAr: string;
  labelEn: string;
  descAr: string;
  defaultDuration: number;
  autoSfxId: string; // ID from src/utils/sfxLibrary.ts
  autoSfxName: string;
  autoSfxDuration: number;
  previewKind:
    | 'none'
    | 'fade'
    | 'dip-black'
    | 'dip-white'
    | 'wipe-right'
    | 'wipe-left'
    | 'wipe-up'
    | 'wipe-down'
    | 'iris'
    | 'zoom-in'
    | 'zoom-out'
    | 'slide-left'
    | 'slide-right'
    | 'whip-right'
    | 'whip-left'
    | 'whip-up'
    | 'whip-down'
    | 'spin'
    | 'glitch'
    | 'rgb'
    | 'split-h'
    | 'split-v'
    | 'ripple'
    | 'pixelate'
    | 'light-leak'
    | 'motion-blur'
    | 'cinema-bars'
    | 'golden-fade'
    | 'flash-burst';
}

export const TRANSITION_LIBRARY: TransitionLibraryItem[] = [
  // ===================== 1. أساسية وناعمة (Basic) =====================
  {
    id: 'none',
    category: 'basic',
    labelAr: 'بدون انتقال',
    labelEn: 'Hard Cut',
    descAr: 'قطع مباشر بين اللقطتين',
    defaultDuration: 0.4,
    autoSfxId: '',
    autoSfxName: '',
    autoSfxDuration: 0,
    previewKind: 'none',
  },
  {
    id: 'crossfade',
    category: 'basic',
    labelAr: 'تلاشي ناعم',
    labelEn: 'Crossfade',
    descAr: 'دمج شفاف وسلس بين المشهدين',
    defaultDuration: 0.6,
    autoSfxId: 'air-soft',
    autoSfxName: 'سحب هواء ناعم',
    autoSfxDuration: 0.5,
    previewKind: 'fade',
  },
  {
    id: 'dip-black',
    category: 'basic',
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
    category: 'basic',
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
    id: 'wipe-right',
    category: 'basic',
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
    category: 'basic',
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
    category: 'basic',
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
    category: 'basic',
    labelAr: 'مسح للأسفل',
    labelEn: 'Wipe Down',
    descAr: 'كشف عمودي هابط من الأعلى',
    defaultDuration: 0.6,
    autoSfxId: 'page-flip',
    autoSfxName: 'قلب صفحة',
    autoSfxDuration: 0.4,
    previewKind: 'wipe-down',
  },
  {
    id: 'iris-circle',
    category: 'basic',
    labelAr: 'فتحة دائرية',
    labelEn: 'Iris Circle',
    descAr: 'ظهور دائري متسع من المركز',
    defaultDuration: 0.7,
    autoSfxId: 'magic-glow',
    autoSfxName: 'سحر متوهج',
    autoSfxDuration: 0.9,
    previewKind: 'iris',
  },

  // ===================== 2. حركة وتكبير (Zoom & Slide) =====================
  {
    id: 'zoom-in',
    category: 'motion',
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
    category: 'motion',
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
    category: 'motion',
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
    category: 'motion',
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
    id: 'whip-right',
    category: 'motion',
    labelAr: 'خطف سريع يمين',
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
    category: 'motion',
    labelAr: 'خطف سريع يسار',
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
    category: 'motion',
    labelAr: 'خطف سريع أعلى',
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
    category: 'motion',
    labelAr: 'خطف سريع أسفل',
    labelEn: 'Whip Pan Down',
    descAr: 'دفع عمودي خاطف للأسفل',
    defaultDuration: 0.35,
    autoSfxId: 'whoosh-fast',
    autoSfxName: 'ووش سريع',
    autoSfxDuration: 0.3,
    previewKind: 'whip-down',
  },
  {
    id: 'spin-cw',
    category: 'motion',
    labelAr: 'دوران سينمائي',
    labelEn: 'Spin',
    descAr: 'تدوير ديناميكي سريع مع تكبير',
    defaultDuration: 0.55,
    autoSfxId: 'whoosh-fast',
    autoSfxName: 'ووش سريع',
    autoSfxDuration: 0.3,
    previewKind: 'spin',
  },

  // ===================== 3. تشويش ومؤثرات رقمية (Glitch & Digital) =====================
  {
    id: 'glitch',
    category: 'digital',
    labelAr: 'تشويش تلفزيوني',
    labelEn: 'Glitch',
    descAr: 'تقطيعات رقمية واهتزاز شاشة سريع',
    defaultDuration: 0.4,
    autoSfxId: 'glitch-static',
    autoSfxName: 'تشويش جليتش',
    autoSfxDuration: 0.5,
    previewKind: 'glitch',
  },
  {
    id: 'rgb-split',
    category: 'digital',
    labelAr: 'انزياح لوني RGB',
    labelEn: 'RGB Split',
    descAr: 'فصل قنوات الأحمر والأزرق لحظياً',
    defaultDuration: 0.4,
    autoSfxId: 'glitch-static',
    autoSfxName: 'تشويش جليتش',
    autoSfxDuration: 0.5,
    previewKind: 'rgb',
  },
  {
    id: 'split-h',
    category: 'digital',
    labelAr: 'انقسام أفقي',
    labelEn: 'Split Horizontal',
    descAr: 'انفتاح الشاشة أفقياً من المنتصف',
    defaultDuration: 0.55,
    autoSfxId: 'air-soft',
    autoSfxName: 'سحب هواء ناعم',
    autoSfxDuration: 0.5,
    previewKind: 'split-h',
  },
  {
    id: 'split-v',
    category: 'digital',
    labelAr: 'انقسام عمودي',
    labelEn: 'Split Vertical',
    descAr: 'انفتاح الستارة عمودياً من المركز',
    defaultDuration: 0.55,
    autoSfxId: 'air-soft',
    autoSfxName: 'سحب هواء ناعم',
    autoSfxDuration: 0.5,
    previewKind: 'split-v',
  },
  {
    id: 'ripple',
    category: 'digital',
    labelAr: 'تموّج عدسة',
    labelEn: 'Ripple Warp',
    descAr: 'انحناء وتموّج بصري يشبه العدسة',
    defaultDuration: 0.6,
    autoSfxId: 'pulse-rise',
    autoSfxName: 'نبضة صاعدة',
    autoSfxDuration: 1.0,
    previewKind: 'ripple',
  },
  {
    id: 'pixelate',
    category: 'digital',
    labelAr: 'بيكسل رقمي',
    labelEn: 'Pixelate',
    descAr: 'تحوّل تدريجي عبر مربعات البيكسل',
    defaultDuration: 0.55,
    autoSfxId: 'digital-click',
    autoSfxName: 'كليك رقمي',
    autoSfxDuration: 0.1,
    previewKind: 'pixelate',
  },

  // ===================== 4. ضوء وسينما (Light & Cinema) =====================
  {
    id: 'light-leak',
    category: 'cinema',
    labelAr: 'وميض ضوئي دافئ',
    labelEn: 'Light Leak',
    descAr: 'تسرّب ضوء ذهبي برتقالي سينمائي',
    defaultDuration: 0.75,
    autoSfxId: 'crystal-shimmer',
    autoSfxName: 'لمعة كريستال',
    autoSfxDuration: 1.2,
    previewKind: 'light-leak',
  },
  {
    id: 'motion-blur',
    category: 'cinema',
    labelAr: 'ضبابية حركة',
    labelEn: 'Motion Blur',
    descAr: 'اندفاع أطياف ضبابية سريعة بين اللقطتين',
    defaultDuration: 0.45,
    autoSfxId: 'whoosh-fast',
    autoSfxName: 'ووش سريع',
    autoSfxDuration: 0.3,
    previewKind: 'motion-blur',
  },
  {
    id: 'cinema-bars',
    category: 'cinema',
    labelAr: 'ستارة سينمائية',
    labelEn: 'Cinema Bars',
    descAr: 'إغلاق وفتح شريطين أسودين سينمائيين',
    defaultDuration: 0.75,
    autoSfxId: 'cine-transition',
    autoSfxName: 'انتقال سينمائي',
    autoSfxDuration: 0.8,
    previewKind: 'cinema-bars',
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
];

export function getTransitionMeta(id: TransitionType): TransitionLibraryItem {
  return TRANSITION_LIBRARY.find((t) => t.id === id) || TRANSITION_LIBRARY[0];
}
