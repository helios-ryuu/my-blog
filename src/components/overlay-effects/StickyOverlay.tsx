"use client";

import { useEffect, useRef, useState } from "react";
import type { OverlayGlobalConfig, StickySpec } from "@/config/overlay-effects";
import { appendRevision, resolveSpriteSourceRect } from "@/components/overlay-effects/sprite-utils";

function computePlacementPosition(
    spec: StickySpec,
    containerW: number,
    containerH: number,
    boxW: number,
    boxH: number,
    scaleFactor: number,
): { left: number; top: number } {
    const { placement } = spec;
    if (placement.mode === "coordinates") {
        const x = placement.unit === "percent"
            ? (placement.x / 100) * containerW - boxW / 2
            : placement.x * scaleFactor;
        const y = placement.unit === "percent"
            ? (placement.y / 100) * containerH - boxH / 2
            : placement.y * scaleFactor;
        return { left: Math.round(x), top: Math.round(y) };
    }

    const ox = placement.offsetX * scaleFactor;
    const oy = placement.offsetY * scaleFactor;
    const centerX = (containerW - boxW) / 2;
    const centerY = (containerH - boxH) / 2;
    const rightX = containerW - boxW;
    const bottomY = containerH - boxH;

    switch (placement.anchor) {
        case "top-left":
            return { left: Math.round(ox), top: Math.round(oy) };
        case "top-center":
            return { left: Math.round(centerX + ox), top: Math.round(oy) };
        case "top-right":
            return { left: Math.round(rightX - ox), top: Math.round(oy) };
        case "right-center":
            return { left: Math.round(rightX - ox), top: Math.round(centerY + oy) };
        case "bottom-right":
            return { left: Math.round(rightX - ox), top: Math.round(bottomY - oy) };
        case "bottom-center":
            return { left: Math.round(centerX + ox), top: Math.round(bottomY - oy) };
        case "bottom-left":
            return { left: Math.round(ox), top: Math.round(bottomY - oy) };
        case "left-center":
            return { left: Math.round(ox), top: Math.round(centerY + oy) };
    }
}

