import {
  CaptionSfxType,
  MotionGraphicItem,
  MotionTemplateCategoryId,
  MotionTemplateId,
} from '../types/editor';

export interface MotionTemplateDef {
  id: MotionTemplateId;
  category: Exclude<MotionTemplateCategoryId, 'all'>;
  nameAr: string;
  defaultText: string;
  defaultSubText?: string;
  defaultExtraLines?: string[];
  defaultColor: string;
  defaultDuration: number;
  sfxId: CaptionSfxType;
  fullScreenBadge?: boolean;
  textLabelAr: string;
  subTextLabelAr?: string;
}

export const MOTION_TEMPLATE_CATEGORIES: {
  id: MotionTemplateCategoryId;
  labelAr: string;
}[] = [
  { id: 'all', labelAr: 'الكل' },
  { id: 'titles', labelAr: 'عناوين' },
  { id: 'social', labelAr: 'تواصل اجتماعي' },
  { id: 'callouts', labelAr: 'إشارات' },
  { id: 'stickers', labelAr: 'ملصقات' },
  { id: 'numbers', labelAr: 'أرقام' },
  { id: 'lists', labelAr: 'قوائم' },
  { id: 'chats', labelAr: 'محادثات' },
];

export const MOTION_ACCENT_SWATCHES: { color: string; labelAr: string }[] = [
  { color: '#4FD1C5', labelAr: 'نعناعي' },
  { color: '#E2C275', labelAr: 'ذهبي' },
  { color: '#22C55E', labelAr: 'أخضر' },
  { color: '#38BDF8', labelAr: 'سماوي' },
  { color: '#A855F7', labelAr: 'بنفسجي' },
  { color: '#EC4899', labelAr: 'وردي' },
  { color: '#EF4444', labelAr: 'أحمر' },
  { color: '#FFFFFF', labelAr: 'أبيض' },
];

export const MOTION_GRAPHICS_TEMPLATES: MotionTemplateDef[] = [
  {
    id: 'word-by-word',
    category: 'titles',
    nameAr: 'عنوان كلمة بكلمة',
    defaultText: 'أسهل طريقة تبدأ بها',
    defaultColor: '#4FD1C5',
    defaultDuration: 3.0,
    sfxId: 'soft-pop',
    textLabelAr: 'نص العنوان',
  },
  {
    id: 'marker-word',
    category: 'callouts',
    nameAr: 'كلمة مميزة',
    defaultText: 'السر كله في الاستمرار',
    defaultSubText: 'الاستمرار',
    defaultColor: '#4FD1C5',
    defaultDuration: 3.0,
    sfxId: 'swoosh',
    textLabelAr: 'الجملة الكاملة',
    subTextLabelAr: 'الكلمة المراد تمييزها',
  },
  {
    id: 'chapter-start',
    category: 'titles',
    nameAr: 'بداية فصل',
    defaultText: 'كيف تبدأ بذكاء',
    defaultSubText: '01',
    defaultColor: '#4FD1C5',
    defaultDuration: 3.2,
    sfxId: 'whoosh',
    textLabelAr: 'عنوان الفصل',
    subTextLabelAr: 'رقم الفصل (مثل 01)',
  },
  {
    id: 'stamp-badge',
    category: 'stickers',
    nameAr: 'ختم بارز',
    defaultText: 'مهم',
    defaultColor: '#4FD1C5',
    defaultDuration: 2.5,
    sfxId: 'sub-thump',
    textLabelAr: 'كلمة الختم (مهم / حصري)',
  },
  {
    id: 'full-title-card',
    category: 'titles',
    nameAr: 'بطاقة عنوان كاملة',
    defaultText: 'الجزء الأول',
    defaultSubText: 'البداية',
    defaultColor: '#4FD1C5',
    defaultDuration: 2.8,
    sfxId: 'whoosh',
    fullScreenBadge: true,
    textLabelAr: 'العنوان الرئيسي',
    subTextLabelAr: 'العنوان الفرعي',
  },
  {
    id: 'follow-button',
    category: 'social',
    nameAr: 'زر المتابعة',
    defaultText: '@username',
    defaultSubText: 'متابع',
    defaultColor: '#4FD1C5',
    defaultDuration: 3.2,
    sfxId: 'bubble-pop',
    textLabelAr: 'اسم الحساب',
    subTextLabelAr: 'نص الزر',
  },
  {
    id: 'number-counter',
    category: 'numbers',
    nameAr: 'عداد أرقام',
    defaultText: '100%',
    defaultSubText: 'نسبة النجاح والإنجاز',
    defaultColor: '#4FD1C5',
    defaultDuration: 3.0,
    sfxId: 'ding',
    textLabelAr: 'الرقم المستهدف (مثل 100%)',
    subTextLabelAr: 'الوصف التوضيحي',
  },
  {
    id: 'check-list',
    category: 'lists',
    nameAr: 'قائمة نقاط',
    defaultText: 'خطوات سريعة',
    defaultExtraLines: ['حدد فكرة واضحة', 'سجّل بإضاءة جيدة', 'انشر باستمرار'],
    defaultColor: '#4FD1C5',
    defaultDuration: 4.0,
    sfxId: 'click',
    textLabelAr: 'عنوان القائمة',
  },
  {
    id: 'chat-bubble',
    category: 'chats',
    nameAr: 'رسالة محادثة',
    defaultText: 'أحسنت! هل يمكنك شرح التفاصيل؟',
    defaultSubText: 'الآن',
    defaultColor: '#4FD1C5',
    defaultDuration: 3.2,
    sfxId: 'bubble-pop',
    textLabelAr: 'نص الرسالة',
    subTextLabelAr: 'الوقت أو الاسم',
  },
];

