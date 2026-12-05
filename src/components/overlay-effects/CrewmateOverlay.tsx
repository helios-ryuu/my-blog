"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
    CrewmatePatrolState,
    CrewmateSpec,
    CrewmateSpriteAnimationRow,
    CrewmateState,
    OverlayGlobalConfig,
} from "@/config/overlay-effects";
import { appendRevision, resolveSpriteSourceRect } from "@/components/overlay-effects/sprite-utils";

interface CrewmateSimState {
    x: number;
    facing: 1 | -1;
    patrolState: CrewmatePatrolState;
    stateRemainingMs: number;
    frameIndex: number;
    frameTimerMs: number;
    isActing: boolean;
    actionElapsedMs: number;
    lastClickMs: number;
    totalElapsedMs: number;
}

const CLICK_ACTION_DURATION_MS = 560;

function pickWeightedPatrolState(
    weights: Record<CrewmatePatrolState, number>,
    current: CrewmatePatrolState,
): CrewmatePatrolState {
    const entries = (["walk", "idle", "sit", "sleep"] as const).map((state) => ({
        state,
        weight: state === current && state !== "walk" ? weights[state] * 0.35 : weights[state],
    }));
    const total = entries.reduce((sum, item) => sum + Math.max(0, item.weight), 0);
    if (total <= 0) return "walk";
    let roll = Math.random() * total;
    for (const item of entries) {
        roll -= Math.max(0, item.weight);
        if (roll <= 0) return item.state;
    }
    return "walk";
}

function randomInRange([min, max]: [number, number]): number {
    return min + Math.random() * Math.max(0, max - min);
}

function resolveAnimationRow(
    animations: Partial<Record<CrewmateState, CrewmateSpriteAnimationRow>> | null,
    state: CrewmateState,
): CrewmateSpriteAnimationRow | null {
    if (!animations) return null;
    if (animations[state]) return animations[state];
    if (animations.idle) return animations.idle;
    if (animations.walk) return animations.walk;
    const first = Object.values(animations)[0];
    return first ?? null;
}

