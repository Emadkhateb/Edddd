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

const ARABIC_INDIC_MAP: Record<string, string> = {
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
  '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
  '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
};

const UNIT_WORDS: Record<string, number> = {
  'صفر': 0,
  'واحد': 1, 'واحدة': 1,
  'اثنان': 2, 'اثنين': 2, 'اثنتان': 2, 'اثنتين': 2, 'تنين': 2,
  'ثلاث': 3, 'ثلاثة': 3, 'تلات': 3, 'تلاتة': 3,
  'أربع': 4, 'أربعة': 4, 'اربع': 4, 'اربعة': 4,
  'خمس': 5, 'خمسة': 5,
  'ست': 6, 'ستة': 6,
  'سبع': 7, 'سبعة': 7,
  'ثمان': 8, 'ثماني': 8, 'ثمانية': 8, 'تمن': 8,
  'تسع': 9, 'تسعة': 9,
};

const TEN_WORDS: Record<string, number> = {
  'عشرون': 20, 'عشرين': 20,
  'ثلاثون': 30, 'ثلاثين': 30, 'تلاتين': 30,
  'أربعون': 40, 'أربعين': 40, 'اربعون': 40, 'اربعين': 40,
  'خمسون': 50, 'خمسين': 50,
  'ستون': 60, 'ستين': 60,
  'سبعون': 70, 'سبعين': 70,
  'ثمانون': 80, 'ثمانين': 80, 'تمانين': 80,
  'تسعون': 90, 'تسعين': 90,
};

const HUNDRED_WORDS: Record<string, number> = {
  'مئة': 100, 'مائة': 100, 'مية': 100,
  'مئتان': 200, 'مئتين': 200, 'مائتان': 200, 'مائتين': 200, 'ميتين': 200,
  'ثلاثمئة': 300, 'ثلاثمائة': 300, 'تلتمية': 300,
  'أربعمئة': 400, 'أربعمائة': 400, 'اربعمئة': 400, 'اربعمائة': 400, 'ربعمية': 400,
  'خمسمئة': 500, 'خمسمائة': 500, 'خمسمية': 500,
  'ستمئة': 600, 'ستمائة': 600, 'ستمية': 600,
  'سبعمئة': 700, 'سبعمائة': 700, 'سبعمية': 700,
  'ثمانمئة': 800, 'ثمانمائة': 800, 'ثمانيمئة': 800, 'تمنمية': 800,
  'تسعمئة': 900, 'تسعمائة': 900, 'تسعمية': 900,
};

const THOUSAND_WORDS: Record<string, number> = {
  'ألف': 1000, 'الف': 1000,
  'ألفان': 2000, 'ألفين': 2000, 'الفان': 2000, 'الفين': 2000,
};

const TEEN_PREFIX_MAP: Record<string, number> = {
  'أحد': 11, 'احد': 11, 'إحدى': 11, 'احدى': 11,
  'اثنا': 12, 'اثني': 12, 'اثنتا': 12, 'اثنتي': 12,
  'ثلاثة': 13, 'ثلاث': 13,
  'أربعة': 14, 'أربع': 14, 'اربعة': 14, 'اربع': 14,
  'خمسة': 15, 'خمس': 15,
  'ستة': 16, 'ست': 16,
  'سبعة': 17, 'سبع': 17,
  'ثمانية': 18, 'ثماني': 18, 'ثمان': 18,
  'تسعة': 19, 'تسع': 19,
};

function normalizeDigitsOnly(input: string): string {
  return input.replace(/[٠-٩۰-۹]/g, (ch) => ARABIC_INDIC_MAP[ch] ?? ch);
}

