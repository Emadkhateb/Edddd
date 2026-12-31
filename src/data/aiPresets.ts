import { CaptionStyleId } from '../types/editor';

export type AiPresetCategoryId =
  | 'all'
  | 'reels'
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
  { id: 'reels', labelAr: 'ريلز وتيك توك', labelEn: 'Reels & TikTok' },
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
  | 'compass';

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
  {
    id: 'hormozi-viral',
    category: 'reels',
    icon: 'flame',
    accent: '#F59E0B',
    nameAr: 'ريلز هورموزي الفيروسي',
    nameEn: 'Viral Hormozi Style',
    descAr: 'تقطيع كل 2.5 ثانية، ترجمة ذهبية كلمة بكلمة، وتكبير مفاجئ عند الجمل المهمة.',
    descEn: '2.5s fast cuts, gold word-by-word captions, and punch zoom on key lines.',
    promptAr:
      'طبّق أسلوب ريلز هورموزي الفيروسي: تقطيع سريع كل 2.5 ثانية، حذف الصمت بالكامل، ترجمة عربية كلمة بكلمة بارزة باللون الذهبي والأصفر، وتكبير مفاجئ (Punch Zoom) عند الجمل المهمة مع بطاقة متابعة في النهاية.',
    promptEn:
      'Apply Viral Hormozi style: fast 2.5s cuts, full silence removal, bold gold/yellow word-by-word captions, punch zoom on key statements, and a closing follow CTA.',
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
      autoVoiceover: true,
      addCtaCard: true,
      captionStyle: 'bold-pop',
      captionHighlight: '#E2C275',
    },
  },
  {
    id: 'clean-podcast',
    category: 'podcast',
    icon: 'mic',
    accent: '#4FD1C5',
    nameAr: 'بودكاست احترافي',
    nameEn: 'Clean Podcast',
    descAr: 'حذف الصمت والتكرار، ترجمة أنيقة بالأسفل، تكبير تدريجي ناعم، وتنقية الصوت.',
    descEn: 'Remove silence & retakes, crisp lower captions, gentle zoom, clean audio.',
    promptAr:
      'مونتاج بودكاست احترافي وهادئ: احذف فترات الصمت والتكرار تلقائياً، أضف ترجمة عربية واضحة وأنيقة في الأسفل، وحركة تكبير تدريجي ناعمة للكاميرا مع موسيقى خلفية خفيفة جداً (15%) وتنقية الصوت.',
    promptEn:
      'Clean professional podcast edit: cut silences and retakes, clear elegant lower captions, smooth subtle zoom-in motion, clean balanced voice audio, and 15% soft background music.',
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
    id: 'cinematic-vlog',
    category: 'vlog',
    icon: 'plane',
    accent: '#E2C275',
    nameAr: 'فلوق سينمائي',
    nameEn: 'Cinematic Travel Vlog',
    descAr: 'انتقالات ناعمة وسحب سريع، ألوان دافئة، حركة Ken Burns، وموسيقى هادئة 15%.',
    descEn: 'Crossfade & whip pan transitions, warm grading, slow Ken Burns, 15% music.',
    promptAr:
      'اصنع فلوق سفر سينمائي: انتقالات ناعمة (Crossfade وWhip Pan)، ألوان سينمائية دافئة ومتوازنة، حركة كاميرا بطيئة (Ken Burns)، وموسيقى خلفية هادئة بنسبة 15% مع عنوان افتتاحي أنيق.',
    promptEn:
      'Cinematic travel vlog: smooth crossfade and whip-pan transitions, warm film color grading, slow Ken Burns camera motion, soft 15% ambient music, and an opening title hook.',
    config: {
      moodAr: 'سينمائي فخم',
      moodEn: 'Cinematic Luxury',
      pacing: 'cinematic',
      autoCutSilence: false,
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
    id: 'high-converting-ad',
    category: 'ads',
    icon: 'bag',
    accent: '#F472B6',
    nameAr: 'إعلان منتج خاطف',
    nameEn: 'High-Converting Ad',
    descAr: 'عنوان جذاب بأول ثانيتين، إيقاع سريع مع الموسيقى، نصوص بارزة، ودعوة للشراء.',
    descEn: '2s hook title, beat-synced pacing, bold promo copy, and closing CTA.',
    promptAr:
      'مونتاج إعلان منتج خاطف وجذاب: ضع عنواناً افتتاحياً مثيراً (Hook) في أول ثانيتين، إيقاع تقطيع سريع متزامن مع الموسيقى، نصوص ترويجية واضحة وبارزة باللون الذهبي، وبطاقة دعوة للشراء والمتابعة في النهاية.',
    promptEn:
      'High-converting product ad: catchy 2s opening hook title, fast beat-synced pacing, bold gold promo captions, dynamic zoom motion, and a crisp closing CTA card.',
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
    id: 'edu-tutorial',
    category: 'edu',
    icon: 'book',
    accent: '#38BDF8',
    nameAr: 'شرح وتعليم مبسط',
    nameEn: 'Edu & Tutorial',
    descAr: 'تقسيم واضح للأفكار، ترجمة كاملة سهلة القراءة، وعناوين فرعية لكل فقرة.',
    descEn: 'Clear topic pacing, readable full captions, and section title markers.',
    promptAr:
      'مونتاج شرح تعليمي مبسط ومنظم: قسّم الأفكار بوضوح، احذف فترات الصمت، أضف ترجمة عربية كاملة واضحة وسهلة القراءة مع عناوين فرعية وبطاقات إرشادية لكل فقرة.',
    promptEn:
      'Clear educational tutorial edit: structured topic pacing, silence removal, easy-to-read full captions, subtle zoom emphasis, and section markers.',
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
    id: 'storytelling-drama',
    category: 'vlog',
    icon: 'clapper',
    accent: '#A855F7',
    nameAr: 'ملخص قصة مشوّق',
    nameEn: 'Storytelling & Drama',
    descAr: 'ألوان درامية داكنة، انتقالات تلاشي سينمائية، ترجمة متزامنة، وموسيقى تشويقية.',
    descEn: 'Moody dark grade, fade transitions, voice-synced captions, suspense bed.',
    promptAr:
      'اصنع ملخص قصة مشوّق ودرامي: ألوان سينمائية داكنة بتباين عالٍ، انتقالات تلاشي سينمائية ناعمة، ترجمة متزامنة مع نبرة الصوت، وموسيقى خلفية تشويقية هادئة.',
    promptEn:
      'Dramatic storytelling cut: dark moody cinematic color grading, smooth fade transitions, voice-synced captions, subtle handheld/zoom motion, and suspenseful ambient music.',
    config: {
      moodAr: 'سينمائي فخم',
      moodEn: 'Cinematic Luxury',
      pacing: 'cinematic',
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
      captionStyle: 'cinema',
      captionHighlight: '#E2C275',
    },
  },
  {
    id: 'action-hype',
    category: 'reels',
    icon: 'zap',
    accent: '#34D399',
    nameAr: 'لقطات حماسية ورياضة',
    nameEn: 'Action & Hype',
    descAr: 'تقطيع سريع جداً على الإيقاع، انتقالات خاطفة، وتكبير سريع وحركة ديناميكية.',
    descEn: 'Ultra-fast beat cuts, whip/zoom transitions, punchy hype camera motion.',
    promptAr:
      'مونتاج لقطات حماسية ورياضة: تقطيع سريع جداً متزامن مع الإيقاع، انتقالات خاطفة ووميض وتكبير سريع بين المشاهد، ألوان حيوية حادة، وحركة كاميرا ديناميكية.',
    promptEn:
      'High-energy action and sports edit: ultra-fast beat-synced cuts, crisp flash/whip transitions, punchy high-contrast color grading, and dynamic zoom motion.',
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
    icon: 'lightbulb',
    accent: '#FACC15',
    nameAr: 'نصيحة في 15 ثانية',
    nameEn: 'Quick Tip (15s)',
    descAr: 'حذف كامل للفراغات، عنوان رئيسي ثابت بالأعلى، وترجمة سريعة وبارزة بالمنتصف.',
    descEn: 'Zero dead air, sticky top hook headline, snappy centered word captions.',
    promptAr:
      'حوّل الفيديو إلى نصيحة مركّزة في 15 ثانية: احذف كل الفراغات والصمت تماماً، ضع عنواناً رئيسياً واضحاً في الأعلى، وترجمة سريعة وبارزة في المنتصف مع إيقاع ريلز متسارع.',
    promptEn:
      'Crisp 15-second quick tip: remove all pauses completely, keep a bold headline hook at the top, snappy word-by-word captions, and brisk Reels pacing.',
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
    icon: 'quote',
    accent: '#60A5FA',
    nameAr: 'مقتطف مقابلة مؤثّر',
    nameEn: 'Interview Highlight',
    descAr: 'إبراز أقوى اقتباس، حذف الوقفات الطويلة، وتكبير هادئ عند النقطة الجوهرية.',
    descEn: 'Highlights the key quote, trims long pauses, subtle emphasis zoom.',
    promptAr:
      'استخرج أقوى لحظات المقابلة: احذف التوقفات الطويلة، أبرز الجملة الجوهرية بعنوان افتتاحي أنيق، ترجمة عربية كلمة بكلمة باللون الذهبي، وتكبير هادئ على المتحدث.',
    promptEn:
      'Impactful interview highlight clip: trim long pauses, open with a compelling quote hook, gold-highlighted word captions, and subtle speaker focus zoom.',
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
    icon: 'crown',
    accent: '#E2C275',
    nameAr: 'برومو فاخر للعلامة',
    nameEn: 'Luxury Brand Promo',
    descAr: 'إيقاع سينمائي راقٍ، ألوان سوداء وذهبية فاخرة، ونصوص minimal أنيقة.',
    descEn: 'Refined slow-cinematic pacing, obsidian & gold grade, minimal titles.',
    promptAr:
      'برومو فاخر لعلامة تجارية: إيقاع سينمائي راقٍ، ألوان داكنة دافئة مع لمسات ذهبية، انتقالات تلاشي ناعمة، حركة كاميرا بطيئة ومتزنة، ونصوص فاخرة مختصرة مع بطاقة ختامية.',
    promptEn:
      'Luxury brand promo: refined cinematic pacing, deep obsidian and warm gold color grade, silky fade transitions, graceful slow camera motion, and minimal gold typography.',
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
    id: 'before-after-reel',
    category: 'reels',
    icon: 'sparkles',
    accent: '#C084FC',
    nameAr: 'مقارنة قبل وبعد',
    nameEn: 'Before & After Reel',
    descAr: 'بناء تشويق سريع قبل التحول، انتقال انزلاق واضح، وإبراز النتيجة بألوان زاهية.',
    descEn: 'Quick buildup, crisp wipe transition reveal, vibrant result grading.',
    promptAr:
      'مونتاج مقارنة قبل وبعد للريلز: بناء تشويق سريع في البداية مع عنوان جذاب، انتقال مسح/انزلاق واضح لحظة الكشف عن النتيجة، وتباين ألوان مبهج مع دعوة للتفاعل.',
    promptEn:
      'Before & after transformation Reel: punchy opening hook, crisp wipe/slide reveal transition, vivid result color grading, and closing engagement CTA.',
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
    id: 'mini-doc-travel',
    category: 'vlog',
    icon: 'compass',
    accent: '#2DD4BF',
    nameAr: 'وثائقي سفر قصير',
    nameEn: 'Mini Travel Doc',
    descAr: 'سرد هادئ ومترابط، تعليق صوتي سينمائي، وحركات بانوراما بطيئة ومريحة.',
    descEn: 'Calm visual storytelling, optional AI narration, slow panoramic pans.',
    promptAr:
      'أسلوب وثائقي سفر قصير: سرد بصري هادئ ومريح، تعليق صوتي متزن عند غياب الكلام، حركات كاميرا بانورامية بطيئة، انتقالات تلاشي ناعمة، وألوان طبيعية دافئة.',
    promptEn:
      'Mini travel documentary: calm visual storytelling, balanced AI narration when silent, slow panoramic pans, soft crossfades, and warm natural film color grading.',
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
      captionStyle: 'minimal',
      captionHighlight: '#E2C275',
    },
  },
];
