"use client";

import { useEffect, useRef } from "react";
import type { OverlayGlobalConfig, ParticleSpec } from "@/config/overlay-effects";
import { appendRevision } from "@/components/overlay-effects/sprite-utils";

interface LoadedAsset {
    img: HTMLImageElement;
    weight: number;
}

interface ParticleInstance {
    bx: number;
    by: number;
    vx: number;
    vy: number;
    px: number;
    py: number;
    size: number;
    opacity: number;
    phase: number;
    rotation: number;
    rotationSpeedRad: number;
    assetIndex: number;
}

function randomBetween(min: number, max: number): number {
    return min + Math.random() * Math.max(0, max - min);
}

function pickWeightedAssetIndex(assets: LoadedAsset[]): number {
    if (assets.length <= 1) return 0;
    const total = assets.reduce((sum, item) => sum + item.weight, 0);
    if (total <= 0) return 0;
    let roll = Math.random() * total;
    for (let i = 0; i < assets.length; i++) {
        roll -= assets[i].weight;
        if (roll <= 0) return i;
    }
    return 0;
}

export default function ParticleOverlay({
    spec,
    global,
    mode = "viewport",
    assetRevision,
}: {
    spec: ParticleSpec;
    global: OverlayGlobalConfig;
    mode?: "viewport" | "contained";
    assetRevision?: number;
}) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d", { alpha: true });
        if (!ctx) return;

        let cancelled = false;
        const loadedAssets: LoadedAsset[] = spec.assets.map((entry) => {
            const img = new Image();
            img.decoding = "async";
            img.src = appendRevision(entry.url, assetRevision);
            return { img, weight: entry.weight };
        });

        const isContained = mode === "contained";
        const previewScale = isContained ? 0.65 : 1;

        const measureContainer = (): { width: number; height: number } => {
            if (!isContained) {
                return { width: window.innerWidth, height: window.innerHeight };
            }
            const host = canvas.parentElement;
            return {
                width: Math.max(1, host?.clientWidth || 640),
                height: Math.max(1, host?.clientHeight || 360),
            };
        };

        let { width, height } = measureContainer();

        const computeActiveCount = (w: number): number => {
            if (!isContained && w < global.mobileBreakpointPx) {
                if (!spec.mobile.enabled) return 0;
                return Math.max(1, Math.round(spec.count * spec.mobile.countScale));
            }
            if (isContained) {
                return Math.max(6, Math.round(spec.count * 0.55));
            }
            return spec.count;
        };

        const createParticle = (initial: boolean): ParticleInstance => {
            const baseDeg = spec.motion.angleDeg;
            const spread = spec.motion.angleSpreadDeg;
            const angleDeg = baseDeg + randomBetween(-spread, spread);
            const angleRad = (angleDeg * Math.PI) / 180;
            const ux = Math.cos(angleRad);
            const uy = Math.sin(angleRad);
            const speed = randomBetween(spec.motion.speed[0], spec.motion.speed[1]) * (isContained ? 0.75 : 1);
            const size = randomBetween(spec.appearance.sizePx[0], spec.appearance.sizePx[1]) * previewScale;

            return {
                bx: initial ? Math.random() * width : -size,
                by: initial ? Math.random() * height : -size,
                vx: ux * speed,
                vy: uy * speed,
                px: -uy,
                py: ux,
                size,
                opacity: randomBetween(spec.appearance.opacity[0], spec.appearance.opacity[1]),
                phase: Math.random() * Math.PI * 2,
                rotation: Math.random() * Math.PI * 2,
                rotationSpeedRad: (randomBetween(spec.motion.rotationSpeed[0], spec.motion.rotationSpeed[1]) * Math.PI) / 180,
                assetIndex: pickWeightedAssetIndex(loadedAssets),
            };
        };

        let activeCount = computeActiveCount(width);
        let particles: ParticleInstance[] = Array.from({ length: activeCount }, () => createParticle(true));

        const syncSize = () => {
            const next = measureContainer();
            width = next.width;
            height = next.height;
            const dpr = Math.min(window.devicePixelRatio || 1, global.maxDpr);

            canvas.width = Math.max(1, Math.floor(width * dpr));
            canvas.height = Math.max(1, Math.floor(height * dpr));
            canvas.style.width = `${width}px`;
            canvas.style.height = `${height}px`;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.imageSmoothingEnabled = !spec.pixelated;

            const nextCount = computeActiveCount(width);
            if (nextCount > particles.length) {
                const extra = nextCount - particles.length;
                for (let i = 0; i < extra; i++) {
                    particles.push(createParticle(true));
                }
            } else if (nextCount < particles.length) {
                particles = particles.slice(0, nextCount);
            }
            activeCount = nextCount;
        };

        syncSize();

        let resizeObserver: ResizeObserver | null = null;
        if (isContained && canvas.parentElement && typeof ResizeObserver !== "undefined") {
            resizeObserver = new ResizeObserver(syncSize);
            resizeObserver.observe(canvas.parentElement);
        } else {
            window.addEventListener("resize", syncSize);
        }

        let rafId = 0;
        let lastTime = performance.now();
        let paused = !isContained && global.pauseWhenHidden && document.hidden;

        const frame = (now: number) => {
            if (cancelled || paused) return;
            const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
            lastTime = now;
            const timeSec = now / 1000;

            ctx.clearRect(0, 0, width, height);
            ctx.imageSmoothingEnabled = !spec.pixelated;

            if (activeCount > 0) {
                const swayAmp = spec.motion.swayAmplitude * previewScale;
                const swayFreq = spec.motion.swayFrequency;

                for (let i = 0; i < particles.length; i++) {
                    const p = particles[i];
                    p.bx += p.vx * dt;
                    p.by += p.vy * dt;
                    p.rotation += p.rotationSpeedRad * dt;

                    const margin = p.size + swayAmp + 16;

                    if (p.vx < 0 && p.bx < -margin) {
                        p.bx = width + margin;
                        p.by = Math.random() * height;
                    } else if (p.vx > 0 && p.bx > width + margin) {
                        p.bx = -margin;
                        p.by = Math.random() * height;
                    }

                    if (p.vy < 0 && p.by < -margin) {
                        p.by = height + margin;
                        p.bx = Math.random() * width;
                    } else if (p.vy > 0 && p.by > height + margin) {
                        p.by = -margin;
                        p.bx = Math.random() * width;
                    }

                    const asset = loadedAssets[p.assetIndex % loadedAssets.length]?.img;
                    if (!asset || !asset.complete || asset.naturalWidth === 0 || asset.naturalHeight === 0) {
                        continue;
                    }

                    const swayOffset = swayAmp > 0
                        ? Math.sin(timeSec * swayFreq * Math.PI * 2 + p.phase) * swayAmp
                        : 0;
                    const drawX = p.bx + p.px * swayOffset;
                    const drawY = p.by + p.py * swayOffset;

                    const aspect = asset.naturalWidth / asset.naturalHeight;
                    const drawW = aspect >= 1 ? p.size : p.size * aspect;
                    const drawH = aspect >= 1 ? p.size / aspect : p.size;

                    ctx.save();
                    ctx.globalAlpha = p.opacity;
                    ctx.translate(spec.pixelated ? Math.round(drawX) : drawX, spec.pixelated ? Math.round(drawY) : drawY);
                    if (p.rotationSpeedRad !== 0) {
                        ctx.rotate(p.rotation);
                    }
                    ctx.drawImage(asset, -drawW / 2, -drawH / 2, drawW, drawH);
                    ctx.restore();
                }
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
            cancelled = true;
            if (resizeObserver) resizeObserver.disconnect();
            else window.removeEventListener("resize", syncSize);
            document.removeEventListener("visibilitychange", handleVisibilityChange);
            if (rafId) cancelAnimationFrame(rafId);
        };
    }, [assetRevision, global, mode, spec]);

    return (
        <canvas
            ref={canvasRef}
            aria-hidden="true"
            style={{
                zIndex: spec.zIndex,
                imageRendering: spec.pixelated ? "pixelated" : "auto",
            }}
            className={mode === "contained" ? "pointer-events-none absolute inset-0" : "pointer-events-none fixed inset-0"}
        />
    );
}
