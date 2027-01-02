import type { CaptionItem, SpeakerLowerThird, TimelineSfxEvent } from '../types/editor';

export type EditorialWordKind = 'normal' | 'impact' | 'number';

const EDITORIAL_STOP_WORDS = new Set([
  'في', 'من', 'على', 'إلى', 'الى', 'عن', 'مع', 'هذا', 'هذه', 'هؤلاء', 'ذلك', 'تلك',
  'التي', 'الذي', 'الذين', 'اللذان', 'اللتان', 'أن', 'إن', 'ان', 'إنه', 'أنها', 'انها',
  'إنهما', 'إنهم', 'كان', 'كانت', 'كانوا', 'يكون', 'تكون', 'هو', 'هي', 'هم', 'هن',
  'نحن', 'أنا', 'انا', 'أنت', 'انت', 'ما', 'لا', 'لم', 'لن', 'قد', 'و', 'أو', 'او',
  'ثم', 'لكن', 'بل', 'كل', 'بعض', 'بين', 'عند', 'بعد', 'قبل', 'حتى', 'حتي', 'إذا',
  'اذا', 'لو', 'كما', 'مثل', 'غير', 'دون', 'بدون', 'نحو', 'حول', 'منذ', 'خلال', 'ضد',
  'فوق', 'تحت', 'أمام', 'امام', 'وراء', 'داخل', 'خارج', 'هل', 'كيف', 'لماذا', 'أين',
  'متى', 'ماذا', 'منها', 'منه', 'فيها', 'فيه', 'عليها', 'عليه', 'لها', 'له', 'بها',
  'به', 'معها', 'معه', 'إليها', 'إليه', 'هذا', 'هنا', 'هناك', 'الآن', 'الان', 'فقط',
  'أيضاً', 'ايضا', 'أكثر', 'اكثر', 'أقل', 'اقل', 'جداً', 'جدا', 'يا', 'أي', 'اي',
  // English stop words
  'the', 'a', 'an', 'in', 'on', 'at', 'to', 'for', 'of', 'and', 'or', 'but', 'is',
  'are', 'was', 'were', 'be', 'been', 'being', 'this', 'that', 'these', 'those',
  'it', 'its', 'he', 'she', 'they', 'we', 'you', 'i', 'with', 'from', 'by', 'as',
  'into', 'over', 'after', 'before', 'about', 'just', 'so', 'not', 'no', 'if',
  'than', 'then', 'when', 'where', 'who', 'what', 'why', 'how', 'can', 'will',
  'would', 'could', 'should', 'has', 'have', 'had', 'do', 'does', 'did', 'very',
]);

const ARABIC_MONTHS_AND_TIME_WORDS = new Set([
  'يناير', 'فبراير', 'مارس', 'أبريل', 'ابريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس',
  'اغسطس', 'سبتمبر', 'أكتوبر', 'اكتوبر', 'نوفمبر', 'ديسمبر', 'كانون', 'شباط', 'آذار',
  'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين', 'رمضان', 'شعبان', 'شوال',
  'محرم', 'صفر', 'ربيع', 'جمادى', 'رجب', 'الأول', 'الثاني', 'الثالث', 'الرابع',
  'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر',
  'مليون', 'مليار', 'تريليون', 'ملايين', 'مليارات', 'آلاف', 'الاف', 'ألف', 'الف',
  'بالمئة', 'بالمية', 'دولار', 'ريال', 'درهم', 'يورو', 'جنيه', 'دينار',
  'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august',
  'september', 'october', 'november', 'december', 'million', 'billion', 'thousand',
  'percent', 'usd', 'eur', 'sar', 'aed',
]);

