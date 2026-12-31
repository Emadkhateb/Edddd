import { AspectRatio, CaptionStyleId } from '../types/editor';

export type AiPresetCategoryId =
  | 'all'
  | 'youtube'
  | 'reels'
  | 'square'
  | 'podcast'
  | 'vlog'
  | 'ads'
  | 'edu';

export interface AiPresetCategory {
  id: AiPresetCategoryId;
  labelAr: string;
  labelEn: string;
}

export const AI_PRESET_CATEGORIES: AiPresetCategory[] = [
  { id: 'all', labelAr: 'الكل', labelEn: 'All' },
  { id: 'youtube', labelAr: 'يوتيوب 16:9', labelEn: 'YouTube 16:9' },
  { id: 'reels', labelAr: 'ريلز وتيك توك 9:16', labelEn: 'Reels & TikTok' },
  { id: 'square', labelAr: 'منشورات 1:1', labelEn: 'Square 1:1' },
  { id: 'podcast', labelAr: 'بودكاست ومقابلات', labelEn: 'Podcast & Interviews' },
  { id: 'vlog', labelAr: 'فلوق وسفر', labelEn: 'Vlog & Travel' },
  { id: 'ads', labelAr: 'إعلانات ومنتجات', labelEn: 'Ads & Promo' },
  { id: 'edu', labelAr: 'تعليمي وشروحات', labelEn: 'Educational' },
];

export type AiPresetIconKey =
  | 'flame'
  | 'mic'
  | 'plane'
  | 'bag'
  | 'book'
  | 'clapper'
  | 'zap'
  | 'lightbulb'
  | 'quote'
  | 'crown'
  | 'sparkles'
  | 'compass'
  | 'gamepad'
  | 'laptop'
  | 'newspaper'
  | 'utensils'
  | 'film'
  | 'square'
  | 'music';

export interface AiPresetConfig {
  moodAr: string;
  moodEn: string;
  pacing: 'fast' | 'medium' | 'cinematic';
  autoCutSilence: boolean;
  wordByWord: boolean;
  autoPacing: boolean;
  autoTransitions: boolean;
  autoTransitionSfx: boolean;
  autoMotion: boolean;
  autoColor: boolean;
  autoCaptions: boolean;
  autoMusic: boolean;
  autoVoiceover: boolean;
  addCtaCard: boolean;
  captionStyle: CaptionStyleId | 'auto';
  captionHighlight: string;
}

export interface AiEditPreset {
  id: string;
  category: Exclude<AiPresetCategoryId, 'all'>;
  aspectRatio: AspectRatio;
  suggestedDurationAr: string;
  suggestedDurationEn: string;
  icon: AiPresetIconKey;
  accent: string;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  promptAr: string;
  promptEn: string;
  config: AiPresetConfig;
}

