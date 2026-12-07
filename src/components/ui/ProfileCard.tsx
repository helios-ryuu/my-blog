"use client";

/* eslint-disable @next/next/no-img-element */
import React, { useEffect, useRef, useCallback, useMemo } from "react";
import Image from "next/image";

const DEFAULT_INNER_GRADIENT = "linear-gradient(145deg,#60496e8c 0%,#71C4FF44 100%)";

const ANIMATION_CONFIG = {
  DEVICE_BETA_OFFSET: 20,
} as const;

const clamp = (v: number, min = 0, max = 100): number => Math.min(Math.max(v, min), max);
const round = (v: number, precision = 3): number => parseFloat(v.toFixed(precision));

interface ProfileCardProps {
  avatarUrl?: string;
  iconUrl?: string;
  grainUrl?: string;
  innerGradient?: string;
  behindGlowEnabled?: boolean;
  behindGlowColor?: string;
  behindGlowSize?: string;
  className?: string;
  enableTilt?: boolean;
  enableMobileTilt?: boolean;
  mobileTiltSensitivity?: number;
  miniAvatarUrl?: string;
  name?: string;
  title?: string;
  handle?: string;
  status?: string;
  contactText?: string;
  showUserInfo?: boolean;
  onContactClick?: () => void;
}

interface TiltEngine {
  setImmediate: (x: number, y: number) => void;
  setCenterIfIdle: () => void;
  setTarget: (x: number, y: number) => void;
  toCenter: () => void;
  getCurrent: () => { x: number; y: number; tx: number; ty: number };
  cancel: () => void;
}