const EDITORIAL_IMPACT_WORDS = new Set([
  // High-signal Arabic verbs & editorial impact words
  'غيّر', 'غير', 'أطلق', 'اطلق', 'كشف', 'يكشف', 'كشفت', 'حقق', 'يحقق', 'حققت',
  'أعلن', 'اعلن', 'يعلن', 'أعلنت', 'انهيار', 'انهار', 'ارتفاع', 'ارتفع', 'ارتفعت',
  'انخفاض', 'انخفض', 'صعود', 'هبوط', 'ثورة', 'تاريخي', 'تاريخية', 'خطير', 'خطيرة',
  'عاجل', 'صادم', 'صادمة', 'مفاجئ', 'مفاجئة', 'حاسم', 'حاسمة', 'سر', 'أسرار', 'اسرار',
  'قصة', 'حقيقة', 'أخطر', 'اخطر', 'أكبر', 'اكبر', 'أقوى', 'اقوى', 'أهم', 'اهم',
  'الأول', 'الأولى', 'البداية', 'النهاية', 'اللعبة', 'قواعد', 'المستقبل', 'العالم',
  'الحرب', 'السلام', 'الاقتصاد', 'السوق', 'القرار', 'الحدث', 'التحول', 'الصراع',
  'النجاح', 'الفشل', 'الأزمة', 'الازمة', 'السبب', 'النتيجة', 'المفاجأة', 'المشكلة',
  'الحل', 'الخطوة', 'الفرصة', 'التاريخ', 'العصر', 'المواجهة', 'المعركة', 'الصفقة',
  'الاختراع', 'التقنية', 'الذكاء', 'الاصطناعي', 'النفط', 'الذهب', 'الشركة', 'الدولة',
  'الرئيس', 'الملك', 'الوزير', 'الزعيم', 'العالمي', 'العالمية', 'بدأ', 'بدأت', 'يبدأ',
  'تبدأ', 'توقف', 'سقط', 'سقطت', 'فاز', 'فازت', 'خسر', 'خسرت', 'نجح', 'نجحت',
  'حذر', 'حذّر', 'تحذير', 'هدد', 'رفض', 'وافق', 'صنع', 'يصنع', 'صنعت', 'غيّر',
  'غيّرت', 'تغيّر', 'يتغير', 'انفجار', 'اختراق', 'طفرة', 'انهارت', 'انتهى', 'انتهت',
  'قرّر', 'قرر', 'أمر', 'سيطر', 'يسيطر', 'سيطرت', 'انتصر', 'خطة', 'استراتيجية',
  'أمريكا', 'أوروبا', 'الصين', 'روسيا', 'السعودية', 'الإمارات', 'مصر', 'فلسطين',
  'غزة', 'القدس', 'سوريا', 'لبنان', 'العراق', 'الأردن', 'قطر', 'الكويت', 'المغرب',
  'الجزائر', 'تونس', 'ليبيا', 'السودان', 'اليمن', 'إيران', 'تركيا', 'اليابان', 'ألمانيا',
  'فرنسا', 'بريطانيا', 'لندن', 'باريس', 'واشنطن', 'نيويورك', 'دبي', 'الرياض', 'القاهرة',
  'ترامب', 'بايدن', 'ماسك', 'أبل', 'جوجل', 'ميتا', 'أمازون', 'مايكروسوفت', 'تسلا',
  // English high-impact verbs/nouns
  'breaking', 'shocking', 'secret', 'truth', 'history', 'historic', 'crisis', 'war',
  'peace', 'crash', 'boom', 'rise', 'fall', 'changed', 'change', 'reveals', 'revealed',
  'launch', 'launched', 'banned', 'wins', 'won', 'lost', 'future', 'world', 'global',
  'major', 'massive', 'urgent', 'warning', 'power', 'empire', 'collapse', 'shift',
  'revolution', 'game', 'rules', 'economy', 'market', 'deal', 'first', 'biggest',
]);

