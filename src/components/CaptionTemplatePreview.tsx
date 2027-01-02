import React from 'react';
import { CaptionStyleId } from '../types/editor';

interface CaptionTemplatePreviewProps {
  styleId: CaptionStyleId;
  accent?: string;
  isAr?: boolean;
  compact?: boolean;
}

/**
 * Crisp visual mini-preview matching all 12 EditFast-style Caption Templates
 * rendered in src/utils/canvasRenderer.ts.
 */
export function CaptionTemplatePreview({
  styleId,
  accent,
  isAr = true,
  compact = false,
}: CaptionTemplatePreviewProps) {
  const font = { fontFamily: '"Cairo", "IBM Plex Sans Arabic", sans-serif' };
  const textSz = compact ? 'text-[11px]' : 'text-[13px]';

  switch (styleId) {
    case 'word-pop': {
      const glow = accent || '#F59E0B';
      return (
        <div
          className="flex flex-col items-center justify-center leading-[0.95] gap-0.5"
          style={font}
        >
          <span
            className={`${compact ? 'text-[14px]' : 'text-[17px]'} font-black tracking-tight`}
            style={{
              color: glow,
              textShadow: `0 0 8px ${glow}CC, 0 0 16px ${glow}66, 0 2px 6px rgba(0,0,0,0.95)`,
            }}
          >
            {isAr ? 'مذهلة' : 'VIRAL'}
          </span>
          <span
            className={`${compact ? 'text-[8.5px]' : 'text-[10px]'} font-extrabold text-white`}
            style={{
              WebkitTextStroke: '1.5px #000000',
              paintOrder: 'stroke fill',
              textShadow: '0 1px 4px rgba(0,0,0,0.95)',
            }}
          >
            {isAr ? 'اللحظة الحاسمة الآن' : 'Make every frame pop'}
          </span>
        </div>
      );
    }
    case 'editorial-news': {
      return (
        <div
          className={`flex items-center justify-center gap-1.5 font-black ${compact ? 'text-[10.5px]' : 'text-[12px]'}`}
          dir="rtl"
          style={font}
        >
          <span
            className="font-black inline-block leading-none"
            style={{
              fontSize: compact ? '15px' : '18px',
              backgroundImage: 'linear-gradient(180deg, #60A5FA 0%, #1D4ED8 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              WebkitTextStroke: '0.8px #FFFFFF',
              filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.95)) drop-shadow(0 0 6px rgba(29,78,216,0.55))',
            }}
          >
            14
          </span>
          <span
            className="text-white"
            style={{
              WebkitTextStroke: '1px #000000',
              paintOrder: 'stroke fill',
              textShadow: '0 0 6px rgba(255,255,255,0.45), 0 1px 4px rgba(0,0,0,0.95)',
            }}
          >
            {isAr ? 'عاماً' : 'YEARS'}
          </span>
          <span
            className="font-black scale-[1.12] inline-block"
            style={{
              color: '#FF2D55',
              WebkitTextStroke: '1px #000000',
              paintOrder: 'stroke fill',
              textShadow: '0 0 9px rgba(255,45,85,0.68), 0 1px 4px rgba(0,0,0,0.95)',
            }}
          >
            {isAr ? 'غيّرت' : 'SHIFT'}
          </span>
        </div>
      );
    }
    case 'bold-pop': {
      const pill = accent || '#FACC15';
      return (
        <div className={`flex items-center gap-1 font-black ${textSz}`} style={font}>
          <span
            className="text-white"
            style={{ textShadow: '0 1px 3px #000, 0 0 2px #000' }}
          >
            {isAr ? 'شاهد' : 'Watch'}
          </span>
          <span
            className="px-1.5 py-0.5 rounded-md text-[#090A0F] scale-105"
            style={{ backgroundColor: pill, boxShadow: `0 0 10px ${pill}99` }}
          >
            {isAr ? 'ريلز' : 'Reels'}
          </span>
        </div>
      );
    }
    case 'neon-green': {
      const pill = accent || '#22C55E';
      return (
        <div className={`flex items-center gap-1 font-black ${textSz}`} style={font}>
          <span
            className="text-white"
            style={{ textShadow: '0 1px 3px #000' }}
          >
            {isAr ? 'نمو' : 'Grow'}
          </span>
          <span
            className="px-1.5 py-0.5 rounded-md text-white scale-105"
            style={{
              backgroundColor: pill,
              boxShadow: `0 0 10px ${pill}88`,
              WebkitTextStroke: '0.6px #090A0F',
              paintOrder: 'stroke fill',
            }}
          >
            {isAr ? 'سريع' : 'Fast'}
          </span>
        </div>
      );
    }
    case 'modern-pill':
      return (
        <span
          className={`px-2.5 py-1 rounded-full bg-black/80 text-white font-bold ${textSz}`}
          style={font}
        >
          {isAr ? 'كبسولة سوداء' : 'Black Pill'}
        </span>
      );
    case 'white-pill':
      return (
        <span
          className={`px-2.5 py-1 rounded-full bg-white text-[#090A0F] font-extrabold shadow-md ${textSz}`}
          style={font}
        >
          {isAr ? 'كبسولة بيضاء' : 'White Pill'}
        </span>
      );
    case 'neon-glow': {
      const glow = accent || '#A855F7';
      return (
        <span
          className={`font-black text-white ${textSz}`}
          style={{
            ...font,
            textShadow: `0 0 6px ${glow}, 0 0 14px ${glow}, 0 0 22px ${glow}`,
          }}
        >
          {isAr ? 'نيون بنفسجي' : 'Neon Glow'}
        </span>
      );
    }
    case 'luxury-gold':
      return (
        <span
          className={`font-black bg-gradient-to-b from-[#FFF5C8] via-[#E2C275] to-[#A67C2E] bg-clip-text text-transparent drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] ${textSz}`}
          style={font}
        >
          {isAr ? 'ذهبي فاخر' : 'Luxury Gold'}
        </span>
      );
    case 'breaking-red':
      return (
        <span
          className={`px-2.5 py-1 rounded-md bg-[#EF4444] text-white font-black shadow-[0_0_12px_rgba(239,68,68,0.5)] ${textSz}`}
          style={font}
        >
          {isAr ? 'خبر عاجل' : 'BREAKING'}
        </span>
      );
    case 'cyan-glow': {
      const glow = accent || '#0EA5E9';
      return (
        <span
          className={`px-2.5 py-0.5 rounded-lg font-black text-white border border-white/10 ${textSz}`}
          style={{
            ...font,
            backgroundColor: `${glow}40`,
            textShadow: `0 0 6px ${glow}, 0 0 14px ${glow}`,
            boxShadow: `0 0 14px ${glow}55`,
          }}
        >
          {isAr ? 'سماوي مضيء' : 'Cyan Glow'}
        </span>
      );
    }
    case 'cinema':
      return (
        <span
          className={`font-bold text-white ${textSz}`}
          style={{
            ...font,
            textShadow: '0 2px 10px rgba(0,0,0,0.95), 0 1px 4px rgba(0,0,0,0.85)',
          }}
        >
          {isAr ? 'سينمائي هادئ' : 'Cinema'}
        </span>
      );
    case 'bold-stroke':
      return (
        <span
          className={`font-black text-white ${compact ? 'text-[12px]' : 'text-[14px]'}`}
          style={{
            ...font,
            WebkitTextStroke: '3px #000000',
            paintOrder: 'stroke fill',
            textShadow: '0 2px 4px rgba(0,0,0,0.8)',
          }}
        >
          {isAr ? 'مخطط حاد' : 'Stroke'}
        </span>
      );
    case 'fire-gradient':
      return (
        <span
          className={`px-2.5 py-1 rounded-full bg-gradient-to-l from-[#EC4899] via-[#F43F5E] to-[#F97316] text-white font-black shadow-[0_0_12px_rgba(249,115,22,0.45)] ${textSz}`}
          style={font}
        >
          {isAr ? 'تدرج ناري' : 'Fire'}
        </span>
      );
    case 'frosted-glass':
      return (
        <span
          className={`px-2.5 py-1 rounded-full bg-white/20 backdrop-blur-md border border-white/60 text-white font-bold shadow ${textSz}`}
          style={font}
        >
          {isAr ? 'زجاج شفاف' : 'Glass'}
        </span>
      );
    default:
      return (
        <span className={`font-bold text-white ${textSz}`} style={font}>
          {isAr ? 'معاينة نص' : 'Preview'}
        </span>
      );
  }
}
