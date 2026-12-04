'use client';

import { useTheme } from 'next-themes';
import { useSiteSettings } from '@/contexts/SiteSettingsContext';
import { useMounted } from '@/hooks';
import WebThreads from './WebThreads';
import { useEffect, useState, useRef } from 'react';

interface HomeBackgroundProps {
  className?: string;
}

export default function HomeBackground({ className = '' }: HomeBackgroundProps) {
  const { accentColor } = useSiteSettings();
  const { resolvedTheme } = useTheme();
  const mounted = useMounted();
  const [isMobile, setIsMobile] = useState(true);
  const rafRef = useRef<number>(0);
  const targetRef = useRef({ x: -1000, y: -1000, visible: false });
  const currPos = useRef({ x: -1000, y: -1000 });
  const spotlightRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth < 768 || window.matchMedia('(pointer: coarse)').matches;
      setIsMobile(mobile);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile, { passive: true });

    return () => {
      window.removeEventListener('resize', checkMobile);
    };
  }, []);

  useEffect(() => {
    if (isMobile) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

    const animate = () => {
      rafRef.current = 0;
      if (!targetRef.current.visible) {
        if (spotlightRef.current && spotlightRef.current.style.opacity !== '0') {
          spotlightRef.current.style.opacity = '0';
        }
        return;
      }

      currPos.current.x = currPos.current.x < 0 ? targetRef.current.x : lerp(currPos.current.x, targetRef.current.x, 0.14);
      currPos.current.y = currPos.current.y < 0 ? targetRef.current.y : lerp(currPos.current.y, targetRef.current.y, 0.14);
      if (spotlightRef.current) {
        if (spotlightRef.current.style.opacity !== '1') {
          spotlightRef.current.style.opacity = '1';
        }
        spotlightRef.current.style.background = `radial-gradient(300px circle at ${currPos.current.x}px ${currPos.current.y}px, color-mix(in srgb, ${accentColor || '#ff6b2b'} ${resolvedTheme === 'light' ? '6%' : '10%'}, transparent), transparent 70%)`;
      }

      const settled =
        Math.abs(targetRef.current.x - currPos.current.x) < 0.5 &&
        Math.abs(targetRef.current.y - currPos.current.y) < 0.5;
      if (!settled) {
        rafRef.current = requestAnimationFrame(animate);
      }
    };

    const scheduleFrame = () => {
      if (!rafRef.current) {
        rafRef.current = requestAnimationFrame(animate);
      }
    };

    const handleMouseMove = (e: MouseEvent) => {
      targetRef.current = { x: e.clientX, y: e.clientY, visible: true };
      scheduleFrame();
    };

    const handleMouseLeave = () => {
      targetRef.current.visible = false;
      scheduleFrame();
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    document.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseleave', handleMouseLeave);
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
    };
  }, [isMobile, accentColor, resolvedTheme]);

  const isLight = mounted && resolvedTheme === 'light';
  const effectiveAccent = accentColor || '#ff6b2b';

  if (!mounted) {
    return (
      <div
        className={`pointer-events-none absolute inset-0 z-0 overflow-hidden ${className}`}
        style={{
          background: isLight
            ? `radial-gradient(ellipse at 50% 15%, color-mix(in srgb, ${effectiveAccent} 8%, transparent), transparent 70%), #fbfbfb`
            : `radial-gradient(ellipse at 50% 15%, color-mix(in srgb, ${effectiveAccent} 12%, transparent), transparent 70%), #0a0a0a`,
        }}
      />
    );
  }

  return (
    <div className={`pointer-events-none absolute inset-0 z-0 overflow-hidden ${className}`}>
      {/* WebGL Threads background with interactive cursor lighting */}
      <WebThreads
        color1={effectiveAccent}
        color2={effectiveAccent}
        color3="#ffffff"
        speed={isMobile ? 0.1 : 0.17}
        threadCount={6}
        frequency={isMobile ? 2.5 : 4.5}
        spread={isMobile ? 0.05 : 0.16}
        taper={isMobile ? 0.25 : 1.0}
        position={isMobile ? 0.48 : 0.509}
        fanMode={isMobile ? 'parallel' : 'center'}
        glow={isMobile ? 0.018 : 0.022}
        falloff={isMobile ? 0.75 : 0.65}
        thickness={isMobile ? 0.65 : 0.82}
        brightness={isLight ? (isMobile ? 0.30 : 0.38) : (isMobile ? 0.35 : 0.52)}
        opacity={isLight ? (isMobile ? 0.45 : 0.7) : (isMobile ? 0.52 : 0.85)}
        mirror={!isMobile}
        shimmer={false}
        grain={true}
        grainIntensity={0.04}
        mouseInteraction={!isMobile}
        mouseStrength={0.15}
        lightMode={isLight}
        backgroundColor={isLight ? '#fbfbfb' : '#0a0a0a'}
      />

      {/* Subtle ambient glow on mobile (replaces desktop cursor spotlight) */}
      {isMobile ? (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(ellipse at 50% 22%, color-mix(in srgb, ${effectiveAccent} ${isLight ? '6%' : '10%'}, transparent), transparent 65%)`,
          }}
        />
      ) : (
        /* Interactive Cursor Light Spotlight (Subtle & Compact) */
        <div
          ref={spotlightRef}
          className="pointer-events-none absolute inset-0 transition-opacity duration-200 ease-out"
          style={{ opacity: 0 }}
        />
      )}
    </div>
  );
}