export const AI_EDIT_PRESETS: AiEditPreset[] = [
  // ============ 1. YOUTUBE 16:9 WIDE TEMPLATES ============
  {
    id: 'yt-intro-hook',
    category: 'youtube',
    aspectRatio: '16:9',
    suggestedDurationAr: '10 - 20 ث',
    suggestedDurationEn: '10 - 20s',
    icon: 'film',
    accent: '#E2C275',
    nameAr: 'مقدمة يوتيوب احترافية',
    nameEn: 'YouTube Intro & Hook',
    descAr: 'حركة دخول سينمائية، عنوان عريض بالمنتصف، شريط اشتراك، وموسيقى حماسية.',
    descEn: 'Cinematic entry, bold centered title, subscribe bar, and energetic music.',
    promptAr:
      'اصنع مقدمة يوتيوب احترافية بمقاس 16:9: حركة دخول سينمائية خاطفة، عنوان عريض في منتصف الشاشة، شريط دعوة للاشتراك وتفعيل الجرس، وموسيقى خلفية حماسية متوازنة.',
    promptEn:
      'Create a professional 16:9 YouTube intro: cinematic entry motion, bold centered hook title, subscribe & bell reminder bar, and upbeat energetic music bed.',
    config: {
      moodAr: 'سينمائي فخم',
      moodEn: 'Cinematic Luxury',
      pacing: 'fast',
      autoCutSilence: true,
      wordByWord: true,
      autoPacing: true,
      autoTransitions: true,
      autoTransitionSfx: false,
      autoMotion: true,
      autoColor: true,
      autoCaptions: true,
      autoMusic: true,
      autoVoiceover: true,
      addCtaCard: true,
      captionStyle: 'luxury-gold',
      captionHighlight: '#E2C275',
    },
  },
  {
    id: 'yt-podcast-interview',
    category: 'youtube',
    aspectRatio: '16:9',
    suggestedDurationAr: '5 - 15 د',
    suggestedDurationEn: '5 - 15m',
    icon: 'mic',
    accent: '#4FD1C5',
    nameAr: 'بودكاست وحوار يوتيوب',
    nameEn: 'YouTube Podcast',
    descAr: 'تحسين الصوت، حذف الصمت، شريط اسم المتحدث بالذهبي، وترجمة سفلية واضحة.',
    descEn: 'Clean voice, silence removal, golden lower third, and crisp lower captions.',
    promptAr:
      'مونتاج بودكاست وحوار يوتيوب بمقاس 16:9: حسّن وضوح الصوت، احذف فترات الصمت والتكرار تلقائياً، أضف شريط اسم المتحدث (Lower Third) باللون الذهبي، وترجمة سفلية واضحة ومريحة للقراءة.',
    promptEn:
      '16:9 YouTube podcast edit: optimize voice clarity, remove silences and retakes, golden lower-third speaker bar, subtle zoom cuts, and crisp readable lower captions.',
    config: {
      moodAr: 'دافئ وجذاب',
      moodEn: 'Warm & Inviting',
      pacing: 'medium',
      autoCutSilence: true,
      wordByWord: true,
      autoPacing: true,
      autoTransitions: true,
      autoTransitionSfx: false,
      autoMotion: true,
      autoColor: true,
      autoCaptions: true,
      autoMusic: true,
      autoVoiceover: false,
      addCtaCard: true,
      captionStyle: 'lower-third',
      captionHighlight: '#E2C275',
    },
  },
  {
    id: 'yt-gaming-montage',
    category: 'youtube',
    aspectRatio: '16:9',
    suggestedDurationAr: '1 - 3 د',
    suggestedDurationEn: '1 - 3m',
    icon: 'gamepad',
    accent: '#A855F7',
    nameAr: 'مونتاج ألعاب ولقطات حماسية',
    nameEn: 'Gaming Montage',
    descAr: 'تقطيع سريع على الإيقاع، انتقالات تشويش ووميض، وألوان مشبعة وحيوية.',
    descEn: 'Beat-synced rapid cuts, glitch & flash transitions, and vibrant punchy color.',
    promptAr:
      'اصنع مونتاج ألعاب ولقطات حماسية بمقاس 16:9: تقطيع سريع على الإيقاع، انتقالات تشويش ووميض (Glitch & Flash)، تكبير خاطف عند اللقطات القوية، وألوان مشبعة وحادة.',
    promptEn:
      '16:9 high-energy gaming montage: rapid beat-synced cuts, glitch and flash visual transitions, punch zoom on highlights, and saturated punchy color grading.',
    config: {
      moodAr: 'حماسي وسريع للريلز',
      moodEn: 'Energetic Reels',
      pacing: 'fast',
      autoCutSilence: true,
      wordByWord: true,
      autoPacing: true,
      autoTransitions: true,
      autoTransitionSfx: false,
      autoMotion: true,
      autoColor: true,
      autoCaptions: true,
      autoMusic: true,
      autoVoiceover: false,
      addCtaCard: true,
      captionStyle: 'neon-glow',
      captionHighlight: '#E2C275',
    },
  },
  {
    id: 'yt-documentary',
    category: 'youtube',
    aspectRatio: '16:9',
    suggestedDurationAr: '3 - 10 د',
    suggestedDurationEn: '3 - 10m',
    icon: 'clapper',
    accent: '#60A5FA',
    nameAr: 'وثائقي وقصص يوتيوب',
    nameEn: 'Documentary & Storytelling',
    descAr: 'ألوان سينمائية عميقة، تكبير بطيء Ken Burns، وعناوين فصول أنيقة.',
    descEn: 'Deep cinema color grade, slow Ken Burns zoom, and elegant chapter titles.',
    promptAr:
      'مونتاج وثائقي وقصص يوتيوب بمقاس 16:9: ألوان سينمائية عميقة، حركة تكبير بطيئة للصور والفيديو (Ken Burns)، عناوين فصول أنيقة، وسرد صوتي هادئ مع موسيقى خلفية خفيفة 15%.',
    promptEn:
      '16:9 documentary & storytelling cut: deep cinematic color grade, slow Ken Burns zooms, elegant chapter titles, calm narration support, and soft 15% music bed.',
    config: {
      moodAr: 'وثائقي هادئ',
      moodEn: 'Calm Documentary',
      pacing: 'cinematic',
      autoCutSilence: true,
      wordByWord: false,
      autoPacing: true,
      autoTransitions: true,
      autoTransitionSfx: false,
      autoMotion: true,
      autoColor: true,
      autoCaptions: true,
      autoMusic: true,
      autoVoiceover: true,
      addCtaCard: true,
      captionStyle: 'cinema',
      captionHighlight: '#E2C275',
    },
  },
  {
    id: 'yt-tech-review',
    category: 'youtube',
    aspectRatio: '16:9',
    suggestedDurationAr: '4 - 8 د',
    suggestedDurationEn: '4 - 8m',
    icon: 'laptop',
    accent: '#38BDF8',
    nameAr: 'مراجعة تقنية وشروحات',
    nameEn: 'Tech Review & Tutorial',
    descAr: 'إطار أنيق للشاشة، نصوص توضيحية جانبية، وتنقلات ناعمة وواضحة.',
    descEn: 'Clean screen framing, clear explanatory callouts, and smooth transitions.',
    promptAr:
      'مونتاج مراجعة تقنية وشروحات بمقاس 16:9: إطار نظيف وأنيق، نصوص توضيحية واضحة للمواصفات والخطوات، حذف الصمت، وتنقلات ناعمة مع ألوان متوازنة.',
    promptEn:
      '16:9 tech review & tutorial edit: crisp framing, clear callout captions, silence removal, smooth subtle transitions, and clean neutral color grading.',
    config: {
      moodAr: 'عصري وحيوي',
      moodEn: 'Modern & Punchy',
      pacing: 'medium',
      autoCutSilence: true,
      wordByWord: true,
      autoPacing: true,
      autoTransitions: true,
      autoTransitionSfx: false,
      autoMotion: true,
      autoColor: true,
      autoCaptions: true,
      autoMusic: true,
      autoVoiceover: false,
      addCtaCard: true,
      captionStyle: 'frosted-glass',
      captionHighlight: '#E2C275',
    },
  },
  {
    id: 'yt-daily-vlog',
    category: 'youtube',
    aspectRatio: '16:9',
    suggestedDurationAr: '5 - 12 د',
    suggestedDurationEn: '5 - 12m',
    icon: 'compass',
    accent: '#2DD4BF',
    nameAr: 'فلوق يوتيوب يومي سينمائي',
    nameEn: 'Daily YouTube Vlog',
    descAr: 'ألوان طبيعية دافئة، تقطيع سلس للقطات اليومية، وموسيقى مريحة بالخلفية.',
    descEn: 'Warm natural tones, smooth daily-life pacing, and gentle background music.',
    promptAr:
      'فلوق يوتيوب يومي سينمائي بمقاس 16:9: ألوان طبيعية دافئة، انتقالات تلاشي وسحب سلسة، حذف الصمت الزائد، وموسيقى خلفية هادئة ومريحة.',
    promptEn:
      '16:9 daily cinematic YouTube vlog: warm natural color grade, smooth crossfade transitions, trimmed dead air, and gentle background music bed.',
    config: {
      moodAr: 'دافئ وجذاب',
      moodEn: 'Warm & Inviting',
      pacing: 'medium',
      autoCutSilence: true,
      wordByWord: false,
      autoPacing: true,
      autoTransitions: true,
      autoTransitionSfx: false,
      autoMotion: true,
      autoColor: true,
      autoCaptions: true,
      autoMusic: true,
      autoVoiceover: false,
      addCtaCard: true,
      captionStyle: 'cinema',
      captionHighlight: '#E2C275',
    },
  },

  // ============ 2. REELS / TIKTOK / SHORTS 9:16 VERTICAL TEMPLATES ============
  {
    id: 'hormozi-viral',
    category: 'reels',
    aspectRatio: '9:16',
    suggestedDurationAr: '30 - 60 ث',
    suggestedDurationEn: '30 - 60s',
    icon: 'flame',
    accent: '#F59E0B',
    nameAr: 'ريلز هورموزي الفيروسي',
    nameEn: 'Viral Hormozi',
    descAr: 'تقطيع كل 2.5 ثانية، ترجمة كلمة بكلمة متوهجة، وتكبير مفاجئ عند الجمل المهمة.',
    descEn: '2.5s fast cuts, glowing word-by-word captions, and punch zoom emphasis.',
    promptAr:
      'طبّق أسلوب ريلز هورموزي الفيروسي بمقاس 9:16: تقطيع سريع كل 2.5 ثانية، حذف الصمت بالكامل، ترجمة عربية كلمة بكلمة متوهجة باللون الذهبي والأصفر، وتكبير مفاجئ (Punch Zoom) عند الجمل المهمة.',
    promptEn:
      'Apply 9:16 Viral Hormozi style: fast 2.5s cuts, full silence removal, glowing gold/yellow word-by-word captions, punch zoom on key lines, and closing follow CTA.',
    config: {
      moodAr: 'حماسي وسريع للريلز',
      moodEn: 'Energetic Reels',
      pacing: 'fast',
      autoCutSilence: true,
      wordByWord: true,
      autoPacing: true,
      autoTransitions: true,
      autoTransitionSfx: false,
      autoMotion: true,
      autoColor: true,
      autoCaptions: true,
      autoMusic: true,
      autoVoiceover: false,
      addCtaCard: true,
      captionStyle: 'bold-pop',
      captionHighlight: '#E2C275',
    },
  },
  {
    id: 'motivational-quote',
    category: 'reels',
    aspectRatio: '9:16',
    suggestedDurationAr: '15 - 30 ث',
    suggestedDurationEn: '15 - 30s',
    icon: 'sparkles',
    accent: '#E2C275',
    nameAr: 'اقتباس وتحفيز',
    nameEn: 'Motivational Quote',
    descAr: 'فلتر داكن أنيق، خط عربي فاخر في المنتصف، وموسيقى ملهمة هادئة.',
    descEn: 'Elegant dark filter, luxury Arabic typography centered, inspiring soft music.',
    promptAr:
      'اصنع ريلز اقتباس وتحفيز بمقاس 9:16: فلتر سينمائي داكن وأنيق، خط عربي فاخر باللون الذهبي في منتصف الشاشة، حركة تكبير بطيئة هادئة، وموسيقى ملهمة ناعمة.',
    promptEn:
      '9:16 motivational quote reel: refined dark moody filter, luxury gold Arabic text centered on screen, gentle Ken Burns motion, and calm inspiring music.',
    config: {
      moodAr: 'سينمائي فخم',
      moodEn: 'Cinematic Luxury',
      pacing: 'cinematic',
      autoCutSilence: true,
      wordByWord: false,
      autoPacing: true,
      autoTransitions: true,
      autoTransitionSfx: false,
      autoMotion: true,
      autoColor: true,
      autoCaptions: true,
      autoMusic: true,
      autoVoiceover: true,
      addCtaCard: true,
      captionStyle: 'luxury-gold',
      captionHighlight: '#E2C275',
    },
  },
  {
    id: 'ecommerce-promo',
    category: 'ads',
    aspectRatio: '9:16',
    suggestedDurationAr: '15 - 30 ث',
    suggestedDurationEn: '15 - 30s',
    icon: 'bag',
    accent: '#F472B6',
    nameAr: 'إعلان متجر وعرض منتج',
    nameEn: 'E-Commerce Promo',
    descAr: 'شارة خصم متحركة، نقاط مميزات سريعة، وزر دعوة للشراء في النهاية.',
    descEn: 'Animated discount hook, fast feature bullets, and closing buy CTA.',
    promptAr:
      'مونتاج إعلان متجر وعرض منتج بمقاس 9:16: عنوان خصم خاطف في أول ثانيتين، نقاط مميزات سريعة مع تقطيع إيقاعي، نصوص ذهبية بارزة، وبطاقة دعوة للشراء في النهاية.',
    promptEn:
      '9:16 e-commerce promo ad: bold discount hook in the first 2 seconds, snappy feature highlights, gold promo captions, dynamic zoom motion, and a buy-now CTA card.',
    config: {
      moodAr: 'عصري وحيوي',
      moodEn: 'Modern & Punchy',
      pacing: 'fast',
      autoCutSilence: true,
      wordByWord: true,
      autoPacing: true,
      autoTransitions: true,
      autoTransitionSfx: false,
      autoMotion: true,
      autoColor: true,
      autoCaptions: true,
      autoMusic: true,
      autoVoiceover: true,
      addCtaCard: true,
      captionStyle: 'luxury-gold',
      captionHighlight: '#E2C275',
    },
  },
  {
    id: 'travel-aesthetic',
    category: 'vlog',
    aspectRatio: '9:16',
    suggestedDurationAr: '20 - 45 ث',
    suggestedDurationEn: '20 - 45s',
    icon: 'plane',
    accent: '#38BDF8',
    nameAr: 'يوميات وسفر',
    nameEn: 'Travel Aesthetic',
    descAr: 'ألوان دافئة ساحرة، انتقالات انسيابية، ومزامنة مع إيقاع الموسيقى.',
    descEn: 'Warm dreamy colors, silky transitions, and beat-synced pacing.',
    promptAr:
      'اصنع ريلز يوميات وسفر بمقاس 9:16: ألوان دافئة وسينمائية، انتقالات انسيابية ناعمة مع سحب سريع (Whip Pan)، ومزامنة دقيقة مع إيقاع الموسيقى الهادئة.',
    promptEn:
      '9:16 travel aesthetic reel: warm filmic color grade, smooth whip-pan and crossfade transitions, beat-synced pacing, and soft ambient music.',
    config: {
      moodAr: 'دافئ وجذاب',
      moodEn: 'Warm & Inviting',
      pacing: 'medium',
      autoCutSilence: false,
      wordByWord: false,
      autoPacing: true,
      autoTransitions: true,
      autoTransitionSfx: false,
      autoMotion: true,
      autoColor: true,
      autoCaptions: true,
      autoMusic: true,
      autoVoiceover: false,
      addCtaCard: true,
      captionStyle: 'cinema',
      captionHighlight: '#E2C275',
    },
  },
  {
    id: 'fast-recipe',
    category: 'reels',
    aspectRatio: '9:16',
    suggestedDurationAr: '25 - 45 ث',
    suggestedDurationEn: '25 - 45s',
    icon: 'utensils',
    accent: '#FB923C',
    nameAr: 'وصفات وطبخ سريع',
    nameEn: 'Fast Recipe',
    descAr: 'تسريع المراحل، عناوين المكونات بالأعلى، وانتقالات خاطفة وشهية.',
    descEn: 'Snappy step pacing, top ingredient titles, crisp transitions & warm colors.',
    promptAr:
      'مونتاج وصفات وطبخ سريع بمقاس 9:16: إيقاع سريع ومتسلسل لمراحل التحضير، عناوين واضحة للمكونات والخطوات، ألوان دافئة تُبرز جمال الطعام، وانتقالات خاطفة.',
    promptEn:
      '9:16 fast recipe reel: brisk step-by-step pacing, clear ingredient captions, warm appetizing color grade, and snappy transitions.',
    config: {
      moodAr: 'دافئ وجذاب',
      moodEn: 'Warm & Inviting',
      pacing: 'fast',
      autoCutSilence: true,
      wordByWord: true,
      autoPacing: true,
      autoTransitions: true,
      autoTransitionSfx: false,
      autoMotion: true,
      autoColor: true,
      autoCaptions: true,
      autoMusic: true,
      autoVoiceover: false,
      addCtaCard: true,
      captionStyle: 'modern-pill',
      captionHighlight: '#E2C275',
    },
  },
  {
    id: 'breaking-news-trend',
    category: 'reels',
    aspectRatio: '9:16',
    suggestedDurationAr: '20 - 45 ث',
    suggestedDurationEn: '20 - 45s',
    icon: 'newspaper',
    accent: '#EF4444',
    nameAr: 'خبر عاجل وترند',
    nameEn: 'Breaking News / Trend',
    descAr: 'شريط أخبار علوي وسفلي باللون الذهبي والأحمر مع عنوان بارز وخاطف.',
    descEn: 'Gold & red breaking news ticker styling with bold headline emphasis.',
    promptAr:
      'مونتاج خبر عاجل وترند بمقاس 9:16: عنوان بارز وخاطف بأول ثانية بنمط الأخبار العاجلة (أحمر وذهبي)، حذف الصمت بالكامل، وترجمة سريعة وواضحة للمعلومات الرئيسية.',
    promptEn:
      '9:16 breaking news & trend reel: bold red/gold urgent headline styling, full silence cut, fast authoritative pacing, and crisp word-by-word captions.',
    config: {
      moodAr: 'حماسي وسريع للريلز',
      moodEn: 'Energetic Reels',
      pacing: 'fast',
      autoCutSilence: true,
      wordByWord: true,
      autoPacing: true,
      autoTransitions: true,
      autoTransitionSfx: false,
      autoMotion: true,
      autoColor: true,
      autoCaptions: true,
      autoMusic: true,
      autoVoiceover: false,
      addCtaCard: true,
      captionStyle: 'breaking-red',
      captionHighlight: '#E2C275',
    },
  },
  {
    id: 'clean-podcast',
    category: 'podcast',
    aspectRatio: '9:16',
    suggestedDurationAr: '45 - 90 ث',
    suggestedDurationEn: '45 - 90s',
    icon: 'mic',
    accent: '#4FD1C5',
    nameAr: 'مقطع بودكاست عمودي',
    nameEn: 'Vertical Podcast Clip',
    descAr: 'حذف الصمت والتكرار، ترجمة أنيقة بالأسفل، وتكبير تدريجي ناعم.',
    descEn: 'Remove silence & retakes, crisp lower captions, gentle zoom motion.',
    promptAr:
      'مونتاج بودكاست عمودي احترافي بمقاس 9:16: احذف فترات الصمت والتكرار، أضف ترجمة عربية واضحة بالأسفل، وحركة تكبير تدريجي ناعمة مع موسيقى خلفية خفيفة جداً (15%).',
    promptEn:
      'Clean 9:16 vertical podcast edit: cut silences and retakes, clear lower captions, gentle zoom-in motion, and 15% soft background music.',
    config: {
      moodAr: 'دافئ وجذاب',
      moodEn: 'Warm & Inviting',
      pacing: 'medium',
      autoCutSilence: true,
      wordByWord: true,
      autoPacing: true,
      autoTransitions: true,
      autoTransitionSfx: false,
      autoMotion: true,
      autoColor: true,
      autoCaptions: true,
      autoMusic: true,
      autoVoiceover: false,
      addCtaCard: true,
      captionStyle: 'modern-pill',
      captionHighlight: '#E2C275',
    },
  },
  {
    id: 'edu-tutorial',
    category: 'edu',
    aspectRatio: '9:16',
    suggestedDurationAr: '30 - 60 ث',
    suggestedDurationEn: '30 - 60s',
    icon: 'book',
    accent: '#38BDF8',
    nameAr: 'شرح وتعليم مبسط',
    nameEn: 'Edu & Tutorial',
    descAr: 'تقسيم واضح للأفكار، ترجمة كاملة سهلة القراءة، وعناوين لكل فقرة.',
    descEn: 'Clear topic pacing, readable full captions, and section markers.',
    promptAr:
      'مونتاج شرح تعليمي مبسط ومنظم بمقاس 9:16: قسّم الأفكار بوضوح، احذف فترات الصمت، وأضف ترجمة عربية كاملة واضحة وسهلة القراءة.',
    promptEn:
      'Clear 9:16 educational tutorial: structured topic pacing, silence removal, easy-to-read captions, subtle zoom emphasis, and section markers.',
    config: {
      moodAr: 'وثائقي هادئ',
      moodEn: 'Calm Documentary',
      pacing: 'medium',
      autoCutSilence: true,
      wordByWord: true,
      autoPacing: true,
      autoTransitions: true,
      autoTransitionSfx: false,
      autoMotion: true,
      autoColor: true,
      autoCaptions: true,
      autoMusic: true,
      autoVoiceover: false,
      addCtaCard: true,
      captionStyle: 'frosted-glass',
      captionHighlight: '#E2C275',
    },
  },
  {
    id: 'action-hype',
    category: 'reels',
    aspectRatio: '9:16',
    suggestedDurationAr: '15 - 30 ث',
    suggestedDurationEn: '15 - 30s',
    icon: 'zap',
    accent: '#34D399',
    nameAr: 'لقطات حماسية ورياضة',
    nameEn: 'Action & Hype',
    descAr: 'تقطيع سريع جداً على الإيقاع، انتقالات خاطفة، وتكبير ديناميكي.',
    descEn: 'Ultra-fast beat cuts, whip/zoom transitions, punchy hype camera motion.',
    promptAr:
      'مونتاج لقطات حماسية ورياضة بمقاس 9:16: تقطيع سريع جداً على الإيقاع، انتقالات خاطفة ووميض، ألوان حيوية حادة، وحركة كاميرا ديناميكية.',
    promptEn:
      '9:16 action & sports hype edit: ultra-fast beat-synced cuts, crisp whip/flash transitions, high-contrast grading, and punchy camera motion.',
    config: {
      moodAr: 'حماسي وسريع للريلز',
      moodEn: 'Energetic Reels',
      pacing: 'fast',
      autoCutSilence: true,
      wordByWord: true,
      autoPacing: true,
      autoTransitions: true,
      autoTransitionSfx: false,
      autoMotion: true,
      autoColor: true,
      autoCaptions: true,
      autoMusic: true,
      autoVoiceover: false,
      addCtaCard: true,
      captionStyle: 'bold-stroke',
      captionHighlight: '#E2C275',
    },
  },
  {
    id: 'quick-tip-15s',
    category: 'edu',
    aspectRatio: '9:16',
    suggestedDurationAr: '15 ث',
    suggestedDurationEn: '15s',
    icon: 'lightbulb',
    accent: '#FACC15',
    nameAr: 'نصيحة في 15 ثانية',
    nameEn: 'Quick Tip (15s)',
    descAr: 'حذف كامل للفراغات، عنوان رئيسي ثابت بالأعلى، وترجمة سريعة وبارزة.',
    descEn: 'Zero dead air, top hook headline, snappy centered word captions.',
    promptAr:
      'حوّل الفيديو إلى نصيحة مركّزة في 15 ثانية بمقاس 9:16: احذف كل الفراغات والصمت، ضع عنواناً رئيسياً واضحاً في الأعلى، وترجمة سريعة وبارزة في المنتصف.',
    promptEn:
      'Crisp 15s 9:16 quick tip: remove all pauses, bold top hook headline, snappy word-by-word captions, and brisk Reels pacing.',
    config: {
      moodAr: 'عصري وحيوي',
      moodEn: 'Modern & Punchy',
      pacing: 'fast',
      autoCutSilence: true,
      wordByWord: true,
      autoPacing: true,
      autoTransitions: true,
      autoTransitionSfx: false,
      autoMotion: true,
      autoColor: true,
      autoCaptions: true,
      autoMusic: true,
      autoVoiceover: false,
      addCtaCard: true,
      captionStyle: 'bold-pop',
      captionHighlight: '#E2C275',
    },
  },
  {
    id: 'interview-highlight',
    category: 'podcast',
    aspectRatio: '9:16',
    suggestedDurationAr: '30 - 60 ث',
    suggestedDurationEn: '30 - 60s',
    icon: 'quote',
    accent: '#60A5FA',
    nameAr: 'مقتطف مقابلة مؤثّر',
    nameEn: 'Interview Highlight',
    descAr: 'إبراز أقوى اقتباس، حذف الوقفات الطويلة، وتكبير هادئ على المتحدث.',
    descEn: 'Highlights the key quote, trims long pauses, subtle speaker focus zoom.',
    promptAr:
      'استخرج أقوى لحظات المقابلة بمقاس 9:16: احذف التوقفات الطويلة، أبرز الجملة الجوهرية بعنوان افتتاحي أنيق، وترجمة عربية كلمة بكلمة باللون الذهبي.',
    promptEn:
      '9:16 interview highlight clip: trim long pauses, compelling quote hook, gold-highlighted word captions, and subtle speaker focus zoom.',
    config: {
      moodAr: 'دافئ وجذاب',
      moodEn: 'Warm & Inviting',
      pacing: 'medium',
      autoCutSilence: true,
      wordByWord: true,
      autoPacing: true,
      autoTransitions: true,
      autoTransitionSfx: false,
      autoMotion: true,
      autoColor: true,
      autoCaptions: true,
      autoMusic: true,
      autoVoiceover: false,
      addCtaCard: true,
      captionStyle: 'luxury-gold',
      captionHighlight: '#E2C275',
    },
  },
  {
    id: 'luxury-promo',
    category: 'ads',
    aspectRatio: '9:16',
    suggestedDurationAr: '20 - 40 ث',
    suggestedDurationEn: '20 - 40s',
    icon: 'crown',
    accent: '#E2C275',
    nameAr: 'برومو فاخر للعلامة',
    nameEn: 'Luxury Brand Promo',
    descAr: 'إيقاع سينمائي راقٍ، ألوان سوداء وذهبية فاخرة، ونصوص minimal أنيقة.',
    descEn: 'Refined cinematic pacing, obsidian & gold grade, minimal titles.',
    promptAr:
      'برومو فاخر لعلامة تجارية بمقاس 9:16: إيقاع سينمائي راقٍ، ألوان داكنة دافئة مع لمسات ذهبية، انتقالات تلاشي ناعمة، وحركة كاميرا بطيئة ومتزنة.',
    promptEn:
      '9:16 luxury brand promo: refined cinematic pacing, obsidian and warm gold grade, silky fades, slow camera motion, and minimal gold typography.',
    config: {
      moodAr: 'سينمائي فخم',
      moodEn: 'Cinematic Luxury',
      pacing: 'cinematic',
      autoCutSilence: true,
      wordByWord: false,
      autoPacing: true,
      autoTransitions: true,
      autoTransitionSfx: false,
      autoMotion: true,
      autoColor: true,
      autoCaptions: true,
      autoMusic: true,
      autoVoiceover: true,
      addCtaCard: true,
      captionStyle: 'luxury-gold',
      captionHighlight: '#E2C275',
    },
  },

  // ============ 3. SQUARE 1:1 POST TEMPLATES ============
  {
    id: 'sq-instagram-showcase',
    category: 'square',
    aspectRatio: '1:1',
    suggestedDurationAr: '15 - 30 ث',
    suggestedDurationEn: '15 - 30s',
    icon: 'square',
    accent: '#E2C275',
    nameAr: 'منشور إنستغرام مربع فاخر',
    nameEn: 'Luxury Square Post',
    descAr: 'تنسيق مربع أنيق، عنوان متمركز، ألوان دافئة متوازنة، ودعوة للتفاعل.',
    descEn: 'Balanced 1:1 layout, centered title, warm grading, engagement CTA.',
    promptAr:
      'اصنع منشور إنستغرام مربع فاخر بمقاس 1:1: إطار متوازن بخلفية داكنة ولمسات ذهبية، نصوص متمركزة وواضحة، حركة تكبير ناعمة، وبطاقة تفاعل ختامية.',
    promptEn:
      '1:1 luxury Instagram square post: balanced framing with obsidian & gold styling, centered readable captions, gentle zoom, and engagement CTA.',
    config: {
      moodAr: 'سينمائي فخم',
      moodEn: 'Cinematic Luxury',
      pacing: 'medium',
      autoCutSilence: true,
      wordByWord: false,
      autoPacing: true,
      autoTransitions: true,
      autoTransitionSfx: false,
      autoMotion: true,
      autoColor: true,
      autoCaptions: true,
      autoMusic: true,
      autoVoiceover: false,
      addCtaCard: true,
      captionStyle: 'luxury-gold',
      captionHighlight: '#E2C275',
    },
  },
  {
    id: 'sq-before-after',
    category: 'square',
    aspectRatio: '1:1',
    suggestedDurationAr: '15 - 25 ث',
    suggestedDurationEn: '15 - 25s',
    icon: 'sparkles',
    accent: '#C084FC',
    nameAr: 'مقارنة قبل وبعد مربعة',
    nameEn: 'Square Before & After',
    descAr: 'بناء تشويق سريع قبل التحول، انتقال مسح واضح، وألوان زاهية للنتيجة.',
    descEn: 'Quick buildup, crisp wipe reveal, and vibrant result color grade.',
    promptAr:
      'مونتاج مقارنة قبل وبعد بمقاس 1:1: تشويق سريع في البداية، انتقال مسح واضح لحظة كشف النتيجة، وألوان مبهجة وحادة مع عنوان جذاب في المنتصف.',
    promptEn:
      '1:1 before & after comparison post: quick buildup, crisp wipe reveal transition, vivid result grading, and centered headline.',
    config: {
      moodAr: 'عصري وحيوي',
      moodEn: 'Modern & Punchy',
      pacing: 'fast',
      autoCutSilence: true,
      wordByWord: true,
      autoPacing: true,
      autoTransitions: true,
      autoTransitionSfx: false,
      autoMotion: true,
      autoColor: true,
      autoCaptions: true,
      autoMusic: true,
      autoVoiceover: false,
      addCtaCard: true,
      captionStyle: 'modern-pill',
      captionHighlight: '#E2C275',
    },
  },
  {
    id: 'sq-audiogram',
    category: 'square',
    aspectRatio: '1:1',
    suggestedDurationAr: '30 - 60 ث',
    suggestedDurationEn: '30 - 60s',
    icon: 'music',
    accent: '#4FD1C5',
    nameAr: 'مقطع صوتي وبودكاست مربع',
    nameEn: 'Square Podcast Audiogram',
    descAr: 'ترجمة كلمة بكلمة بارزة في المنتصف، خلفية داكنة أنيقة، وصوت نقي.',
    descEn: 'Centered word-by-word captions, refined dark backdrop, crisp audio.',
    promptAr:
      'اصنع مقطع بودكاست مربع بمقاس 1:1: حذف الصمت، ترجمة عربية كلمة بكلمة متمركزة باللون الذهبي، خلفية داكنة فاخرة، وصوت واضح ومتزن.',
    promptEn:
      '1:1 square podcast audiogram: trimmed silence, centered gold word-by-word captions, dark refined backdrop, and crisp balanced audio.',
    config: {
      moodAr: 'دافئ وجذاب',
      moodEn: 'Warm & Inviting',
      pacing: 'medium',
      autoCutSilence: true,
      wordByWord: true,
      autoPacing: true,
      autoTransitions: true,
      autoTransitionSfx: false,
      autoMotion: true,
      autoColor: true,
      autoCaptions: true,
      autoMusic: true,
      autoVoiceover: false,
      addCtaCard: true,
      captionStyle: 'bold-pop',
      captionHighlight: '#E2C275',
    },
  },
  {
    id: 'sq-product-flash',
    category: 'ads',
    aspectRatio: '1:1',
    suggestedDurationAr: '15 - 20 ث',
    suggestedDurationEn: '15 - 20s',
    icon: 'bag',
    accent: '#F59E0B',
    nameAr: 'عرض منتج سريع مربع',
    nameEn: 'Square Product Flash',
    descAr: 'إعلان مربع سريع للمتاجر، تقطيع إيقاعي، نصوص ذهبية، وزر شراء واضح.',
    descEn: 'Snappy 1:1 store promo with beat cuts, gold copy, and clear buy CTA.',
    promptAr:
      'إعلان منتج مربع سريع بمقاس 1:1: تقطيع إيقاعي نشط، عنوان خصم خاطف، ألوان لامعة تبرز تفاصيل المنتج، وزر دعوة للطلب في النهاية.',
    promptEn:
      '1:1 fast product flash ad: energetic beat cuts, bold offer hook, vivid product grading, and closing order CTA.',
    config: {
      moodAr: 'عصري وحيوي',
      moodEn: 'Modern & Punchy',
      pacing: 'fast',
      autoCutSilence: true,
      wordByWord: true,
      autoPacing: true,
      autoTransitions: true,
      autoTransitionSfx: false,
      autoMotion: true,
      autoColor: true,
      autoCaptions: true,
      autoMusic: true,
      autoVoiceover: true,
      addCtaCard: true,
      captionStyle: 'luxury-gold',
      captionHighlight: '#E2C275',
    },
  },
];