export default function StickyOverlay({
    spec,
    global,
    mode = "viewport",
    assetRevision,
}: {
    spec: StickySpec;
    global: OverlayGlobalConfig;
    mode?: "viewport" | "contained";
    assetRevision?: number;
}) {
    const isContained = mode === "contained";
    const wrapperRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const assetImageRef = useRef<HTMLImageElement | null>(null);

    const [viewportMobile, setViewportMobile] = useState(false);
    const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>({ width: 1280, height: 720 });

    useEffect(() => {
        if (isContained) {
            const host = wrapperRef.current?.parentElement;
            if (!host) return;
            const sync = () => {
                setViewportSize({
                    width: Math.max(160, host.clientWidth || 640),
                    height: Math.max(90, host.clientHeight || 360),
                });
            };
            sync();
            if (typeof ResizeObserver === "undefined") return;
            const observer = new ResizeObserver(sync);
            observer.observe(host);
            return () => observer.disconnect();
        }

        const syncWindow = () => {
            setViewportMobile(window.innerWidth < global.mobileBreakpointPx);
            setViewportSize({ width: window.innerWidth, height: window.innerHeight });
        };
        syncWindow();
        window.addEventListener("resize", syncWindow);
        return () => window.removeEventListener("resize", syncWindow);
    }, [global.mobileBreakpointPx, isContained]);

    useEffect(() => {
        const targetUrl = spec.asset.url.trim();
        if (!targetUrl) {
            assetImageRef.current = null;
            return;
        }
        let cancelled = false;
        const img = new Image();
        img.decoding = "async";
        img.onload = () => {
            if (!cancelled && img.naturalWidth > 0 && img.naturalHeight > 0) {
                assetImageRef.current = img;
            }
        };
        img.onerror = () => {
            if (!cancelled) assetImageRef.current = null;
        };
        img.src = appendRevision(targetUrl, assetRevision);
        return () => {
            cancelled = true;
        };
    }, [assetRevision, spec.asset.url]);

    const disabledOnMobile = !isContained && viewportMobile && !spec.mobile.enabled;
    const scaleFactor = isContained
        ? Math.min(1, (viewportSize.height * 0.42) / Math.max(1, spec.appearance.sizePx))
        : viewportMobile
            ? spec.mobile.scale
            : 1;

    const frameAspect = spec.asset.frameWidth && spec.asset.frameHeight
        ? spec.asset.frameWidth / spec.asset.frameHeight
        : 1;
    const drawHeight = Math.max(16, Math.round(spec.appearance.sizePx * scaleFactor));
    const drawWidth = Math.max(16, Math.round(drawHeight * frameAspect));

    // Provide headroom around the asset so sway / pulse / float / spin never clip at canvas bounds
    const pad = Math.ceil(Math.max(drawWidth, drawHeight) * 0.35 + spec.animation.amplitude * scaleFactor + 8);
    const canvasWidth = drawWidth + pad * 2;
    const canvasHeight = drawHeight + pad * 2;

    const pos = computePlacementPosition(spec, viewportSize.width, viewportSize.height, drawWidth, drawHeight, scaleFactor);

    useEffect(() => {
        if (disabledOnMobile) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d", { alpha: true });
        if (!ctx) return;

        const dpr = Math.min(window.devicePixelRatio || 1, global.maxDpr);
        canvas.width = Math.max(1, Math.floor(canvasWidth * dpr));
        canvas.height = Math.max(1, Math.floor(canvasHeight * dpr));
        canvas.style.width = `${canvasWidth}px`;
        canvas.style.height = `${canvasHeight}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.imageSmoothingEnabled = !spec.asset.pixelated;

        let rafId = 0;
        let lastTime = performance.now();
        let elapsedSec = 0;
        let frameIndex = 0;
        let frameTimerMs = 0;
        let paused = !isContained && global.pauseWhenHidden && document.hidden;

        const frame = (now: number) => {
            if (paused) return;
            const dtMs = Math.min(50, Math.max(1, now - lastTime));
            lastTime = now;
            elapsedSec += dtMs / 1000;

            if (spec.asset.animation) {
                const interval = 1000 / Math.max(1, spec.asset.fps);
                frameTimerMs += dtMs;
                if (frameTimerMs >= interval) {
                    const steps = Math.floor(frameTimerMs / interval);
                    frameTimerMs -= steps * interval;
                    frameIndex += steps;
                }
            }

            ctx.clearRect(0, 0, canvasWidth, canvasHeight);
            ctx.imageSmoothingEnabled = !spec.asset.pixelated;

            const img = assetImageRef.current;
            if (img && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0) {
                const wave = Math.sin(elapsedSec * spec.animation.speed * Math.PI * 2);
                const amp = spec.animation.amplitude * scaleFactor;

                let offsetY = 0;
                let extraRotRad = 0;
                let extraScale = 1;
                let alpha = spec.appearance.opacity;

                switch (spec.animation.type) {
                    case "float":
                        offsetY = wave * amp;
                        break;
                    case "sway":
                        extraRotRad = (wave * Math.min(25, Math.max(1, amp)) * Math.PI) / 180;
                        break;
                    case "pulse":
                        extraScale = 1 + wave * Math.min(0.25, amp * 0.012);
                        break;
                    case "twinkle":
                        alpha = Math.max(0.1, spec.appearance.opacity * (0.68 + 0.32 * wave));
                        extraScale = 1 + wave * 0.05;
                        break;
                    case "spin":
                        extraRotRad = elapsedSec * spec.animation.speed * Math.PI * 0.5;
                        break;
                    case "none":
                        break;
                }

                const baseRotRad = (spec.appearance.rotationDeg * Math.PI) / 180;
                const flipScaleX = spec.appearance.flipX ? -1 : 1;

                ctx.save();
                ctx.globalAlpha = alpha;

                if (spec.animation.type === "sway") {
                    // Anchor sway gently around bottom center (ideal for trees, lamps, banners)
                    ctx.translate(canvasWidth / 2, pad + drawHeight);
                    ctx.rotate(baseRotRad + extraRotRad);
                    ctx.scale(flipScaleX * extraScale, extraScale);
                } else {
                    ctx.translate(canvasWidth / 2, canvasHeight / 2 + offsetY);
                    ctx.rotate(baseRotRad + extraRotRad);
                    ctx.scale(flipScaleX * extraScale, extraScale);
                }

                const destY = spec.animation.type === "sway" ? -drawHeight : -drawHeight / 2;

                if (spec.asset.animation && spec.asset.frameWidth && spec.asset.frameHeight) {
                    const fw = spec.asset.frameWidth;
                    const fh = spec.asset.frameHeight;
                    const { sx, sy } = resolveSpriteSourceRect(img, spec.asset.animation, fw, fh, frameIndex);
                    ctx.drawImage(img, sx, sy, fw, fh, -drawWidth / 2, destY, drawWidth, drawHeight);
                } else {
                    const imgAspect = img.naturalWidth / img.naturalHeight;
                    const fitH = drawHeight;
                    const fitW = fitH * imgAspect;
                    ctx.drawImage(img, -fitW / 2, destY, fitW, fitH);
                }
                ctx.restore();
            }

            rafId = requestAnimationFrame(frame);
        };

        const handleVisibilityChange = () => {
            if (isContained || !global.pauseWhenHidden) return;
            if (document.hidden) {
                paused = true;
                if (rafId) {
                    cancelAnimationFrame(rafId);
                    rafId = 0;
                }
            } else {
                paused = false;
                lastTime = performance.now();
                rafId = requestAnimationFrame(frame);
            }
        };

        document.addEventListener("visibilitychange", handleVisibilityChange);
        if (!paused) {
            rafId = requestAnimationFrame(frame);
        }

        return () => {
            document.removeEventListener("visibilitychange", handleVisibilityChange);
            if (rafId) cancelAnimationFrame(rafId);
        };
    }, [canvasHeight, canvasWidth, disabledOnMobile, drawHeight, drawWidth, global, isContained, pad, scaleFactor, spec]);

    if (disabledOnMobile) {
        return null;
    }

    return (
        <div
            ref={wrapperRef}
            style={{
                zIndex: spec.zIndex,
                left: pos.left - pad,
                top: pos.top - pad,
                width: canvasWidth,
                height: canvasHeight,
            }}
            className={isContained ? "pointer-events-none absolute select-none" : "pointer-events-none fixed select-none"}
        >
            <canvas
                ref={canvasRef}
                aria-hidden="true"
                style={{ imageRendering: spec.asset.pixelated ? "pixelated" : "auto" }}
                className="pointer-events-none block"
            />
        </div>
    );
}
