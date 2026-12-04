'use client';

import { useRef, useCallback, useEffect, useMemo, type ReactNode } from 'react';

interface BorderGlowProps {
  children?: ReactNode;
  className?: string;
  edgeSensitivity?: number;
  glowColor?: string;
  backgroundColor?: string;
  borderRadius?: number;
  glowRadius?: number;
  glowIntensity?: number;
  coneSpread?: number;
  animated?: boolean;
  colors?: string[];
  fillOpacity?: number;
}

function parseHSL(hslStr: string): { h: number; s: number; l: number } {
  const match = hslStr.match(/([\d.]+)\s*([\d.]+)%?\s*([\d.]+)%?/);
  if (!match) return { h: 40, s: 80, l: 80 };
  return { h: parseFloat(match[1]), s: parseFloat(match[2]), l: parseFloat(match[3]) };
}

function buildBoxShadow(glowColor: string, intensity: number): string {
  const { h, s, l } = parseHSL(glowColor);
  const base = `${h}deg ${s}% ${l}%`;
  const layers: [number, number, number, number, number, boolean][] = [
    [0, 0, 0, 1, 100, true], [0, 0, 1, 0, 60, true], [0, 0, 3, 0, 50, true],
    [0, 0, 6, 0, 40, true], [0, 0, 15, 0, 30, true], [0, 0, 25, 2, 20, true],
    [0, 0, 50, 2, 10, true],
    [0, 0, 1, 0, 60, false], [0, 0, 3, 0, 50, false], [0, 0, 6, 0, 40, false],
    [0, 0, 15, 0, 30, false], [0, 0, 25, 2, 20, false], [0, 0, 50, 2, 10, false],
  ];
  return layers.map(([x, y, blur, spread, alpha, inset]) => {
    const a = Math.min(alpha * intensity, 100);
    return `${inset ? 'inset ' : ''}${x}px ${y}px ${blur}px ${spread}px hsl(${base} / ${a}%)`;
  }).join(', ');
}

function easeOutCubic(x: number) { return 1 - Math.pow(1 - x, 3); }
function easeInCubic(x: number) { return x * x * x; }

interface AnimateOpts {
  start?: number; end?: number; duration?: number; delay?: number;
  ease?: (t: number) => number; onUpdate: (v: number) => void; onEnd?: () => void;
  timers: Set<ReturnType<typeof setTimeout>>;
  rafs: Set<number>;
}

function animateValue({ start = 0, end = 100, duration = 1000, delay = 0, ease = easeOutCubic, onUpdate, onEnd, timers, rafs }: AnimateOpts) {
  const t0 = performance.now() + delay;
  let rafId = 0;
  function tick() {
    rafs.delete(rafId);
    const elapsed = performance.now() - t0;
    const t = Math.min(Math.max(elapsed / duration, 0), 1);
    onUpdate(start + (end - start) * ease(t));
    if (t < 1) {
      rafId = requestAnimationFrame(tick);
      rafs.add(rafId);
    } else if (onEnd) {
      onEnd();
    }
  }
  const timerId = setTimeout(() => {
    timers.delete(timerId);
    rafId = requestAnimationFrame(tick);
    rafs.add(rafId);
  }, delay);
  timers.add(timerId);
}

const GRADIENT_POSITIONS = ['80% 55%', '69% 34%', '8% 6%', '41% 38%', '86% 85%', '82% 18%', '51% 4%'];
const COLOR_MAP = [0, 1, 2, 0, 1, 2, 1];

function buildMeshGradients(colors: string[]): string[] {
  const gradients: string[] = [];
  for (let i = 0; i < 7; i++) {
    const c = colors[Math.min(COLOR_MAP[i], colors.length - 1)];
    gradients.push(`radial-gradient(at ${GRADIENT_POSITIONS[i]}, ${c} 0px, transparent 50%)`);
  }
  gradients.push(`linear-gradient(${colors[0]} 0 100%)`);
  return gradients;
}

function isLightColor(color: string): boolean {
  if (!color) return false;
  if (color === 'white' || color === '#ffffff' || color === '#fff') return true;
  if (color === 'black' || color === '#000000' || color === '#000') return false;
  const value = color.trim().replace('#', '');
  if (!/^[\da-f]{3}([\da-f]{3})?$/i.test(value)) return false;
  const hex = value.length === 3 ? value.split('').map(char => char + char).join('') : value;
  const red = parseInt(hex.slice(0, 2), 16);
  const green = parseInt(hex.slice(2, 4), 16);
  const blue = parseInt(hex.slice(4, 6), 16);
  return red * 0.2126 + green * 0.7152 + blue * 0.0722 > 180;
}

