import React, { useEffect, useRef, useState } from 'react';
import { Locale, ScopeMode, ScopeStats } from '../types/editor';
import { renderScopeCanvas } from '../utils/scopes';

interface ScopesPanelProps {
  sourceCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  renderTick: number;
  locale: Locale;
}

export function ScopesPanel({ sourceCanvasRef, renderTick, locale }: ScopesPanelProps) {
  const [mode, setMode] = useState<ScopeMode>('histogram');
  const scopeCanvasRef = useRef<HTMLCanvasElement>(null);
  const [stats, setStats] = useState<ScopeStats>({
    avgLuma: 0,
    minLuma: 0,
    maxLuma: 0,
    clippedShadowsPct: 0,
    clippedHighlightsPct: 0,
  });

  useEffect(() => {
    if (!scopeCanvasRef.current || !sourceCanvasRef.current) return;
    const nextStats = renderScopeCanvas(scopeCanvasRef.current, sourceCanvasRef.current, mode);
    setStats((prev) =>
      prev.avgLuma === nextStats.avgLuma &&
      prev.minLuma === nextStats.minLuma &&
      prev.maxLuma === nextStats.maxLuma &&
      prev.clippedShadowsPct === nextStats.clippedShadowsPct &&
      prev.clippedHighlightsPct === nextStats.clippedHighlightsPct
        ? prev
        : nextStats
    );
  }, [mode, renderTick, sourceCanvasRef]);

  const modes: { id: ScopeMode; labelAr: string; labelEn: string }[] = [
    { id: 'histogram', labelAr: 'التوزيع اللوني', labelEn: 'Histogram' },
    { id: 'waveform', labelAr: 'موجة الإضاءة', labelEn: 'Waveform' },
    { id: 'parade', labelAr: 'قنوات الألوان', labelEn: 'RGB Parade' },
  ];

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h3 className="text-sm font-semibold text-[#E6EDF3]">
          {locale === 'ar' ? 'قياسات لونية لحظية بعد التعديل' : 'Live Post-Grade Scopes'}
        </h3>
        <p className="text-xs text-[#8B949E] leading-relaxed">
          {locale === 'ar'
            ? 'تقرأ الإطار النهائي مباشرةً بعد تطبيق الألوان والـ LUT والكروما.'
            : 'Reads the final composited frame after LUTs, grading, and chroma key.'}
        </p>
      </div>

      <div className="flex items-center gap-1 p-1 rounded-md bg-[#0D1117] border border-[rgba(148,163,184,0.14)]">
        {modes.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMode(m.id)}
            className={`flex-1 py-1.5 px-2 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
              mode === m.id ? 'bg-[#212936] text-[#E6EDF3]' : 'text-[#8B949E] hover:text-[#E6EDF3]'
            }`}
          >
            {locale === 'ar' ? m.labelAr : m.labelEn}
          </button>
        ))}
      </div>

      <div className="rounded overflow-hidden border border-[rgba(148,163,184,0.18)] bg-[#0A0E13]">
        <canvas ref={scopeCanvasRef} width={320} height={170} className="w-full h-[170px] block" />
      </div>

      <div className="divide-y divide-[rgba(148,163,184,0.12)] border-t border-b border-[rgba(148,163,184,0.12)] text-xs">
        <div className="py-2 flex items-center justify-between">
          <span className="text-[#8B949E]">{locale === 'ar' ? 'متوسط السطوع' : 'Avg Luminance'}</span>
          <span className="font-mono tabular-nums text-[#E6EDF3]">{stats.avgLuma}%</span>
        </div>
        <div className="py-2 flex items-center justify-between">
          <span className="text-[#8B949E]">{locale === 'ar' ? 'النطاق الديناميكي' : 'Dynamic Range'}</span>
          <span className="font-mono tabular-nums text-[#E6EDF3]">
            {stats.minLuma}% — {stats.maxLuma}%
          </span>
        </div>
        <div className="py-2 flex items-center justify-between">
          <span className="text-[#8B949E]">{locale === 'ar' ? 'ظلال مقطوعة' : 'Clipped Shadows'}</span>
          <span className={`font-mono tabular-nums ${stats.clippedShadowsPct > 10 ? 'text-amber-400' : 'text-[#E6EDF3]'}`}>
            {stats.clippedShadowsPct}%
          </span>
        </div>
        <div className="py-2 flex items-center justify-between">
          <span className="text-[#8B949E]">{locale === 'ar' ? 'إضاءة عالية مقطوعة' : 'Clipped Highlights'}</span>
          <span className={`font-mono tabular-nums ${stats.clippedHighlightsPct > 8 ? 'text-rose-400' : 'text-[#E6EDF3]'}`}>
            {stats.clippedHighlightsPct}%
          </span>
        </div>
      </div>
    </div>
  );
}