export default function CrewmateOverlay({
    spec,
    global,
    label,
    mode = "viewport",
    assetRevision,
}: {
    spec: CrewmateSpec;
    global: OverlayGlobalConfig;
    label: string;
    mode?: "viewport" | "contained";
    assetRevision?: number;
}) {
    const isContained = mode === "contained";

    const wrapperRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const hitboxRef = useRef<HTMLButtonElement | null>(null);
    const assetImageRef = useRef<HTMLImageElement | null>(null);

    const [viewportMobile, setViewportMobile] = useState(false);
    const [containedSize, setContainedSize] = useState<{ width: number; height: number }>({ width: 640, height: 360 });

    useEffect(() => {
        if (isContained) return;
        const updateMobile = () => {
            setViewportMobile(window.innerWidth < global.mobileBreakpointPx);
        };
        updateMobile();
        window.addEventListener("resize", updateMobile);
        return () => window.removeEventListener("resize", updateMobile);
    }, [global.mobileBreakpointPx, isContained]);

    useEffect(() => {
        if (!isContained) return;
        const host = wrapperRef.current?.parentElement;
        if (!host) return;
        const sync = () => {
            setContainedSize({
                width: Math.max(160, host.clientWidth || 640),
                height: Math.max(90, host.clientHeight || 360),
            });
        };
        sync();
        if (typeof ResizeObserver === "undefined") return;
        const observer = new ResizeObserver(sync);
        observer.observe(host);
        return () => observer.disconnect();
    }, [isContained]);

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
            if (!cancelled) {
                assetImageRef.current = null;
            }
        };
        img.src = appendRevision(targetUrl, assetRevision);
        return () => {
            cancelled = true;
        };
    }, [assetRevision, spec.asset.url]);

    const disabledOnMobile = !isContained && viewportMobile && !spec.mobile.enabled;
    const scaleFactor = isContained
        ? Math.min(1, (containedSize.height * 0.34) / Math.max(1, spec.appearance.sizePx))
        : viewportMobile
            ? spec.mobile.scale
            : 1;

    const frameAspect = spec.asset.frameWidth && spec.asset.frameHeight
        ? spec.asset.frameWidth / spec.asset.frameHeight
        : 1;
    const crewmateHeight = Math.max(20, Math.round(spec.appearance.sizePx * scaleFactor));
    const crewmateWidth = Math.max(20, Math.round(crewmateHeight * frameAspect));

    const sidePad = 14;
    const headroom = Math.max(24, Math.round(spec.events.onClick.jumpHeightPx * scaleFactor) + 16);
    const canvasWidth = crewmateWidth + sidePad * 2;
    const canvasHeight = crewmateHeight + headroom;

    const simRef = useRef<CrewmateSimState>({
        x: 40,
        facing: 1,
        patrolState: "walk",
        stateRemainingMs: 4200,
        frameIndex: 0,
        frameTimerMs: 0,
        isActing: false,
        actionElapsedMs: 0,
        lastClickMs: 0,
        totalElapsedMs: 0,
    });

    const handleCrewmateClick = useCallback(() => {
        if (!spec.events.onClick.enabled || spec.events.onClick.action === "none") return;
        const now = performance.now();
        const sim = simRef.current;
        if (now - sim.lastClickMs < spec.events.onClick.cooldownMs) return;
        sim.lastClickMs = now;
        sim.isActing = true;
        sim.actionElapsedMs = 0;

        if (sim.patrolState === "sleep") {
            sim.patrolState = "idle";
            sim.stateRemainingMs = randomInRange(spec.behavior.stateDurationsMs.idle);
            sim.frameIndex = 0;
        }
    }, [spec.behavior.stateDurationsMs.idle, spec.events.onClick]);

    useEffect(() => {
        if (disabledOnMobile) return;
        const wrapper = wrapperRef.current;
        const canvas = canvasRef.current;
        if (!wrapper || !canvas) return;
        const ctx = canvas.getContext("2d", { alpha: true });
        if (!ctx) return;

        const syncDpr = () => {
            const dpr = Math.min(window.devicePixelRatio || 1, global.maxDpr);
            canvas.width = Math.max(1, Math.floor(canvasWidth * dpr));
            canvas.height = Math.max(1, Math.floor(canvasHeight * dpr));
            canvas.style.width = `${canvasWidth}px`;
            canvas.style.height = `${canvasHeight}px`;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.imageSmoothingEnabled = !spec.asset.pixelated;
        };

        syncDpr();
        window.addEventListener("resize", syncDpr);

        let rafId = 0;
        let lastTime = performance.now();
        let paused = !isContained && global.pauseWhenHidden && document.hidden;

        const frame = (now: number) => {
            if (paused) return;
            const dtMs = Math.min(50, Math.max(1, now - lastTime));
            const dtSec = dtMs / 1000;
            lastTime = now;

            const sim = simRef.current;
            sim.totalElapsedMs += dtMs;

            const boundsWidth = isContained
                ? Math.max(canvasWidth + 20, wrapper.parentElement?.clientWidth || containedSize.width)
                : window.innerWidth;
            const pad = Math.min(spec.behavior.edgePaddingPx, Math.max(8, Math.floor((boundsWidth - canvasWidth) / 4)));
            const minX = pad;
            const maxX = Math.max(minX, boundsWidth - canvasWidth - pad);

            if (sim.x < minX) sim.x = minX;
            if (sim.x > maxX) sim.x = maxX;

            if (!sim.isActing) {
                sim.stateRemainingMs -= dtMs;
                if (sim.stateRemainingMs <= 0) {
                    const nextState = pickWeightedPatrolState(spec.behavior.stateWeights, sim.patrolState);
                    sim.patrolState = nextState;
                    sim.stateRemainingMs = randomInRange(spec.behavior.stateDurationsMs[nextState]);
                    sim.frameIndex = 0;
                    sim.frameTimerMs = 0;
                    if (nextState === "walk" && Math.random() < 0.35) {
                        sim.facing = sim.facing === 1 ? -1 : 1;
                    }
                }
            }

            if (sim.patrolState === "walk" || sim.isActing) {
                const moveFactor = sim.isActing ? 0.55 : 1;
                sim.x += sim.facing * spec.behavior.walkSpeedPx * scaleFactor * moveFactor * dtSec;
                if (sim.x <= minX) {
                    sim.x = minX;
                    sim.facing = 1;
                } else if (sim.x >= maxX) {
                    sim.x = maxX;
                    sim.facing = -1;
                }
            }

            let jumpOffsetY = 0;
            let bounceScaleX = 1;
            let bounceScaleY = 1;
            if (sim.isActing) {
                sim.actionElapsedMs += dtMs;
                const progress = Math.min(1, sim.actionElapsedMs / CLICK_ACTION_DURATION_MS);
                if (spec.events.onClick.action === "jump") {
                    jumpOffsetY = 4 * progress * (1 - progress) * spec.events.onClick.jumpHeightPx * scaleFactor;
                } else if (spec.events.onClick.action === "bounce") {
                    const wave = Math.sin(progress * Math.PI * 2) * (1 - progress);
                    bounceScaleX = 1 - wave * 0.22;
                    bounceScaleY = 1 + wave * 0.24;
                    jumpOffsetY = Math.max(0, wave) * 10 * scaleFactor;
                }
                if (progress >= 1) {
                    sim.isActing = false;
                    sim.actionElapsedMs = 0;
                }
            }

            const effectiveState: CrewmateState = sim.isActing && spec.events.onClick.action === "jump"
                ? "jump"
                : sim.patrolState;

            const frameIntervalMs = 1000 / Math.max(1, spec.asset.fps);
            sim.frameTimerMs += dtMs;
            if (sim.frameTimerMs >= frameIntervalMs) {
                sim.frameTimerMs %= frameIntervalMs;
                sim.frameIndex += 1;
            }

            wrapper.style.transform = `translate3d(${Math.round(sim.x)}px, 0, 0)`;
            if (hitboxRef.current) {
                hitboxRef.current.style.transform = `translate3d(0, ${-Math.round(jumpOffsetY)}px, 0)`;
            }

            ctx.clearRect(0, 0, canvasWidth, canvasHeight);
            ctx.imageSmoothingEnabled = !spec.asset.pixelated;

            const img = assetImageRef.current;
            if (img && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0) {
                const animRow = resolveAnimationRow(spec.asset.animations, effectiveState);
                const shouldFlip = spec.appearance.flipByDirection && sim.facing === -1;

                if (animRow && spec.asset.frameWidth && spec.asset.frameHeight) {
                    const fw = spec.asset.frameWidth;
                    const fh = spec.asset.frameHeight;
                    const { sx, sy } = resolveSpriteSourceRect(img, animRow, fw, fh, sim.frameIndex);
                    const drawX = sidePad;
                    const drawY = Math.round(headroom - jumpOffsetY);

                    ctx.save();
                    ctx.translate(drawX + crewmateWidth / 2, drawY + crewmateHeight);
                    ctx.scale((shouldFlip ? -1 : 1) * bounceScaleX, bounceScaleY);
                    ctx.drawImage(img, sx, sy, fw, fh, -crewmateWidth / 2, -crewmateHeight, crewmateWidth, crewmateHeight);
                    ctx.restore();
                } else {
                    const imgAspect = img.naturalWidth / img.naturalHeight;
                    const fitH = crewmateHeight;
                    const fitW = Math.round(fitH * imgAspect);

                    let procBobY = 0;
                    let procTiltRad = 0;
                    if (!sim.isActing) {
                        if (effectiveState === "walk") {
                            procBobY = Math.abs(Math.sin(sim.totalElapsedMs / 130)) * 3 * scaleFactor;
                            procTiltRad = Math.sin(sim.totalElapsedMs / 130) * 0.05;
                        } else if (effectiveState === "idle") {
                            procBobY = (Math.sin(sim.totalElapsedMs / 480) * 0.5 + 0.5) * 1.5 * scaleFactor;
                        } else if (effectiveState === "sleep") {
                            procTiltRad = 0.06;
                        }
                    }

                    const drawX = sidePad + crewmateWidth / 2;
                    const drawY = Math.round(headroom + crewmateHeight - jumpOffsetY - procBobY);

                    ctx.save();
                    ctx.translate(drawX, drawY);
                    ctx.rotate(procTiltRad);
                    ctx.scale((shouldFlip ? -1 : 1) * bounceScaleX, bounceScaleY);
                    ctx.drawImage(img, -fitW / 2, -fitH, fitW, fitH);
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
            window.removeEventListener("resize", syncDpr);
            document.removeEventListener("visibilitychange", handleVisibilityChange);
            if (rafId) cancelAnimationFrame(rafId);
        };
    }, [
        canvasHeight,
        canvasWidth,
        containedSize.width,
        crewmateHeight,
        crewmateWidth,
        disabledOnMobile,
        global,
        headroom,
        isContained,
        scaleFactor,
        spec,
    ]);

    if (disabledOnMobile) {
        return null;
    }

    return (
        <div
            ref={wrapperRef}
            style={{
                zIndex: spec.zIndex,
                bottom: Math.round(spec.behavior.bottomOffsetPx * scaleFactor),
                left: 0,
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
            {spec.events.onClick.enabled && spec.events.onClick.action !== "none" && (
                <button
                    ref={hitboxRef}
                    type="button"
                    tabIndex={-1}
                    aria-label={label}
                    onClick={handleCrewmateClick}
                    style={{
                        left: sidePad,
                        bottom: 0,
                        width: crewmateWidth,
                        height: crewmateHeight,
                    }}
                    className="pointer-events-auto absolute cursor-pointer border-0 bg-transparent p-0 focus:outline-none"
                />
            )}
        </div>
    );
}