const BorderGlow: React.FC<BorderGlowProps> = ({
  children,
  className = '',
  edgeSensitivity = 30,
  glowColor = '40 80 80',
  backgroundColor = '#120F17',
  borderRadius = 28,
  glowRadius = 40,
  glowIntensity = 1.0,
  coneSpread = 25,
  animated = false,
  colors = ['#fb923c', '#f97316', '#fbbf24'],
  fillOpacity = 0.5,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const borderLayerRef = useRef<HTMLDivElement>(null);
  const fillLayerRef = useRef<HTMLDivElement>(null);
  const outerGlowRef = useRef<HTMLSpanElement>(null);

  const stateRef = useRef({ isHovered: false, sweepActive: false, angle: 45, proximity: 0 });

  const syncVisuals = useCallback(() => {
    const { isHovered, sweepActive, angle, proximity } = stateRef.current;
    const isVisible = isHovered || sweepActive;
    const colorSensitivity = edgeSensitivity + 20;
    const borderOpacity = isVisible
      ? Math.max(0, (proximity * 100 - colorSensitivity) / (100 - colorSensitivity))
      : 0;
    const glowOpacity = isVisible
      ? Math.max(0, (proximity * 100 - edgeSensitivity) / (100 - edgeSensitivity))
      : 0;

    const angleDeg = `${angle.toFixed(3)}deg`;
    const transitionVal = isVisible ? 'opacity 0.25s ease-out' : 'opacity 0.75s ease-in-out';

    if (borderLayerRef.current) {
      const mask = `conic-gradient(from ${angleDeg} at center, black ${coneSpread}%, transparent ${coneSpread + 15}%, transparent ${100 - coneSpread - 15}%, black ${100 - coneSpread}%)`;
      borderLayerRef.current.style.opacity = String(borderOpacity);
      borderLayerRef.current.style.maskImage = mask;
      borderLayerRef.current.style.webkitMaskImage = mask;
      borderLayerRef.current.style.transition = transitionVal;
    }

    if (fillLayerRef.current) {
      const mask = [
        'linear-gradient(to bottom, black, black)',
        'radial-gradient(ellipse at 50% 50%, black 40%, transparent 65%)',
        'radial-gradient(ellipse at 66% 66%, black 5%, transparent 40%)',
        'radial-gradient(ellipse at 33% 33%, black 5%, transparent 40%)',
        'radial-gradient(ellipse at 66% 33%, black 5%, transparent 40%)',
        'radial-gradient(ellipse at 33% 66%, black 5%, transparent 40%)',
        `conic-gradient(from ${angleDeg} at center, transparent 5%, black 15%, black 85%, transparent 95%)`,
      ].join(', ');
      fillLayerRef.current.style.opacity = String(borderOpacity * fillOpacity);
      fillLayerRef.current.style.maskImage = mask;
      fillLayerRef.current.style.webkitMaskImage = mask;
      fillLayerRef.current.style.transition = transitionVal;
    }

    if (outerGlowRef.current) {
      const mask = `conic-gradient(from ${angleDeg} at center, black 2.5%, transparent 10%, transparent 90%, black 97.5%)`;
      outerGlowRef.current.style.opacity = String(glowOpacity);
      outerGlowRef.current.style.maskImage = mask;
      outerGlowRef.current.style.webkitMaskImage = mask;
      outerGlowRef.current.style.transition = transitionVal;
    }
  }, [coneSpread, edgeSensitivity, fillOpacity]);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const card = cardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const dx = x - cx;
    const dy = y - cy;
    const kx = dx !== 0 ? cx / Math.abs(dx) : Infinity;
    const ky = dy !== 0 ? cy / Math.abs(dy) : Infinity;
    stateRef.current.proximity = Math.min(Math.max(1 / Math.min(kx, ky), 0), 1);

    let degrees = dx === 0 && dy === 0 ? 0 : Math.atan2(dy, dx) * (180 / Math.PI) + 90;
    if (degrees < 0) degrees += 360;
    stateRef.current.angle = degrees;
    syncVisuals();
  }, [syncVisuals]);

  useEffect(() => {
    if (!animated) return;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const rafs = new Set<number>();
    const angleStart = 110;
    const angleEnd = 465;
    stateRef.current.sweepActive = true;
    stateRef.current.angle = angleStart;
    syncVisuals();

    animateValue({ timers, rafs, duration: 500, onUpdate: v => { stateRef.current.proximity = v / 100; syncVisuals(); } });
    animateValue({
      timers, rafs, ease: easeInCubic, duration: 1500, end: 50,
      onUpdate: v => { stateRef.current.angle = (angleEnd - angleStart) * (v / 100) + angleStart; syncVisuals(); },
    });
    animateValue({
      timers, rafs, ease: easeOutCubic, delay: 1500, duration: 2250, start: 50, end: 100,
      onUpdate: v => { stateRef.current.angle = (angleEnd - angleStart) * (v / 100) + angleStart; syncVisuals(); },
    });
    animateValue({
      timers, rafs, ease: easeInCubic, delay: 2500, duration: 1500, start: 100, end: 0,
      onUpdate: v => { stateRef.current.proximity = v / 100; syncVisuals(); },
      onEnd: () => { stateRef.current.sweepActive = false; syncVisuals(); },
    });

    return () => {
      timers.forEach(clearTimeout);
      rafs.forEach(cancelAnimationFrame);
      timers.clear();
      rafs.clear();
    };
  }, [animated, syncVisuals]);

  const meshGradients = useMemo(() => buildMeshGradients(colors), [colors]);
  const borderBg = useMemo(() => meshGradients.map(g => `${g} border-box`), [meshGradients]);
  const fillBg = useMemo(() => meshGradients.map(g => `${g} padding-box`), [meshGradients]);
  const boxShadowValue = useMemo(() => buildBoxShadow(glowColor, glowIntensity), [glowColor, glowIntensity]);
  const lightSurface = isLightColor(backgroundColor);

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerEnter={() => {
        stateRef.current.isHovered = true;
        syncVisuals();
      }}
      onPointerLeave={() => {
        stateRef.current.isHovered = false;
        syncVisuals();
      }}
      className={`relative grid isolate border ${className}`}
      style={{
        background: backgroundColor,
        borderColor: lightSurface ? 'rgb(24 24 27 / 12%)' : 'rgb(255 255 255 / 15%)',
        borderRadius: `${borderRadius}px`,
        transform: 'translate3d(0, 0, 0.01px)',
        boxShadow: lightSurface
          ? 'rgb(24 24 27 / 4%) 0 1px 2px, rgb(24 24 27 / 5%) 0 8px 24px'
          : 'rgba(0,0,0,0.1) 0 1px 2px, rgba(0,0,0,0.1) 0 2px 4px, rgba(0,0,0,0.1) 0 4px 8px, rgba(0,0,0,0.1) 0 8px 16px, rgba(0,0,0,0.1) 0 16px 32px, rgba(0,0,0,0.1) 0 32px 64px',
      }}
    >
      {/* mesh gradient border */}
      <div
        ref={borderLayerRef}
        className="absolute inset-0 rounded-[inherit] -z-[1] pointer-events-none"
        style={{
          border: '1px solid transparent',
          background: [
            `linear-gradient(${backgroundColor} 0 100%) padding-box`,
            'linear-gradient(rgb(255 255 255 / 0%) 0% 100%) border-box',
            ...borderBg,
          ].join(', '),
          opacity: 0,
        }}
      />

      {/* mesh gradient fill near edges */}
      <div
        ref={fillLayerRef}
        className="absolute inset-0 rounded-[inherit] -z-[1] pointer-events-none"
        style={{
          border: '1px solid transparent',
          background: fillBg.join(', '),
          maskComposite: 'subtract, add, add, add, add, add',
          WebkitMaskComposite: 'source-out, source-over, source-over, source-over, source-over, source-over',
          opacity: 0,
          mixBlendMode: lightSurface ? 'normal' : 'soft-light',
        } as React.CSSProperties}
      />

      {/* outer glow */}
      <span
        ref={outerGlowRef}
        className="absolute pointer-events-none z-[1] rounded-[inherit]"
        style={{
          inset: `${-glowRadius}px`,
          opacity: 0,
          mixBlendMode: lightSurface ? 'normal' : 'plus-lighter',
        } as React.CSSProperties}
      >
        <span
          className="absolute rounded-[inherit]"
          style={{
            inset: `${glowRadius}px`,
            boxShadow: boxShadowValue,
          }}
        />
      </span>

      <div className="flex flex-col relative z-[1] h-full w-full">
        {children}
      </div>
    </div>
  );
};

export default BorderGlow;