function stripPunctuation(raw: string): string {
  return raw.replace(/[.,،؛:!?؟"'«»()[\]{}<>…\-—_]/g, '').trim();
}

/**
 * Classifies an individual word for the Editorial News Style template:
 * - 'number': Digits (0-9, ٠-٩), dates, years, currencies, months, ordinals -> Sky Blue (#38BDF8, 1.18x)
 * - 'impact': Names, strong verbs, key nouns/impact words -> Bright Red (#FF3B30, 1.1x)
 * - 'normal': Regular words -> Pure White (#FFFFFF, 1.0x)
 */
export function classifyEditorialWord(rawWord: string): EditorialWordKind {
  const clean = stripPunctuation(rawWord);
  if (!clean) return 'normal';
  const lower = clean.toLowerCase();

  // 1) Numbers, years, dates, percentages, Arabic-Indic digits
  if (/[0-9٠-٩]/.test(clean) || /[%٪$€£]/.test(rawWord)) {
    return 'number';
  }
  if (ARABIC_MONTHS_AND_TIME_WORDS.has(clean) || ARABIC_MONTHS_AND_TIME_WORDS.has(lower)) {
    return 'number';
  }

  // 2) Skip common connective stop words
  const bare = clean.replace(/^[وفبكل]/, '');
  if (
    EDITORIAL_STOP_WORDS.has(clean) ||
    EDITORIAL_STOP_WORDS.has(lower) ||
    (clean.length <= 2 && !EDITORIAL_IMPACT_WORDS.has(clean))
  ) {
    return 'normal';
  }

  // 3) Curated impact words / verbs / names
  if (
    EDITORIAL_IMPACT_WORDS.has(clean) ||
    EDITORIAL_IMPACT_WORDS.has(bare) ||
    EDITORIAL_IMPACT_WORDS.has(lower)
  ) {
    return 'impact';
  }

  // 4) English capitalized proper nouns (names/places/companies)
  if (/^[A-Z][a-z]{2,}/.test(clean)) {
    return 'impact';
  }

  // 5) Arabic action verb prefix/pattern heuristic (when clearly a present/past action verb)
  if (/[\u0600-\u06FF]/.test(clean) && clean.length >= 4 && clean.length <= 8) {
    // Common strong present-tense editorial verb prefixes without leading ال
    if (!clean.startsWith('ال') && /^[يتنس]/.test(clean) && !EDITORIAL_STOP_WORDS.has(bare)) {
      // Only treat distinct forms gently in classifyEditorialPhraseWords
      return 'normal';
    }
  }

  return 'normal';
}

/**
 * Classifies all words in a single Editorial News caption slice while maintaining
 * balanced visual hierarchy (never turning every single word red!).
 */
export function classifyEditorialPhraseWords(
  words: string[]
): Array<{ word: string; kind: EditorialWordKind }> {
  const result = words.map((word) => ({ word, kind: classifyEditorialWord(word) }));

  // Ensure every 2+ word editorial slice gets at least 1 tasteful red impact word
  // if no red/blue word was already matched (keeps the editorial rhythm lively & crisp).
  const hasHighlight = result.some((item) => item.kind !== 'normal');
  if (!hasHighlight && result.length >= 2) {
    let bestIdx = -1;
    let bestScore = -1;
    result.forEach((item, idx) => {
      const clean = stripPunctuation(item.word);
      const lower = clean.toLowerCase();
      if (!clean || EDITORIAL_STOP_WORDS.has(clean) || EDITORIAL_STOP_WORDS.has(lower)) return;
      const score = clean.length + (idx === result.length - 1 ? 1.5 : 0);
      if (score > bestScore) {
        bestScore = score;
        bestIdx = idx;
      }
    });
    if (bestIdx >= 0) {
      result[bestIdx].kind = 'impact';
    }
  }

  // Strictly cap red impact words to at most 1 per short 2-3 word slice
  // so only ONE key word pops in red (#FF3B30, 1.1x) next to white words (or sky-blue numbers).
  let impactCount = 0;
  for (const item of result) {
    if (item.kind === 'impact') {
      impactCount++;
      if (impactCount > 1) item.kind = 'normal';
    }
  }

  return result;
}

/**
 * Builds a subtle soft whoosh SFX event synced at `volume = 0.25` (25%) for Editorial News Style
 * whenever a floating PiP card appears or a scene changes.
 */
export function buildEditorialWhooshEvent(
  eventTime: number,
  id: string,
  label = 'ووش ناعم',
  kind: 'manual' | 'transition' = 'manual',
  cutTime?: number
): TimelineSfxEvent {
  const dur = 0.5;
  return {
    id,
    sfxId: 'air-soft',
    name: label,
    start: Math.max(0, Number((eventTime - (kind === 'transition' ? dur * 0.45 : 0.08)).toFixed(2))),
    duration: dur,
    volume: 0.25,
    kind,
    ...(cutTime !== undefined ? { cutTime } : {}),
  };
}

/**
 * Computes calm Auto-Ducking volume multiplier for documentary background music:
 * keeps music soft at ~12% (0.12) and dips subtly to ~8% (0.08) during active speech captions,
 * rising gently to ~14% during brief speech pauses so the speaker voice (100%) stays crystal clear.
 */
export function getEditorialDuckedMusicVolume(
  baseVolume: number,
  captions: CaptionItem[],
  time: number
): number {
  const safeBase = Math.max(0, Math.min(0.25, baseVolume || 0.12));
  const isSpeaking = captions.some((c) => time >= c.start - 0.12 && time <= c.end + 0.15);
  return isSpeaking ? safeBase * 0.68 : Math.min(0.16, safeBase * 1.15);
}

/**
 * Creates a clean default Speaker Lower Third Badge for Editorial News Style.
 */
export function createDefaultSpeakerBadge(
  speakerName = 'المتحدث الرئيسي',
  role = 'تحليل وتقرير خاص',
  totalDuration = 8
): SpeakerLowerThird {
  return {
    enabled: true,
    name: speakerName.trim() || 'المتحدث الرئيسي',
    role: role.trim(),
    start: 0.4,
    end: Math.min(Math.max(4.5, totalDuration * 0.45), 6.0),
  };
}