const ProfileCardComponent: React.FC<ProfileCardProps> = ({
  avatarUrl = "/assets/profile/avatar.png",
  innerGradient,
  behindGlowEnabled = true,
  behindGlowColor,
  behindGlowSize,
  className = "",
  enableTilt = true,
  enableMobileTilt = false,
  mobileTiltSensitivity = 5,
  miniAvatarUrl,
  name = "Helios",
  title = "DevOps Engineer",
  handle = "helios-ryuu",
  status = "Online",
  contactText = "Contact Me",
  showUserInfo = true,
  onContactClick,
}) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const tiltRef = useRef<HTMLDivElement>(null);
  const isHoveredRef = useRef(false);
  const scrollPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const rectRef = useRef<{ left: number; top: number; width: number; height: number }>({
    left: 0,
    top: 0,
    width: 360,
    height: 500,
  });

  const measureShell = useCallback((): { left: number; top: number; width: number; height: number } => {
    const shell = shellRef.current;
    if (!shell) return rectRef.current;
    const r = shell.getBoundingClientRect();
    const measured = {
      left: r.left,
      top: r.top,
      width: Math.max(1, r.width),
      height: Math.max(1, r.height),
    };
    rectRef.current = measured;
    return measured;
  }, []);

  const tiltEngine = useMemo<TiltEngine | null>(() => {
    if (!enableTilt) return null;

    let rafId: number | null = null;
    let running = false;
    let lastTs = 0;

    let currentX = 0;
    let currentY = 0;
    let targetX = 0;
    let targetY = 0;

    const DEFAULT_TAU = 0.12;

    const setVarsFromXY = (x: number, y: number): void => {
      const wrap = wrapRef.current;
      if (!wrap) return;

      const { width, height } = rectRef.current;

      const percentX = clamp((100 / width) * x);
      const percentY = clamp((100 / height) * y);

      const centerX = percentX - 50;
      const centerY = percentY - 50;

      const properties: Record<string, string> = {
        "--pointer-x": `${percentX}%`,
        "--pointer-y": `${percentY}%`,
        "--pointer-from-center": `${clamp(Math.hypot(percentY - 50, percentX - 50) / 50, 0, 1)}`,
        "--pointer-from-top": `${percentY / 100}`,
        "--pointer-from-left": `${percentX / 100}`,
        "--rotate-x": `${round(-(centerX / 7))}deg`,
        "--rotate-y": `${round(centerY / 7)}deg`,
      };

      for (const [k, v] of Object.entries(properties)) wrap.style.setProperty(k, v);
    };

    const step = (ts: number): void => {
      if (!running) return;
      if (lastTs === 0) lastTs = ts;
      const dt = (ts - lastTs) / 1000;
      lastTs = ts;

      const k = 1 - Math.exp(-dt / DEFAULT_TAU);

      currentX += (targetX - currentX) * k;
      currentY += (targetY - currentY) * k;

      setVarsFromXY(currentX, currentY);

      const stillFar = Math.abs(targetX - currentX) > 0.05 || Math.abs(targetY - currentY) > 0.05;

      if (stillFar) {
        rafId = requestAnimationFrame(step);
      } else {
        running = false;
        lastTs = 0;
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        if (!isHoveredRef.current) {
          const wrap = wrapRef.current;
          if (wrap) {
            wrap.style.setProperty("--rotate-x", "0deg");
            wrap.style.setProperty("--rotate-y", "0deg");
          }
          if (tiltRef.current) {
            tiltRef.current.style.transform = "none";
          }
        }
      }
    };

    const start = (): void => {
      if (running) return;
      running = true;
      lastTs = 0;
      rafId = requestAnimationFrame(step);
    };

    const setTarget = (x: number, y: number): void => {
      targetX = x;
      targetY = y;
      start();
    };

    return {
      setImmediate(x: number, y: number): void {
        currentX = x;
        currentY = y;
        targetX = x;
        targetY = y;
        setVarsFromXY(currentX, currentY);
      },
      setCenterIfIdle(): void {
        if (running) return;
        const { width, height } = rectRef.current;
        currentX = width / 2;
        currentY = height / 2;
        targetX = currentX;
        targetY = currentY;
        setVarsFromXY(currentX, currentY);
      },
      setTarget,
      toCenter(): void {
        const { width, height } = rectRef.current;
        setTarget(width / 2, height / 2);
      },
      getCurrent(): { x: number; y: number; tx: number; ty: number } {
        return { x: currentX, y: currentY, tx: targetX, ty: targetY };
      },
      cancel(): void {
        if (rafId) cancelAnimationFrame(rafId);
        rafId = null;
        running = false;
        lastTs = 0;
      },
    };
  }, [enableTilt]);

  const getOffsets = useCallback((evt: PointerEvent): { x: number; y: number } => {
    const r = rectRef.current;
    return { x: evt.clientX - r.left, y: evt.clientY - r.top };
  }, []);

  const handlePointerMove = useCallback(
    (event: PointerEvent): void => {
      if (!tiltEngine) return;
      if (!enableMobileTilt && event.pointerType !== "mouse") return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      if (window.scrollY !== scrollPosRef.current.y || window.scrollX !== scrollPosRef.current.x) {
        measureShell();
        scrollPosRef.current = { x: window.scrollX, y: window.scrollY };
      }
      const { x, y } = getOffsets(event);
      tiltEngine.setTarget(x, y);
    },
    [enableMobileTilt, getOffsets, measureShell, tiltEngine]
  );

  const handlePointerEnter = useCallback(
    (event: PointerEvent): void => {
      if (!tiltEngine) return;
      if (!enableMobileTilt && event.pointerType !== "mouse") return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      measureShell();
      scrollPosRef.current = { x: window.scrollX, y: window.scrollY };
      tiltEngine.setCenterIfIdle();
      isHoveredRef.current = true;
      wrapRef.current?.style.setProperty("--card-opacity", "1");
      if (tiltRef.current) {
        tiltRef.current.style.transform = "rotateX(var(--rotate-y)) rotateY(var(--rotate-x))";
      }

      const { x, y } = getOffsets(event);
      tiltEngine.setTarget(x, y);
    },
    [enableMobileTilt, getOffsets, measureShell, tiltEngine]
  );

  const handlePointerLeave = useCallback(
    (event: PointerEvent): void => {
      if (!tiltEngine) return;
      if (!enableMobileTilt && event.pointerType !== "mouse") return;

      isHoveredRef.current = false;
      wrapRef.current?.style.setProperty("--card-opacity", "0");
      tiltEngine.toCenter();
    },
    [enableMobileTilt, tiltEngine]
  );

  const handleDeviceOrientation = useCallback(
    (event: DeviceOrientationEvent): void => {
      if (!tiltEngine) return;

      const { beta, gamma } = event;
      if (beta == null || gamma == null) return;

      const { width, height } = rectRef.current;
      const centerX = width / 2;
      const centerY = height / 2;
      const x = clamp(centerX + gamma * mobileTiltSensitivity, 0, width);
      const y = clamp(
        centerY + (beta - ANIMATION_CONFIG.DEVICE_BETA_OFFSET) * mobileTiltSensitivity,
        0,
        height
      );

      if (tiltRef.current) {
        tiltRef.current.style.transform = "rotateX(var(--rotate-y)) rotateY(var(--rotate-x))";
      }
      tiltEngine.setTarget(x, y);
    },
    [tiltEngine, mobileTiltSensitivity]
  );

  useEffect(() => {
    if (!enableTilt || !tiltEngine) return;

    const shell = shellRef.current;
    if (!shell) return;

    const ro = new ResizeObserver(() => {
      measureShell();
    });
    ro.observe(shell);
    const measured = measureShell();
    tiltEngine.setImmediate(measured.width / 2, measured.height / 2);

    const pointerMoveHandler = handlePointerMove as EventListener;
    const pointerEnterHandler = handlePointerEnter as EventListener;
    const pointerLeaveHandler = handlePointerLeave as EventListener;
    const deviceOrientationHandler = handleDeviceOrientation as EventListener;

    shell.addEventListener("pointerenter", pointerEnterHandler);
    shell.addEventListener("pointermove", pointerMoveHandler);
    shell.addEventListener("pointerleave", pointerLeaveHandler);

    const handleClick = (): void => {
      if (!enableMobileTilt || typeof window === "undefined" || window.location.protocol !== "https:") return;
      const anyMotion = window.DeviceMotionEvent as typeof DeviceMotionEvent & {
        requestPermission?: () => Promise<string>;
      };
      if (anyMotion && typeof anyMotion.requestPermission === "function") {
        anyMotion
          .requestPermission()
          .then((state: string) => {
            if (state === "granted") {
              window.addEventListener("deviceorientation", deviceOrientationHandler);
            }
          })
          .catch(console.error);
      } else {
        window.addEventListener("deviceorientation", deviceOrientationHandler);
      }
    };
    shell.addEventListener("click", handleClick);

    const wrapEl = wrapRef.current;
    const tiltEl = tiltRef.current;
    return () => {
      isHoveredRef.current = false;
      ro.disconnect();
      shell.removeEventListener("pointerenter", pointerEnterHandler);
      shell.removeEventListener("pointermove", pointerMoveHandler);
      shell.removeEventListener("pointerleave", pointerLeaveHandler);
      shell.removeEventListener("click", handleClick);
      window.removeEventListener("deviceorientation", deviceOrientationHandler);
      tiltEngine.cancel();
      wrapEl?.style.setProperty("--card-opacity", "0");
      if (tiltEl) tiltEl.style.transform = "none";
    };
  }, [
    enableTilt,
    enableMobileTilt,
    measureShell,
    tiltEngine,
    handlePointerMove,
    handlePointerEnter,
    handlePointerLeave,
    handleDeviceOrientation,
  ]);

  const cardRadius = "30px";

  const cardStyle = useMemo(
    () => ({
      "--inner-gradient": innerGradient ?? DEFAULT_INNER_GRADIENT,
      "--behind-glow-color": behindGlowColor ?? "rgba(125, 190, 255, 0.67)",
      "--behind-glow-size": behindGlowSize ?? "50%",
      "--pointer-x": "50%",
      "--pointer-y": "50%",
      "--pointer-from-center": "0",
      "--pointer-from-top": "0.5",
      "--pointer-from-left": "0.5",
      "--card-opacity": "0",
      "--rotate-x": "0deg",
      "--rotate-y": "0deg",
      "--card-radius": cardRadius,
    }),
    [innerGradient, behindGlowColor, behindGlowSize, cardRadius]
  );

  const handleContactClick = useCallback((): void => {
    onContactClick?.();
  }, [onContactClick]);

  const shineStyle = useMemo<React.CSSProperties>(
    () => ({
      opacity: "var(--card-opacity)",
      transition: "opacity 260ms ease-out",
      overflow: "hidden",
      zIndex: 1,
      backgroundImage: `radial-gradient(
        circle 280px at var(--pointer-x) var(--pointer-y),
        rgba(139, 128, 249, 0.34) 0%,
        rgba(113, 196, 255, 0.16) 42%,
        transparent 74%
      )`.replace(/\s+/g, " "),
      gridArea: "1 / -1",
      borderRadius: cardRadius,
      pointerEvents: "none",
    }),
    [cardRadius]
  );

  const glareStyle = useMemo<React.CSSProperties>(
    () => ({
      overflow: "hidden",
      backgroundImage: `
        radial-gradient(
          circle 220px at var(--pointer-x) var(--pointer-y),
          rgba(255, 255, 255, 0.14) 0%,
          rgba(190, 210, 255, 0.05) 38%,
          transparent 72%
        ),
        linear-gradient(
          115deg,
          transparent calc(var(--pointer-from-left) * 60% - 8%),
          rgba(255, 255, 255, 0.07) calc(var(--pointer-from-left) * 60% + 14%),
          rgba(165, 210, 255, 0.10) calc(var(--pointer-from-left) * 60% + 20%),
          rgba(255, 255, 255, 0.05) calc(var(--pointer-from-left) * 60% + 26%),
          transparent calc(var(--pointer-from-left) * 60% + 44%)
        )
      `.replace(/\s+/g, " "),
      opacity: "var(--card-opacity)",
      transition: "opacity 260ms ease-out",
      zIndex: 3,
      gridArea: "1 / -1",
      borderRadius: cardRadius,
      pointerEvents: "none",
    }),
    [cardRadius]
  );

  const rimStyle = useMemo<React.CSSProperties>(
    () => ({
      padding: "1.5px",
      borderRadius: cardRadius,
      background: `radial-gradient(
        circle 240px at var(--pointer-x) var(--pointer-y),
        rgba(255, 255, 255, 0.55) 0%,
        rgba(165, 180, 252, 0.32) 38%,
        rgba(113, 196, 255, 0.10) 68%,
        transparent 100%
      )`.replace(/\s+/g, " "),
      WebkitMask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
      WebkitMaskComposite: "xor",
      mask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
      maskComposite: "exclude",
      opacity: "var(--card-opacity)",
      transition: "opacity 260ms ease-out",
      zIndex: 25,
      gridArea: "1 / -1",
      pointerEvents: "none",
    }),
    [cardRadius]
  );

  return (
    <div
      ref={wrapRef}
      className={`relative w-full max-w-[360px] sm:max-w-[380px] ${enableMobileTilt ? "touch-none" : ""} ${className}`.trim()}
      style={{ perspective: "1000px", ...cardStyle } as React.CSSProperties}
    >
      <div ref={shellRef} className="relative z-[1] group w-full">
        <div ref={tiltRef} className="relative w-full" style={{ transform: "none" }}>
          {behindGlowEnabled && (
            <div
              className="hidden md:block absolute inset-0 z-0 pointer-events-none transition-opacity duration-300 ease-out"
              style={{
                borderRadius: cardRadius,
                boxShadow:
                  "0 0 36px -4px color-mix(in srgb, var(--behind-glow-color) 42%, transparent), 0 0 72px -12px rgba(139, 128, 249, 0.28)",
                opacity: "var(--card-opacity)",
              }}
            />
          )}
          {behindGlowEnabled && (
            <div
              className="hidden md:block absolute z-0 pointer-events-none transition-opacity duration-300 ease-out"
              style={{
                inset: "-96px",
                background: `radial-gradient(
                  circle 92px at calc(96px + (100% - 192px) * var(--pointer-from-left)) calc(96px + (100% - 192px) * var(--pointer-from-top)),
                  color-mix(in srgb, var(--behind-glow-color) 32%, transparent) 0%,
                  color-mix(in srgb, var(--behind-glow-color) 13%, transparent) 40%,
                  color-mix(in srgb, var(--behind-glow-color) 3%, transparent) 72%,
                  transparent 100%
                )`.replace(/\s+/g, " "),
                opacity: "var(--card-opacity)",
              }}
            />
          )}
          <section
            className="grid relative z-[1] overflow-hidden w-full aspect-[0.718] max-h-[540px]"
            style={{
              borderRadius: cardRadius,
              border: "1px solid rgba(255, 255, 255, 0.1)",
              boxShadow: "0 20px 44px -12px rgba(0, 0, 0, 0.75)",
              backgroundColor: "rgba(0, 0, 0, 0.9)",
            }}
          >
          <div
            className="absolute inset-0"
            style={{
              backgroundImage: "var(--inner-gradient)",
              backgroundColor: "rgba(0, 0, 0, 0.9)",
              borderRadius: cardRadius,
              display: "grid",
              gridArea: "1 / -1",
            }}
          >
            {/* Ambient hover sheen behind portrait */}
            <div style={shineStyle} />

            {/* Avatar content */}
            <div
              className="overflow-hidden relative z-[2]"
              style={{
                gridArea: "1 / -1",
                borderRadius: cardRadius,
                pointerEvents: "none",
              }}
            >
              <img
                className="w-full absolute left-0 bottom-[-1px] block"
                src={avatarUrl}
                alt={`${name || "User"} avatar`}
                loading="eager"
                style={{
                  borderRadius: cardRadius,
                }}
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  target.style.display = "none";
                }}
              />
            </div>

            {/* Subtle specular glare above portrait */}
            <div style={glareStyle} />

            {/* Details content */}
            <div
              className="max-h-full overflow-hidden text-center relative z-[5]"
              style={{
                gridArea: "1 / -1",
                borderRadius: cardRadius,
                pointerEvents: "none",
              }}
            >
              <div className="w-full absolute flex flex-col px-4" style={{ top: "2.6em", display: "flex", gridArea: "auto" }}>
                <h3
                  className="font-semibold m-0"
                  style={{
                    fontSize: "clamp(2rem, 6vw, 3rem)",
                    backgroundImage: "linear-gradient(to bottom, #fff, #8c8ce0)",
                    WebkitTextFillColor: "transparent",
                    backgroundClip: "text",
                    WebkitBackgroundClip: "text",
                    display: "block",
                    pointerEvents: "auto",
                  }}
                >
                  {name}
                </h3>
                <p
                  className="font-semibold whitespace-nowrap mx-auto w-min"
                  style={{
                    position: "relative",
                    top: "-8px",
                    fontSize: "15px",
                    margin: "0 auto",
                    backgroundImage: "linear-gradient(to bottom, #fff, #7a7ad8)",
                    WebkitTextFillColor: "transparent",
                    backgroundClip: "text",
                    WebkitBackgroundClip: "text",
                    display: "block",
                    pointerEvents: "auto",
                  }}
                >
                  {title}
                </p>
              </div>
            </div>

            {/* User Info & Contact Action Bar */}
            {showUserInfo && (
              <div
                className="absolute bottom-3 left-3 right-3 sm:bottom-5 sm:left-5 sm:right-5 z-20 flex items-center justify-between gap-2 border border-white/20 pointer-events-auto overflow-hidden px-3 py-2.5 sm:px-3.5 sm:py-3 rounded-2xl"
                style={{
                  background: "linear-gradient(135deg, rgba(14, 17, 30, 0.92) 0%, rgba(10, 12, 22, 0.88) 100%)",
                  boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 12px 24px rgba(0, 0, 0, 0.42)",
                  transform: "translateZ(0)",
                }}
              >
                <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                  <div className="relative h-10 w-10 sm:h-11 sm:w-11 shrink-0 overflow-hidden rounded-full border border-white/20">
                    <Image
                      src={miniAvatarUrl || avatarUrl}
                      alt={`${name || "User"} mini avatar`}
                      width={44}
                      height={44}
                      className="h-full w-full rounded-full object-cover"
                    />
                  </div>
                  <div className="flex min-w-0 flex-col items-start gap-1">
                    <div className="max-w-full truncate text-xs sm:text-sm font-semibold text-white leading-none">
                      @{handle}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-white/80 leading-none">
                      <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
                      <span className="truncate">{status}</span>
                    </div>
                  </div>
                </div>
                <button
                  className="shrink-0 whitespace-nowrap border border-white/20 rounded-lg px-3 py-2 sm:px-4 sm:py-2.5 text-xs font-semibold text-white bg-white/10 hover:bg-white/20 hover:border-white/40 cursor-pointer transition-colors shadow-sm"
                  onClick={handleContactClick}
                  type="button"
                  aria-label={`${contactText} (@${handle})`}
                >
                  {contactText}
                </button>
              </div>
            )}
            {/* Metallic edge rim highlight */}
            <div style={rimStyle} />
          </div>
        </section>
        </div>
      </div>
    </div>
  );
};

const ProfileCard = React.memo(ProfileCardComponent);
export default ProfileCard;