function splitTokenPunctuation(raw: string): { lead: string; core: string; trail: string } {
  const m = raw.match(/^([("'«\[{]*)(.*?)([.,،؛:!?؟"')\]}»…]*)$/);
  if (!m) return { lead: '', core: raw, trail: '' };
  return { lead: m[1], core: m[2], trail: m[3] };
}

function stripDiacritics(s: string): string {
  return s.replace(/[\u064B-\u065F\u0670]/g, '');
}

/**
 * Parses a single Arabic number atom (1 or 2 tokens) starting at `idx`.
 * Returns `{ value, consumed, isStandaloneSafe }` or null.
 */
function parseArabicNumberAtom(
  cores: string[],
  idx: number,
  allowWawPrefix: boolean
): { value: number; consumed: number; kind: 'thousand' | 'hundred' | 'ten' | 'teen' | 'unit'; standaloneSafe: boolean } | null {
  if (idx >= cores.length) return null;
  let token = stripDiacritics(cores[idx]);
  if (!token) return null;
  const hadWaw = allowWawPrefix && token.startsWith('و') && token.length > 2;
  if (hadWaw) token = token.slice(1);
  if (allowWawPrefix && !hadWaw && idx > 0) {
    // Continuation in compound Arabic numbers almost always starts with و
    // unless it's a bare numeral token.
    return null;
  }

  const nextToken = idx + 1 < cores.length ? stripDiacritics(cores[idx + 1]) : '';

  // 1) Two-token thousands: "ثلاثة آلاف" .. "عشرة آلاف"
  if (nextToken === 'آلاف' || nextToken === 'الاف') {
    const mult = token === 'عشرة' || token === 'عشر' ? 10 : UNIT_WORDS[token];
    if (mult !== undefined && mult >= 3 && mult <= 10) {
      return { value: mult * 1000, consumed: 2, kind: 'thousand', standaloneSafe: true };
    }
  }

  // 2) Two-token hundreds: "ثلاث مئة", "خمس مائة"
  if (nextToken === 'مئة' || nextToken === 'مائة' || nextToken === 'مية') {
    const mult = UNIT_WORDS[token];
    if (mult !== undefined && mult >= 3 && mult <= 9) {
      return { value: mult * 100, consumed: 2, kind: 'hundred', standaloneSafe: true };
    }
  }

  // 3) Two-token teens: "أربعة عشر", "اثني عشر", "أحد عشر", ...
  if (nextToken === 'عشر' || nextToken === 'عشرة') {
    const teen = TEEN_PREFIX_MAP[token];
    if (teen !== undefined) {
      return { value: teen, consumed: 2, kind: 'teen', standaloneSafe: true };
    }
  }

  // 4) Single-token thousands, hundreds, tens
  if (THOUSAND_WORDS[token] !== undefined) {
    return { value: THOUSAND_WORDS[token], consumed: 1, kind: 'thousand', standaloneSafe: true };
  }
  if (HUNDRED_WORDS[token] !== undefined) {
    return { value: HUNDRED_WORDS[token], consumed: 1, kind: 'hundred', standaloneSafe: true };
  }
  if (TEN_WORDS[token] !== undefined) {
    return { value: TEN_WORDS[token], consumed: 1, kind: 'ten', standaloneSafe: true };
  }

  // 5) Standalone 10 ("عشر"/"عشرة")
  if (token === 'عشر' || token === 'عشرة') {
    return { value: 10, consumed: 1, kind: 'ten', standaloneSafe: true };
  }

  // 6) Units 0..9
  if (UNIT_WORDS[token] !== undefined) {
    const val = UNIT_WORDS[token];
    // Avoid converting idiomatic "واحد من أهم..." unless it's part of a compound number
    const followedByFrom = nextToken === 'من' || nextToken === 'في';
    const standaloneSafe = !(val === 1 && !allowWawPrefix && followedByFrom);
    return { value: val, consumed: 1, kind: 'unit', standaloneSafe };
  }

  return null;
}

/**
 * Converts written-out Arabic number phrases and Arabic-Indic/Persian numerals
 * into standard clear Western numerals (e.g., "أربعة عشر" -> "14", "ألفين واثني عشر" -> "2012",
 * "ألفين وخمسة عشر" -> "2015", "ثلاثة" -> "3", "٢٠٢٦" -> "2026").
 */
export function normalizeEditorialNumbersInText(text: string): string {
  const withDigits = normalizeDigitsOnly(text);
  const rawTokens = withDigits.trim().split(/\s+/).filter(Boolean);
  if (!rawTokens.length) return text;

  const parsed = rawTokens.map(splitTokenPunctuation);
  const cores = parsed.map((p) => p.core);
  const out: string[] = [];

  let i = 0;
  while (i < parsed.length) {
    const first = parseArabicNumberAtom(cores, i, false);
    if (!first) {
      out.push(rawTokens[i]);
      i += 1;
      continue;
    }

    let total = first.value;
    let consumed = first.consumed;
    let lastLead = parsed[i].lead;
    let lastTrail = parsed[i + consumed - 1].trail;
    let hasCompound = false;

    // Accumulate Arabic compound parts joined by "و..." (e.g. ألفين واثني عشر -> 2012, ثلاثة وعشرين -> 23)
    while (i + consumed < parsed.length && !lastTrail) {
      const nextAtom = parseArabicNumberAtom(cores, i + consumed, true);
      if (!nextAtom) break;

      // Ensure valid downward/additive composition (e.g., 2000 + 12, 1000 + 900 + 5 + 80, 3 + 20)
      const isUnitBeforeTen = total >= 1 && total <= 9 && nextAtom.kind === 'ten';
      const isLargerFirst = total >= 100 && nextAtom.value < 1000;
      const isHundredPlusBelow = (total % 1000) >= 100 && nextAtom.value < 100;
      if (!isUnitBeforeTen && !isLargerFirst && !isHundredPlusBelow) {
        break;
      }

      total += nextAtom.value;
      consumed += nextAtom.consumed;
      lastTrail = parsed[i + consumed - 1].trail;
      hasCompound = true;
    }

    if (!hasCompound && !first.standaloneSafe) {
      out.push(rawTokens[i]);
      i += 1;
      continue;
    }

    out.push(`${lastLead}${total}${lastTrail}`);
    i += consumed;
  }

  return out.join(' ');
}

function stripPunctuation(raw: string): string {
  return raw.replace(/[.,،؛:!?؟"'«»()[\]{}<>…\-—_]/g, '').trim();
}

/**
 * Classifies an individual word for the Editorial News Style template:
 * - 'number': Digits (0-9, ٠-٩) -> Giant 3D Gradient Blue (#60A5FA -> #2563EB, 72px)
 * - 'impact': Names, strong verbs, key nouns/impact words -> Glowing Crimson Red (#EF4444, 52px)
 * - 'normal': Regular words -> Pure White (#FFFFFF, 46px)
 */
export function classifyEditorialWord(rawWord: string): EditorialWordKind {
  const clean = stripPunctuation(rawWord);
  if (!clean) return 'normal';
  const lower = clean.toLowerCase();

  // 1) Actual numbers, years, dates with digits, percentages
  if (/[0-9٠-٩۰-۹]/.test(clean)) {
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
  // so only ONE key word pops in red (#EF4444, 52px) next to white words (or giant gradient-blue numbers).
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