function easeOutCubic(x: number): number {
  const c = Math.max(0, Math.min(1, x));
  return 1 - Math.pow(1 - c, 3);
}

function easeOutBack(x: number): number {
  const c = Math.max(0, Math.min(1, x));
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = (hex || '#4FD1C5').replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return `rgba(${r},${g},${b},${alpha})`;
  }
  const num = parseInt(clean.padEnd(6, '0').slice(0, 6), 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}

function getContrastText(hex: string): string {
  const clean = (hex || '#4FD1C5').replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.56 ? '#090A0F' : '#FFFFFF';
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function parseCounterParts(raw: string): { prefix: string; target: number; suffix: string } {
  const match = raw.trim().match(/^([^\d]*)(\d+(?:\.\d+)?)(.*)$/);
  if (!match) return { prefix: '', target: 100, suffix: '%' };
  return {
    prefix: match[1] || '',
    target: Number(match[2]) || 0,
    suffix: match[3] || '',
  };
}

/**
 * Renders all active Motion Graphics overlays onto the video canvas
 * (shared identically between live Preview and final Export).
 */
export function drawMotionGraphics(
  ctx: CanvasRenderingContext2D,
  items: MotionGraphicItem[] | undefined,
  time: number,
  w: number,
  h: number
): void {
  if (!items || items.length === 0) return;

  const baseUnit = Math.min(w, h);
  const fontFamily = '"Cairo", "IBM Plex Sans Arabic", system-ui, sans-serif';

  for (const item of items) {
    const end = item.start + Math.max(0.4, item.duration);
    if (time < item.start || time > end) continue;

    const elapsed = time - item.start;
    const remaining = end - time;
    const enterDur = Math.min(0.45, item.duration * 0.25);
    const exitDur = Math.min(0.32, item.duration * 0.2);

    const enterP = easeOutCubic(elapsed / Math.max(0.05, enterDur));
    const exitP = remaining < exitDur ? Math.max(0, remaining / Math.max(0.05, exitDur)) : 1;
    const alpha = Math.max(0, Math.min(1, enterP * exitP));
    const accent = item.accentColor || '#4FD1C5';
    const onAccent = getContrastText(accent);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (item.templateId === 'word-by-word') {
      const words = item.text.trim().split(/\s+/).filter(Boolean);
      const visibleCount = Math.max(
        1,
        Math.min(words.length, Math.ceil((elapsed / Math.max(0.25, Math.min(1.6, item.duration * 0.6))) * words.length))
      );
      const shownWords = words.slice(0, visibleCount);
      const fontSize = Math.round(baseUnit * 0.088);
      ctx.font = `900 ${fontSize}px ${fontFamily}`;

      const lineText = shownWords.join(' ');
      const yBase = h * 0.48 + (1 - enterP) * baseUnit * 0.04;

      // Soft dark glow behind text
      ctx.shadowColor = 'rgba(0,0,0,0.8)';
      ctx.shadowBlur = baseUnit * 0.03;

      if (words.length >= 3 && shownWords.length > 2) {
        const splitIdx = Math.ceil(words.length / 2);
        const line1 = shownWords.slice(0, splitIdx).join(' ');
        const line2Words = shownWords.slice(splitIdx);
        const line2 = line2Words.join(' ');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(line1, w / 2, yBase - fontSize * 0.62);
        if (line2) {
          ctx.fillText(line2, w / 2, yBase + fontSize * 0.62);
          const l2W = ctx.measureText(line2).width;
          ctx.shadowBlur = 0;
          ctx.fillStyle = accent;
          drawRoundedRect(
            ctx,
            w / 2 - l2W * 0.52,
            yBase + fontSize * 1.12,
            l2W * 1.04 * easeOutCubic(Math.min(1, elapsed / 0.7)),
            Math.max(4, baseUnit * 0.01),
            4
          );
          ctx.fill();
        }
      } else {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(lineText, w / 2, yBase);
        const tw = ctx.measureText(lineText).width;
        ctx.shadowBlur = 0;
        ctx.fillStyle = accent;
        drawRoundedRect(
          ctx,
          w / 2 - tw * 0.5,
          yBase + fontSize * 0.62,
          tw * easeOutCubic(Math.min(1, elapsed / 0.65)),
          Math.max(4, baseUnit * 0.01),
          4
        );
        ctx.fill();
      }
    } else if (item.templateId === 'marker-word') {
      const fontSize = Math.round(baseUnit * 0.075);
      ctx.font = `900 ${fontSize}px ${fontFamily}`;
      const fullText = item.text.trim();
      const markerWord = (item.subText || '').trim() || fullText.split(/\s+/).slice(-1)[0] || '';
      const hasSeparate = markerWord && fullText.includes(markerWord) && markerWord !== fullText;
      const before = hasSeparate ? fullText.replace(markerWord, '').trim() : '';
      const centerY = h * 0.5 + (1 - enterP) * baseUnit * 0.03;

      ctx.shadowColor = 'rgba(0,0,0,0.75)';
      ctx.shadowBlur = baseUnit * 0.025;
      ctx.fillStyle = '#FFFFFF';

      if (before) {
        ctx.fillText(before, w / 2, centerY - fontSize * 0.68);
        const mw = ctx.measureText(markerWord).width;
        const padX = baseUnit * 0.035;
        const boxH = fontSize * 1.25;
        const grow = easeOutCubic(Math.max(0, Math.min(1, (elapsed - 0.12) / 0.38)));
        ctx.shadowBlur = 0;
        ctx.fillStyle = accent;
        drawRoundedRect(
          ctx,
          w / 2 - (mw / 2 + padX),
          centerY + fontSize * 0.65 - boxH / 2,
          (mw + padX * 2) * grow,
          boxH,
          baseUnit * 0.02
        );
        ctx.fill();
        ctx.fillStyle = onAccent;
        ctx.fillText(markerWord, w / 2, centerY + fontSize * 0.65);
      } else {
        const mw = ctx.measureText(fullText).width;
        const padX = baseUnit * 0.038;
        const boxH = fontSize * 1.3;
        ctx.shadowBlur = 0;
        ctx.fillStyle = accent;
        drawRoundedRect(
          ctx,
          w / 2 - (mw / 2 + padX),
          centerY - boxH / 2,
          (mw + padX * 2) * enterP,
          boxH,
          baseUnit * 0.02
        );
        ctx.fill();
        ctx.fillStyle = onAccent;
        ctx.fillText(fullText, w / 2, centerY);
      }
    } else if (item.templateId === 'chapter-start') {
      const chNum = (item.subText || '01').trim();
      const title = item.text.trim();
      const numSize = Math.round(baseUnit * 0.068);
      const titleSize = Math.round(baseUnit * 0.062);
      const badgeSize = baseUnit * 0.13;
      const centerY = h * 0.45;
      const slideX = (1 - enterP) * baseUnit * 0.08;

      ctx.font = `800 ${titleSize}px ${fontFamily}`;
      const titleW = Math.min(w * 0.56, ctx.measureText(title).width);
      const totalW = badgeSize + baseUnit * 0.07 + titleW;
      const rightEdge = w / 2 + totalW / 2 + slideX;

      // Glowing rounded chapter badge on right
      const bx = rightEdge - badgeSize;
      const by = centerY - badgeSize / 2;
      ctx.shadowColor = hexToRgba(accent, 0.55);
      ctx.shadowBlur = baseUnit * 0.04;
      ctx.fillStyle = accent;
      drawRoundedRect(ctx, bx, by, badgeSize, badgeSize, baseUnit * 0.028);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.fillStyle = onAccent;
      ctx.font = `900 ${numSize}px ${fontFamily}`;
      ctx.fillText(chNum, bx + badgeSize / 2, centerY + 1);

      // Vertical bar divider
      const barX = bx - baseUnit * 0.028;
      ctx.fillStyle = accent;
      drawRoundedRect(ctx, barX, by + badgeSize * 0.1, Math.max(3, baseUnit * 0.009), badgeSize * 0.8, 4);
      ctx.fill();

      // Chapter label + title aligned cleanly to the left of the badge
      ctx.textAlign = 'right';
      ctx.fillStyle = accent;
      ctx.font = `700 ${Math.round(baseUnit * 0.032)}px ${fontFamily}`;
      ctx.fillText('الفصل', barX - baseUnit * 0.025, centerY - titleSize * 0.52);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `900 ${titleSize}px ${fontFamily}`;
      ctx.shadowColor = 'rgba(0,0,0,0.8)';
      ctx.shadowBlur = baseUnit * 0.02;
      ctx.fillText(title, barX - baseUnit * 0.025, centerY + titleSize * 0.25);
    } else if (item.templateId === 'stamp-badge') {
      const stampP = easeOutBack(elapsed / 0.28);
      const scale = 1.65 - 0.65 * stampP;
      const word = item.text.trim() || 'مهم';
      const fontSize = Math.round(baseUnit * 0.115);
      ctx.font = `900 ${fontSize}px ${fontFamily}`;
      const tw = ctx.measureText(word).width;
      const padX = baseUnit * 0.06;
      const padY = baseUnit * 0.038;
      const cardW = Math.max(baseUnit * 0.34, tw + padX * 2);
      const cardH = fontSize + padY * 2;

      ctx.translate(w / 2, h * 0.48);
      ctx.rotate(-0.11);
      ctx.scale(scale, scale);

      ctx.shadowColor = 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = baseUnit * 0.04;
      ctx.fillStyle = accent;
      drawRoundedRect(ctx, -cardW / 2, -cardH / 2, cardW, cardH, baseUnit * 0.036);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.lineWidth = Math.max(2, baseUnit * 0.008);
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.stroke();

      ctx.fillStyle = onAccent;
      ctx.fillText(word, 0, 2);
    } else if (item.templateId === 'full-title-card') {
      // Full-screen stylized radial burst transition card
      ctx.fillStyle = 'rgba(7, 10, 14, 0.94)';
      ctx.fillRect(0, 0, w, h);

      const grad = ctx.createRadialGradient(w / 2, h / 2, baseUnit * 0.04, w / 2, h / 2, Math.max(w, h) * 0.65);
      grad.addColorStop(0, hexToRgba(accent, 0.32));
      grad.addColorStop(0.45, hexToRgba(accent, 0.09));
      grad.addColorStop(1, 'rgba(7,10,14,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Subtle animated radial light rays
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate(elapsed * 0.08);
      for (let i = 0; i < 10; i++) {
        ctx.rotate((Math.PI * 2) / 10);
        ctx.fillStyle = hexToRgba(accent, 0.045);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-baseUnit * 0.07, Math.max(w, h));
        ctx.lineTo(baseUnit * 0.07, Math.max(w, h));
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      const scale = 0.9 + 0.1 * easeOutBack(Math.min(1, elapsed / 0.45));
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(scale, scale);

      const mainSize = Math.round(baseUnit * 0.105);
      ctx.font = `900 ${mainSize}px ${fontFamily}`;
      ctx.fillStyle = '#FFFFFF';
      ctx.shadowColor = hexToRgba(accent, 0.5);
      ctx.shadowBlur = baseUnit * 0.035;
      ctx.fillText(item.text.trim(), 0, -mainSize * 0.25);

      if (item.subText?.trim()) {
        ctx.shadowBlur = 0;
        ctx.fillStyle = accent;
        ctx.font = `700 ${Math.round(baseUnit * 0.046)}px ${fontFamily}`;
        ctx.fillText(item.subText.trim(), 0, mainSize * 0.65);
      }
      ctx.restore();
    } else if (item.templateId === 'follow-button') {
      const handle = item.text.trim() || '@username';
      const btnText = `✓ ${item.subText?.trim() || 'متابع'}`;
      const pop = easeOutBack(Math.min(1, elapsed / 0.35));
      const pillH = baseUnit * 0.12;
      const centerY = h * 0.78;

      ctx.font = `700 ${Math.round(baseUnit * 0.038)}px ${fontFamily}`;
      const handleW = ctx.measureText(handle).width;
      ctx.font = `800 ${Math.round(baseUnit * 0.034)}px ${fontFamily}`;
      const btnW = Math.max(baseUnit * 0.17, ctx.measureText(btnText).width + baseUnit * 0.05);
      const avatarS = pillH * 0.74;
      const totalW = avatarS + handleW + btnW + baseUnit * 0.09;

      ctx.translate(w / 2, centerY);
      ctx.scale(pop, pop);

      // Dark outer glass pill
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = baseUnit * 0.03;
      ctx.fillStyle = 'rgba(15, 17, 24, 0.92)';
      drawRoundedRect(ctx, -totalW / 2, -pillH / 2, totalW, pillH, pillH / 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = Math.max(1.5, baseUnit * 0.004);
      ctx.strokeStyle = hexToRgba(accent, 0.6);
      ctx.stroke();

      // Avatar circle on right
      const avX = totalW / 2 - pillH * 0.14 - avatarS / 2;
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(avX, 0, avatarS / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = onAccent;
      ctx.font = `900 ${Math.round(avatarS * 0.48)}px ${fontFamily}`;
      ctx.fillText('👤', avX, 1);

      // Handle text in center
      ctx.direction = 'ltr';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 ${Math.round(baseUnit * 0.038)}px ${fontFamily}`;
      const btnLeft = -totalW / 2 + pillH * 0.14;
      const handleCenterX = (btnLeft + btnW + (avX - avatarS / 2)) / 2;
      ctx.fillText(handle, handleCenterX, 1);

      // Follow button pill on left
      ctx.direction = 'rtl';
      const btnH = pillH * 0.7;
      ctx.fillStyle = accent;
      drawRoundedRect(ctx, btnLeft, -btnH / 2, btnW, btnH, btnH / 2);
      ctx.fill();
      ctx.fillStyle = onAccent;
      ctx.font = `800 ${Math.round(baseUnit * 0.033)}px ${fontFamily}`;
      ctx.fillText(btnText, btnLeft + btnW / 2, 1);
    } else if (item.templateId === 'number-counter') {
      const { prefix, target, suffix } = parseCounterParts(item.text);
      const countP = easeOutCubic(Math.min(1, elapsed / Math.min(1.5, item.duration * 0.6)));
      const currentVal = Number.isInteger(target)
        ? Math.round(target * countP)
        : (target * countP).toFixed(1);
      const display = `${prefix}${currentVal}${suffix}`;
      const bigSize = Math.round(baseUnit * 0.17);
      const centerY = h * 0.46 + (1 - enterP) * baseUnit * 0.03;

      ctx.direction = 'ltr';
      ctx.font = `900 ${bigSize}px ${fontFamily}`;
      ctx.fillStyle = accent;
      ctx.shadowColor = hexToRgba(accent, 0.45);
      ctx.shadowBlur = baseUnit * 0.04;
      ctx.fillText(display, w / 2, centerY);

      if (item.subText?.trim()) {
        ctx.direction = 'rtl';
        ctx.shadowColor = 'rgba(0,0,0,0.85)';
        ctx.shadowBlur = baseUnit * 0.02;
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `800 ${Math.round(baseUnit * 0.05)}px ${fontFamily}`;
        ctx.fillText(item.subText.trim(), w / 2, centerY + bigSize * 0.68);
      }
    } else if (item.templateId === 'check-list') {
      const lines = (item.extraLines && item.extraLines.length > 0
        ? item.extraLines
        : ['خطوة أولى', 'خطوة ثانية', 'خطوة ثالثة']
      ).slice(0, 4);
      const cardW = Math.min(w * 0.78, baseUnit * 0.78);
      const rowH = baseUnit * 0.088;
      const headerH = baseUnit * 0.09;
      const cardH = headerH + lines.length * rowH + baseUnit * 0.04;
      const x0 = w / 2 - cardW / 2;
      const y0 = h * 0.46 - cardH / 2 + (1 - enterP) * baseUnit * 0.03;

      ctx.fillStyle = 'rgba(15, 17, 24, 0.88)';
      drawRoundedRect(ctx, x0, y0, cardW, cardH, baseUnit * 0.03);
      ctx.fill();
      ctx.lineWidth = Math.max(1.5, baseUnit * 0.004);
      ctx.strokeStyle = hexToRgba(accent, 0.5);
      ctx.stroke();

      ctx.fillStyle = accent;
      ctx.font = `900 ${Math.round(baseUnit * 0.046)}px ${fontFamily}`;
      ctx.fillText(item.text.trim() || 'قائمة النقاط', w / 2, y0 + headerH * 0.56);

      ctx.textAlign = 'right';
      lines.forEach((ln, idx) => {
        const lineStart = idx * 0.35 + 0.1;
        const lp = easeOutCubic(Math.max(0, Math.min(1, (elapsed - lineStart) / 0.35)));
        if (lp <= 0.02) return;
        const ry = y0 + headerH + idx * rowH + rowH * 0.48;
        ctx.save();
        ctx.globalAlpha = alpha * lp;
        const dotR = baseUnit * 0.025;
        const dotX = x0 + cardW - baseUnit * 0.065;
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(dotX, ry, dotR, 0, Math.PI * 2);
        ctx.fill();

        ctx.textAlign = 'center';
        ctx.fillStyle = onAccent;
        ctx.font = `900 ${Math.round(baseUnit * 0.028)}px ${fontFamily}`;
        ctx.fillText('✓', dotX, ry + 1);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `700 ${Math.round(baseUnit * 0.04)}px ${fontFamily}`;
        ctx.fillText(ln, dotX - dotR - baseUnit * 0.028, ry + 1);
        ctx.restore();
      });
    } else if (item.templateId === 'chat-bubble') {
      const pop = easeOutBack(Math.min(1, elapsed / 0.34));
      const msg = item.text.trim();
      const maxBubbleW = Math.min(w * 0.78, baseUnit * 0.78);
      const fontSize = Math.round(baseUnit * 0.044);
      ctx.font = `700 ${fontSize}px ${fontFamily}`;
      const words = msg.split(/\s+/);
      const lines: string[] = [];
      let cur = '';
      for (const word of words) {
        const test = cur ? `${cur} ${word}` : word;
        if (ctx.measureText(test).width > maxBubbleW - baseUnit * 0.08 && cur) {
          lines.push(cur);
          cur = word;
        } else {
          cur = test;
        }
      }
      if (cur) lines.push(cur);

      const lineH = fontSize * 1.45;
      const bubbleW = Math.min(
        maxBubbleW,
        Math.max(baseUnit * 0.36, Math.max(...lines.map((l) => ctx.measureText(l).width)) + baseUnit * 0.09)
      );
      const bubbleH = lines.length * lineH + baseUnit * 0.068;

      ctx.translate(w / 2, h * 0.56);
      ctx.scale(pop, pop);

      ctx.shadowColor = 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = baseUnit * 0.03;
      ctx.fillStyle = 'rgba(20, 23, 32, 0.94)';
      drawRoundedRect(ctx, -bubbleW / 2, -bubbleH / 2, bubbleW, bubbleH, baseUnit * 0.035);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = Math.max(1.5, baseUnit * 0.005);
      ctx.strokeStyle = accent;
      ctx.stroke();

      // Tail triangle on bottom right
      ctx.fillStyle = 'rgba(20, 23, 32, 0.94)';
      ctx.beginPath();
      ctx.moveTo(bubbleW / 2 - baseUnit * 0.07, bubbleH / 2 - 2);
      ctx.lineTo(bubbleW / 2 - baseUnit * 0.02, bubbleH / 2 + baseUnit * 0.032);
      ctx.lineTo(bubbleW / 2 - baseUnit * 0.02, bubbleH / 2 - 2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      lines.forEach((l, i) => {
        const ly = -bubbleH / 2 + baseUnit * 0.042 + lineH * i + lineH * 0.4;
        ctx.fillText(l, 0, ly);
      });

      if (item.subText?.trim()) {
        ctx.fillStyle = accent;
        ctx.font = `700 ${Math.round(baseUnit * 0.025)}px ${fontFamily}`;
        ctx.textAlign = 'left';
        ctx.fillText(`✓✓ ${item.subText.trim()}`, -bubbleW / 2 + baseUnit * 0.03, bubbleH / 2 - baseUnit * 0.022);
      }
    }

    ctx.restore();
  }
}
