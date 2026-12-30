import React, { useEffect, useState } from 'react';

interface SplashScreenProps {
  onDone?: () => void;
}

/**
 * Luxury dark & gold Splash Screen for Edit.Adel.
 * Fades out smoothly in ~0.85s so launch feels crisp and native.
 */
export function SplashScreen({ onDone }: SplashScreenProps) {
  const [phase, setPhase] = useState<'visible' | 'fading' | 'gone'>('visible');

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => setPhase('fading'), 650);
    const doneTimer = window.setTimeout(() => {
      setPhase('gone');
      onDone?.();
    }, 1050);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onDone]);

  if (phase === 'gone') return null;

  return (
    <div
      className={`fixed inset-0 z-[100] bg-[#090A0F] flex flex-col items-center justify-center gap-5 transition-opacity duration-400 ${
        phase === 'fading' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      aria-label="Edit.Adel"
    >
      {/* Subtle warm radial ambient aura */}
      <div
        className="w-64 h-64 rounded-full blur-3xl opacity-20 absolute pointer-events-none"
        style={{ background: 'radial-gradient(circle, #E2C275 0%, transparent 70%)' }}
      />

      {/* Official Edit.Adel Icon */}
      <div className="relative w-28 h-28 rounded-[28px] overflow-hidden border border-[#E2C275]/45 shadow-2xl shadow-black/80">
        <img
          src="/pwa-512x512.png"
          alt="Edit.Adel"
          className="w-full h-full object-cover"
        />
      </div>

      {/* Wordmark */}
      <div className="relative text-center space-y-1.5">
        <h1
          dir="ltr"
          className="text-3xl font-black tracking-tight text-white"
        >
          Edit<span className="text-[#E2C275]">.</span>Adel
        </h1>
        <p className="text-xs font-medium text-[#98A0B3]">
          محرّر الفيديو السينمائي الذكي
        </p>
      </div>

      {/* Minimal gold loading shimmer line */}
      <div className="relative w-28 h-1 rounded-full bg-white/[0.08] overflow-hidden mt-1">
        <div className="h-full w-1/2 rounded-full bg-gradient-to-r from-[#D4AF37] via-[#F6E2A5] to-[#E2C275] animate-pulse" />
      </div>
    </div>
  );
}
