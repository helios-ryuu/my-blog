import { parseDocument } from "yaml";
import {
    OVERLAY_API_VERSION,
    OVERLAY_EFFECT_KINDS,
    type CrewmateClickAction,
    type CrewmateFrameCell,
    type CrewmatePatrolState,
    type CrewmateSpec,
    type CrewmateSpriteAnimationRow,
    type CrewmateState,
    type OverlayEffectKind,
    type OverlayEffectManifest,
    type OverlayEffectMetadata,
    type OverlayYamlValidationError,
    type OverlayYamlValidationWarning,
    type ParticleAssetItem,
    type ParticleDirectionPreset,
    type ParticleSpec,
    type StickyAnchor,
    type StickyAnimationType,
    type StickySpec,
} from "@/config/overlay-effects";
import { isSafeUrl } from "@/lib/sanitize-html";

const MAX_OVERLAY_YAML_BYTES = 64 * 1024;
const MAX_SPRITE_GRID_INDEX = 256;
const MAX_SPRITE_FRAMES = 1024;
const MAX_SPRITE_FPS = 60;

const DIRECTION_ANGLES: Record<ParticleDirectionPreset, number> = {
    right: 0,
    "down-right": 65,
    down: 90,
    "down-left": 115,
    left: 180,
    "up-left": 245,
    up: 270,
    "up-right": 295,
};

const PARTICLE_DIRECTIONS = Object.keys(DIRECTION_ANGLES) as ParticleDirectionPreset[];
const CREWMATE_STATES: readonly CrewmateState[] = ["idle", "walk", "sit", "sleep", "jump"];
const CREWMATE_PATROL_STATES: readonly CrewmatePatrolState[] = ["walk", "idle", "sit", "sleep"];
const CREWMATE_CLICK_ACTIONS: readonly CrewmateClickAction[] = ["jump", "bounce", "none"];
const STICKY_ANCHORS: readonly StickyAnchor[] = [
    "top-left",
    "top-center",
    "top-right",
    "right-center",
    "bottom-right",
    "bottom-center",
    "bottom-left",
    "left-center",
];
const STICKY_ANIMATIONS: readonly StickyAnimationType[] = ["none", "float", "sway", "pulse", "twinkle", "spin"];
const PLACEHOLDER_URL_RE = /(?:example\.com|your-bucket|your-cdn|localhost:0|placeholder)/i;

type ValidationContext = {
    errors: OverlayYamlValidationError[];
    warnings: OverlayYamlValidationWarning[];
};

function isPlainRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function addError(ctx: ValidationContext, path: string, message: string, line?: number, col?: number) {
    ctx.errors.push({ path, message, line, col });
}

function addWarning(ctx: ValidationContext, path: string, message: string) {
    ctx.warnings.push({ path, message });
}

function isSafeDownloadableAssetUrl(url: string): boolean {
    const trimmed = url.trim();
    if (!trimmed) return false;
    if (trimmed.startsWith("#") || trimmed.toLowerCase().startsWith("mailto:")) return false;
    return isSafeUrl(trimmed, { allowRelative: true });
}

function checkAssetUrlWarnings(ctx: ValidationContext, url: string, path: string) {
    if (!url.trim()) {
        addWarning(ctx, path, "No asset URL configured yet");
        return;
    }
    if (!isSafeDownloadableAssetUrl(url)) {
        addWarning(ctx, path, "Asset URL is invalid; provide an http(s) URL or relative path starting with /");
        return;
    }
    if (PLACEHOLDER_URL_RE.test(url)) {
        addWarning(ctx, path, "Asset URL still uses an example placeholder domain");
    }
    if (!/\.(png|webp|gif|avif|jpe?g|svg)(\?.*)?$/i.test(url) && !url.startsWith("/api/media/")) {
        addWarning(ctx, path, "Asset URL has no standard image extension (.png, .webp, .gif, .jpg, .avif)");
    }
}

function readBoolean(ctx: ValidationContext, obj: Record<string, unknown>, key: string, path: string, fallback: boolean): boolean {
    if (!(key in obj) || obj[key] === undefined) return fallback;
    if (typeof obj[key] !== "boolean") {
        addError(ctx, path, "Must be a boolean (true or false)");
        return fallback;
    }
    return obj[key];
}

function readNumber(
    ctx: ValidationContext,
    obj: Record<string, unknown>,
    key: string,
    path: string,
    min: number,
    max: number,
    fallback: number,
    integer = false,
): number {
    if (!(key in obj) || obj[key] === undefined) return fallback;
    const raw = obj[key];
    if (typeof raw !== "number" || !Number.isFinite(raw)) {
        addError(ctx, path, `Must be a number between ${min} and ${max}`);
        return fallback;
    }
    if (integer && !Number.isInteger(raw)) {
        addError(ctx, path, `Must be an integer between ${min} and ${max}`);
        return fallback;
    }
    if (raw < min || raw > max) {
        addError(ctx, path, `Must be between ${min} and ${max}`);
        return fallback;
    }
    return raw;
}

function readEnum<T extends string>(
    ctx: ValidationContext,
    obj: Record<string, unknown>,
    key: string,
    path: string,
    allowed: readonly T[],
    fallback: T,
): T {
    if (!(key in obj) || obj[key] === undefined) return fallback;
    const raw = obj[key];
    if (typeof raw !== "string" || !allowed.includes(raw as T)) {
        addError(ctx, path, `Must be one of: ${allowed.join(", ")}`);
        return fallback;
    }
    return raw as T;
}

function readNumberRangeTuple(
    ctx: ValidationContext,
    obj: Record<string, unknown>,
    key: string,
    path: string,
    min: number,
    max: number,
    fallback: [number, number],
    integer = false,
): [number, number] {
    if (!(key in obj) || obj[key] === undefined) return fallback;
    const raw = obj[key];
    if (typeof raw === "number" && Number.isFinite(raw)) {
        if (integer && !Number.isInteger(raw)) {
            addError(ctx, path, `Must be an integer or [min, max] between ${min} and ${max}`);
            return fallback;
        }
        if (raw < min || raw > max) {
            addError(ctx, path, `Must be between ${min} and ${max}`);
            return fallback;
        }
        return [raw, raw];
    }
    if (!Array.isArray(raw) || raw.length !== 2) {
        addError(ctx, path, `Must be a 2-element array [min, max] between ${min} and ${max}`);
        return fallback;
    }
    const [a, b] = raw;
    if (typeof a !== "number" || !Number.isFinite(a) || typeof b !== "number" || !Number.isFinite(b)) {
        addError(ctx, path, "Range bounds must be finite numbers");
        return fallback;
    }
    if (integer && (!Number.isInteger(a) || !Number.isInteger(b))) {
        addError(ctx, path, "Range bounds must be integers");
        return fallback;
    }
    if (a < min || b > max || a > b) {
        addError(ctx, path, `Range bounds must satisfy ${min} <= min <= max <= ${max}`);
        return fallback;
    }
    return [a, b];
}

function parseSpriteAnimationDef(
    ctx: ValidationContext,
    rawAnim: unknown,
    path: string,
): CrewmateSpriteAnimationRow | null {
    // Form 3: shorthand [[row, col], ...]
    if (Array.isArray(rawAnim)) {
        const cells = parseCellsArray(ctx, rawAnim, path);
        if (!cells) return null;
        return {
            row: cells[0][0],
            startCol: cells[0][1],
            frames: cells.length,
            cells,
        };
    }

    if (!isPlainRecord(rawAnim)) {
        addError(ctx, path, "Must be { row, startCol?, frames } or { frames: [[row, col], ...] }");
        return null;
    }

    // Form 2: { frames: [[row, col], ...] }
    if (Array.isArray(rawAnim.frames)) {
        const cells = parseCellsArray(ctx, rawAnim.frames, `${path}.frames`);
        if (!cells) return null;
        return {
            row: cells[0][0],
            startCol: cells[0][1],
            frames: cells.length,
            cells,
        };
    }

    // Form 1: { row, startCol?, frames }
    const row = readNumber(ctx, rawAnim, "row", `${path}.row`, 0, MAX_SPRITE_GRID_INDEX, 0, true);
    const startCol = readNumber(ctx, rawAnim, "startCol", `${path}.startCol`, 0, MAX_SPRITE_GRID_INDEX, 0, true);
    const frames = readNumber(ctx, rawAnim, "frames", `${path}.frames`, 1, MAX_SPRITE_FRAMES, 1, true);
    return { row, startCol, frames };
}

function parseCellsArray(ctx: ValidationContext, rawCells: unknown[], path: string): CrewmateFrameCell[] | null {
    if (rawCells.length === 0 || rawCells.length > MAX_SPRITE_FRAMES) {
        addError(ctx, path, `frames cell list must contain 1 to ${MAX_SPRITE_FRAMES} [row, col] pairs`);
        return null;
    }
    const cells: CrewmateFrameCell[] = [];
    for (let i = 0; i < rawCells.length; i++) {
        const item = rawCells[i];
        if (
            !Array.isArray(item) ||
            item.length !== 2 ||
            typeof item[0] !== "number" ||
            typeof item[1] !== "number" ||
            !Number.isInteger(item[0]) ||
            !Number.isInteger(item[1]) ||
            item[0] < 0 ||
            item[0] > MAX_SPRITE_GRID_INDEX ||
            item[1] < 0 ||
            item[1] > MAX_SPRITE_GRID_INDEX
        ) {
            addError(ctx, `${path}[${i}]`, `Each cell must be an integer pair [row, col] between 0 and ${MAX_SPRITE_GRID_INDEX}`);
            return null;
        }
        cells.push([item[0], item[1]]);
    }
    return cells;
}

function validateMetadata(
    ctx: ValidationContext,
    rawMetadata: unknown,
    existingNames: readonly string[],
): OverlayEffectMetadata {
    if (!isPlainRecord(rawMetadata)) {
        addError(ctx, "metadata", "metadata object is required");
        return { name: "", labels: {} };
    }

    let name = "";
    if (typeof rawMetadata.name !== "string" || !rawMetadata.name.trim()) {
        addError(ctx, "metadata.name", "metadata.name is required");
    } else {
        const trimmed = rawMetadata.name.trim();
        if (trimmed.length > 80) {
            addError(ctx, "metadata.name", "metadata.name must be 80 characters or fewer");
        } else {
            name = trimmed;
            const lower = trimmed.toLowerCase();
            if (existingNames.some((existing) => existing.trim().toLowerCase() === lower)) {
                addError(ctx, "metadata.name", `Effect name "${trimmed}" already exists`);
            }
        }
    }

    const labels: Record<string, string> = {};
    if (rawMetadata.labels !== undefined) {
        if (!isPlainRecord(rawMetadata.labels)) {
            addError(ctx, "metadata.labels", "metadata.labels must be a key-value map");
        } else {
            const entries = Object.entries(rawMetadata.labels);
            if (entries.length > 20) {
                addError(ctx, "metadata.labels", "metadata.labels supports at most 20 entries");
            }
            for (const [rawKey, rawVal] of entries.slice(0, 20)) {
                const key = rawKey.trim();
                if (!key || key.length > 40) {
                    addError(ctx, `metadata.labels.${rawKey}`, "Label key must be 1 to 40 characters");
                    continue;
                }
                if (typeof rawVal !== "string" && typeof rawVal !== "number" && typeof rawVal !== "boolean") {
                    addError(ctx, `metadata.labels.${key}`, "Label value must be a string, number, or boolean");
                    continue;
                }
                const strVal = String(rawVal).trim();
                if (!strVal || strVal.length > 60) {
                    addError(ctx, `metadata.labels.${key}`, "Label value must be 1 to 60 characters");
                    continue;
                }
                labels[key] = strVal;
            }
        }
    }

    return { name, labels };
}

function validateParticleSpec(ctx: ValidationContext, rawSpec: unknown): ParticleSpec {
    const defaultMotion: ParticleSpec["motion"] = {
        direction: "down",
        angleDeg: DIRECTION_ANGLES.down,
        angleSpreadDeg: 15,
        speed: [30, 75],
        swayAmplitude: 12,
        swayFrequency: 0.8,
        rotationSpeed: [-30, 30],
    };
    const defaultAppearance: ParticleSpec["appearance"] = {
        sizePx: [12, 24],
        opacity: [0.5, 0.95],
    };
    const defaultMobile: ParticleSpec["mobile"] = {
        enabled: true,
        countScale: 0.5,
    };

    if (!isPlainRecord(rawSpec)) {
        addError(ctx, "spec", "spec object is required for Particle");
        return {
            zIndex: 10,
            pixelated: true,
            count: 45,
            assets: [],
            motion: defaultMotion,
            appearance: defaultAppearance,
            mobile: defaultMobile,
        };
    }

    const zIndex = readNumber(ctx, rawSpec, "zIndex", "spec.zIndex", 0, 100, 10, true);
    const pixelated = readBoolean(ctx, rawSpec, "pixelated", "spec.pixelated", true);
    const count = readNumber(ctx, rawSpec, "count", "spec.count", 1, 250, 45, true);

    const assets: ParticleAssetItem[] = [];
    if (!Array.isArray(rawSpec.assets) || rawSpec.assets.length === 0) {
        addError(ctx, "spec.assets", "spec.assets must be a non-empty array of downloadable asset URLs");
        addWarning(ctx, "spec.assets", "Add at least one valid image asset URL under spec.assets");
    } else {
        if (rawSpec.assets.length > 30) {
            addError(ctx, "spec.assets", "spec.assets supports at most 30 assets");
        }
        rawSpec.assets.slice(0, 30).forEach((entry, idx) => {
            const path = `spec.assets[${idx}]`;
            if (typeof entry === "string") {
                const url = entry.trim();
                checkAssetUrlWarnings(ctx, url, path);
                if (!url || !isSafeDownloadableAssetUrl(url)) {
                    addError(ctx, path, "Asset URL must be a valid http(s) URL or relative path starting with /");
                } else {
                    assets.push({ url, weight: 1 });
                }
                return;
            }
            if (isPlainRecord(entry)) {
                const url = typeof entry.url === "string" ? entry.url.trim() : "";
                checkAssetUrlWarnings(ctx, url, `${path}.url`);
                if (!url || !isSafeDownloadableAssetUrl(url)) {
                    addError(ctx, `${path}.url`, "Asset URL must be a valid http(s) URL or relative path starting with /");
                }
                const weight = readNumber(ctx, entry, "weight", `${path}.weight`, 0.1, 100, 1);
                if (url && isSafeDownloadableAssetUrl(url)) {
                    assets.push({ url, weight });
                }
                return;
            }
            addError(ctx, path, "Each asset must be a URL string or { url, weight } object");
        });
    }

    let motion = defaultMotion;
    if (rawSpec.motion !== undefined) {
        if (!isPlainRecord(rawSpec.motion)) {
            addError(ctx, "spec.motion", "Must be an object");
        } else {
            const m = rawSpec.motion;
            const direction = readEnum(ctx, m, "direction", "spec.motion.direction", PARTICLE_DIRECTIONS, "down");
            const angleDeg = m.angleDeg !== undefined
                ? readNumber(ctx, m, "angleDeg", "spec.motion.angleDeg", 0, 360, DIRECTION_ANGLES[direction])
                : DIRECTION_ANGLES[direction];
            motion = {
                direction,
                angleDeg,
                angleSpreadDeg: readNumber(ctx, m, "angleSpreadDeg", "spec.motion.angleSpreadDeg", 0, 180, defaultMotion.angleSpreadDeg),
                speed: readNumberRangeTuple(ctx, m, "speed", "spec.motion.speed", 1, 400, defaultMotion.speed),
                swayAmplitude: readNumber(ctx, m, "swayAmplitude", "spec.motion.swayAmplitude", 0, 120, defaultMotion.swayAmplitude),
                swayFrequency: readNumber(ctx, m, "swayFrequency", "spec.motion.swayFrequency", 0, 5, defaultMotion.swayFrequency),
                rotationSpeed: readNumberRangeTuple(ctx, m, "rotationSpeed", "spec.motion.rotationSpeed", -360, 360, defaultMotion.rotationSpeed),
            };
        }
    }

    let appearance = defaultAppearance;
    if (rawSpec.appearance !== undefined) {
        if (!isPlainRecord(rawSpec.appearance)) {
            addError(ctx, "spec.appearance", "Must be an object");
        } else {
            const a = rawSpec.appearance;
            appearance = {
                sizePx: readNumberRangeTuple(ctx, a, "sizePx", "spec.appearance.sizePx", 2, 160, defaultAppearance.sizePx),
                opacity: readNumberRangeTuple(ctx, a, "opacity", "spec.appearance.opacity", 0.05, 1, defaultAppearance.opacity),
            };
        }
    }

    let mobile = defaultMobile;
    if (rawSpec.mobile !== undefined) {
        if (!isPlainRecord(rawSpec.mobile)) {
            addError(ctx, "spec.mobile", "Must be an object");
        } else {
            mobile = {
                enabled: readBoolean(ctx, rawSpec.mobile, "enabled", "spec.mobile.enabled", defaultMobile.enabled),
                countScale: readNumber(ctx, rawSpec.mobile, "countScale", "spec.mobile.countScale", 0.1, 1, defaultMobile.countScale),
            };
        }
    }

    // Threshold warnings for Particle
    if (count < 10) {
        addWarning(ctx, "spec.count", `count=${count} is quite sparse (recommended: 15–120)`);
    } else if (count > 120) {
        addWarning(ctx, "spec.count", `count=${count} may reduce smoothness or clutter reading (recommended <= 120)`);
    }
    if (appearance.sizePx[0] < 6) {
        addWarning(ctx, "spec.appearance.sizePx", `Min size ${appearance.sizePx[0]}px may look too tiny (recommended >= 6px)`);
    }
    if (appearance.opacity[1] < 0.25) {
        addWarning(ctx, "spec.appearance.opacity", `Max opacity ${appearance.opacity[1]} is very faint (recommended >= 0.25)`);
    }
    if (motion.speed[1] < 10) {
        addWarning(ctx, "spec.motion.speed", `Max speed ${motion.speed[1]} px/s is noticeably slow (recommended >= 10 px/s)`);
    }

    return { zIndex, pixelated, count, assets, motion, appearance, mobile };
}

function validateCrewmateSpec(ctx: ValidationContext, rawSpec: unknown): CrewmateSpec {
    const defaultBehavior: CrewmateSpec["behavior"] = {
        bottomOffsetPx: 0,
        edgePaddingPx: 24,
        walkSpeedPx: 56,
        stateDurationsMs: {
            walk: [3000, 7500],
            idle: [1500, 3500],
            sit: [2500, 5000],
            sleep: [5000, 10000],
        },
        stateWeights: {
            walk: 50,
            idle: 20,
            sit: 18,
            sleep: 12,
        },
    };
    const defaultEvents: CrewmateSpec["events"] = {
        onClick: {
            enabled: true,
            action: "jump",
            jumpHeightPx: 40,
            cooldownMs: 450,
        },
    };
    const defaultMobile: CrewmateSpec["mobile"] = {
        enabled: true,
        scale: 0.8,
    };
    const defaultAppearance: CrewmateSpec["appearance"] = {
        sizePx: 56,
        flipByDirection: true,
    };

    if (!isPlainRecord(rawSpec)) {
        addError(ctx, "spec", "spec object is required for Crewmate");
        return {
            zIndex: 20,
            asset: { url: "", pixelated: true, frameWidth: null, frameHeight: null, fps: 8, animations: null },
            appearance: defaultAppearance,
            behavior: defaultBehavior,
            events: defaultEvents,
            mobile: defaultMobile,
        };
    }

    const zIndex = readNumber(ctx, rawSpec, "zIndex", "spec.zIndex", 0, 100, 20, true);

    let asset: CrewmateSpec["asset"] = {
        url: "",
        pixelated: true,
        frameWidth: null,
        frameHeight: null,
        fps: 8,
        animations: null,
    };

    if (!isPlainRecord(rawSpec.asset)) {
        addError(ctx, "spec.asset", "spec.asset object is required for Crewmate");
        addWarning(ctx, "spec.asset.url", "No Crewmate asset URL configured yet");
    } else {
        const a = rawSpec.asset;
        const url = typeof a.url === "string" ? a.url.trim() : "";
        checkAssetUrlWarnings(ctx, url, "spec.asset.url");
        if (!url || !isSafeDownloadableAssetUrl(url)) {
            addError(ctx, "spec.asset.url", "spec.asset.url must be a valid http(s) URL or relative path starting with /");
        }
        const pixelated = readBoolean(ctx, a, "pixelated", "spec.asset.pixelated", true);
        const frameWidth = a.frameWidth !== undefined && a.frameWidth !== null
            ? readNumber(ctx, a, "frameWidth", "spec.asset.frameWidth", 8, 512, 32, true)
            : null;
        const frameHeight = a.frameHeight !== undefined && a.frameHeight !== null
            ? readNumber(ctx, a, "frameHeight", "spec.asset.frameHeight", 8, 512, 32, true)
            : null;
        const fps = readNumber(ctx, a, "fps", "spec.asset.fps", 1, MAX_SPRITE_FPS, 8, true);

        let animations: Partial<Record<CrewmateState, CrewmateSpriteAnimationRow>> | null = null;
        if (a.animations !== undefined && a.animations !== null) {
            if (!isPlainRecord(a.animations)) {
                addError(ctx, "spec.asset.animations", "Must be an object mapping animation states");
            } else {
                const parsedAnims: Partial<Record<CrewmateState, CrewmateSpriteAnimationRow>> = {};
                for (const [rawState, rawAnim] of Object.entries(a.animations)) {
                    if (!CREWMATE_STATES.includes(rawState as CrewmateState)) {
                        addError(ctx, `spec.asset.animations.${rawState}`, `Unsupported state "${rawState}". Supported: ${CREWMATE_STATES.join(", ")}`);
                        continue;
                    }
                    const parsedAnim = parseSpriteAnimationDef(ctx, rawAnim, `spec.asset.animations.${rawState}`);
                    if (parsedAnim) {
                        parsedAnims[rawState as CrewmateState] = parsedAnim;
                    }
                }
                if (Object.keys(parsedAnims).length > 0) {
                    animations = parsedAnims;
                    if (frameWidth === null || frameHeight === null) {
                        addError(ctx, "spec.asset", "frameWidth and frameHeight are required when animations are specified");
                    }
                }
            }
        }

        asset = { url, pixelated, frameWidth, frameHeight, fps, animations };
    }

    let appearance = defaultAppearance;
    if (rawSpec.appearance !== undefined) {
        if (!isPlainRecord(rawSpec.appearance)) {
            addError(ctx, "spec.appearance", "Must be an object");
        } else {
            appearance = {
                sizePx: readNumber(ctx, rawSpec.appearance, "sizePx", "spec.appearance.sizePx", 16, 240, defaultAppearance.sizePx, true),
                flipByDirection: readBoolean(ctx, rawSpec.appearance, "flipByDirection", "spec.appearance.flipByDirection", defaultAppearance.flipByDirection),
            };
        }
    }

    let behavior = defaultBehavior;
    if (rawSpec.behavior !== undefined) {
        if (!isPlainRecord(rawSpec.behavior)) {
            addError(ctx, "spec.behavior", "Must be an object");
        } else {
            const b = rawSpec.behavior;
            const stateDurationsMs = { ...defaultBehavior.stateDurationsMs };
            if (b.stateDurationsMs !== undefined) {
                if (!isPlainRecord(b.stateDurationsMs)) {
                    addError(ctx, "spec.behavior.stateDurationsMs", "Must be an object");
                } else {
                    for (const state of CREWMATE_PATROL_STATES) {
                        stateDurationsMs[state] = readNumberRangeTuple(
                            ctx,
                            b.stateDurationsMs,
                            state,
                            `spec.behavior.stateDurationsMs.${state}`,
                            200,
                            60000,
                            stateDurationsMs[state],
                            true,
                        );
                    }
                }
            }

            const stateWeights = { ...defaultBehavior.stateWeights };
            if (b.stateWeights !== undefined) {
                if (!isPlainRecord(b.stateWeights)) {
                    addError(ctx, "spec.behavior.stateWeights", "Must be an object");
                } else {
                    for (const state of CREWMATE_PATROL_STATES) {
                        stateWeights[state] = readNumber(
                            ctx,
                            b.stateWeights,
                            state,
                            `spec.behavior.stateWeights.${state}`,
                            0,
                            1000,
                            stateWeights[state],
                        );
                    }
                    const weightSum = CREWMATE_PATROL_STATES.reduce((acc, s) => acc + stateWeights[s], 0);
                    if (weightSum <= 0) {
                        addError(ctx, "spec.behavior.stateWeights", "At least one state weight must be greater than 0");
                    }
                }
            }

            behavior = {
                bottomOffsetPx: readNumber(ctx, b, "bottomOffsetPx", "spec.behavior.bottomOffsetPx", 0, 120, defaultBehavior.bottomOffsetPx, true),
                edgePaddingPx: readNumber(ctx, b, "edgePaddingPx", "spec.behavior.edgePaddingPx", 0, 200, defaultBehavior.edgePaddingPx, true),
                walkSpeedPx: readNumber(ctx, b, "walkSpeedPx", "spec.behavior.walkSpeedPx", 10, 300, defaultBehavior.walkSpeedPx),
                stateDurationsMs,
                stateWeights,
            };
        }
    }

    let events = defaultEvents;
    if (rawSpec.events !== undefined) {
        if (!isPlainRecord(rawSpec.events)) {
            addError(ctx, "spec.events", "Must be an object");
        } else if (rawSpec.events.onClick !== undefined) {
            if (!isPlainRecord(rawSpec.events.onClick)) {
                addError(ctx, "spec.events.onClick", "Must be an object");
            } else {
                const c = rawSpec.events.onClick;
                events = {
                    onClick: {
                        enabled: readBoolean(ctx, c, "enabled", "spec.events.onClick.enabled", defaultEvents.onClick.enabled),
                        action: readEnum(ctx, c, "action", "spec.events.onClick.action", CREWMATE_CLICK_ACTIONS, defaultEvents.onClick.action),
                        jumpHeightPx: readNumber(ctx, c, "jumpHeightPx", "spec.events.onClick.jumpHeightPx", 8, 160, defaultEvents.onClick.jumpHeightPx, true),
                        cooldownMs: readNumber(ctx, c, "cooldownMs", "spec.events.onClick.cooldownMs", 100, 5000, defaultEvents.onClick.cooldownMs, true),
                    },
                };
            }
        }
    }

    let mobile = defaultMobile;
    if (rawSpec.mobile !== undefined) {
        if (!isPlainRecord(rawSpec.mobile)) {
            addError(ctx, "spec.mobile", "Must be an object");
        } else {
            mobile = {
                enabled: readBoolean(ctx, rawSpec.mobile, "enabled", "spec.mobile.enabled", defaultMobile.enabled),
                scale: readNumber(ctx, rawSpec.mobile, "scale", "spec.mobile.scale", 0.4, 1.5, defaultMobile.scale),
            };
        }
    }

    // Threshold warnings for Crewmate
    if (appearance.sizePx < 32) {
        addWarning(ctx, "spec.appearance.sizePx", `sizePx=${appearance.sizePx} is quite small (recommended >= 32px)`);
    }
    if (behavior.walkSpeedPx < 20) {
        addWarning(ctx, "spec.behavior.walkSpeedPx", `walkSpeedPx=${behavior.walkSpeedPx} is very slow (recommended >= 20 px/s)`);
    }
    if (asset.animations && asset.fps < 4) {
        addWarning(ctx, "spec.asset.fps", `fps=${asset.fps} may feel choppy for sprite animation (recommended >= 4)`);
    }
    if (asset.pixelated && asset.frameHeight && appearance.sizePx % asset.frameHeight !== 0) {
        const nearest = Math.max(asset.frameHeight, Math.round(appearance.sizePx / asset.frameHeight) * asset.frameHeight);
        addWarning(
            ctx,
            "spec.appearance.sizePx",
            `sizePx (${appearance.sizePx}) is not an integer multiple of frameHeight (${asset.frameHeight}); try ${nearest} for crispest pixels`,
        );
    }

    return { zIndex, asset, appearance, behavior, events, mobile };
}

function validateStickySpec(ctx: ValidationContext, rawSpec: unknown): StickySpec {
    const defaultPlacement: StickySpec["placement"] = {
        mode: "border",
        anchor: "top-right",
        offsetX: 24,
        offsetY: 24,
        x: 50,
        y: 50,
        unit: "percent",
    };
    const defaultAppearance: StickySpec["appearance"] = {
        sizePx: 64,
        opacity: 0.95,
        rotationDeg: 0,
        flipX: false,
    };
    const defaultAnimation: StickySpec["animation"] = {
        type: "float",
        amplitude: 6,
        speed: 0.7,
    };
    const defaultMobile: StickySpec["mobile"] = {
        enabled: true,
        scale: 0.75,
    };

    if (!isPlainRecord(rawSpec)) {
        addError(ctx, "spec", "spec object is required for Sticky");
        return {
            zIndex: 5,
            asset: { url: "", pixelated: true, frameWidth: null, frameHeight: null, fps: 6, animation: null },
            placement: defaultPlacement,
            appearance: defaultAppearance,
            animation: defaultAnimation,
            mobile: defaultMobile,
        };
    }

    const zIndex = readNumber(ctx, rawSpec, "zIndex", "spec.zIndex", 0, 100, 5, true);

    let asset: StickySpec["asset"] = {
        url: "",
        pixelated: true,
        frameWidth: null,
        frameHeight: null,
        fps: 6,
        animation: null,
    };

    if (!isPlainRecord(rawSpec.asset)) {
        addError(ctx, "spec.asset", "spec.asset object is required for Sticky");
        addWarning(ctx, "spec.asset.url", "No Sticky asset URL configured yet");
    } else {
        const a = rawSpec.asset;
        const url = typeof a.url === "string" ? a.url.trim() : "";
        checkAssetUrlWarnings(ctx, url, "spec.asset.url");
        if (!url || !isSafeDownloadableAssetUrl(url)) {
            addError(ctx, "spec.asset.url", "spec.asset.url must be a valid http(s) URL or relative path starting with /");
        }
        const pixelated = readBoolean(ctx, a, "pixelated", "spec.asset.pixelated", true);
        const frameWidth = a.frameWidth !== undefined && a.frameWidth !== null
            ? readNumber(ctx, a, "frameWidth", "spec.asset.frameWidth", 8, 512, 32, true)
            : null;
        const frameHeight = a.frameHeight !== undefined && a.frameHeight !== null
            ? readNumber(ctx, a, "frameHeight", "spec.asset.frameHeight", 8, 512, 32, true)
            : null;
        const fps = readNumber(ctx, a, "fps", "spec.asset.fps", 1, MAX_SPRITE_FPS, 6, true);

        let animation: CrewmateSpriteAnimationRow | null = null;
        if (a.animation !== undefined && a.animation !== null) {
            animation = parseSpriteAnimationDef(ctx, a.animation, "spec.asset.animation");
            if (animation && (frameWidth === null || frameHeight === null)) {
                addError(ctx, "spec.asset", "frameWidth and frameHeight are required when spec.asset.animation is specified");
            }
        }

        asset = { url, pixelated, frameWidth, frameHeight, fps, animation };
    }

    let placement = defaultPlacement;
    if (rawSpec.placement !== undefined) {
        if (!isPlainRecord(rawSpec.placement)) {
            addError(ctx, "spec.placement", "Must be an object");
        } else {
            const p = rawSpec.placement;
            const mode = readEnum(ctx, p, "mode", "spec.placement.mode", ["border", "coordinates"] as const, defaultPlacement.mode);
            const anchor = readEnum(ctx, p, "anchor", "spec.placement.anchor", STICKY_ANCHORS, defaultPlacement.anchor);
            const unit = readEnum(ctx, p, "unit", "spec.placement.unit", ["percent", "px"] as const, defaultPlacement.unit);
            placement = {
                mode,
                anchor,
                offsetX: readNumber(ctx, p, "offsetX", "spec.placement.offsetX", -400, 800, defaultPlacement.offsetX),
                offsetY: readNumber(ctx, p, "offsetY", "spec.placement.offsetY", -400, 800, defaultPlacement.offsetY),
                x: readNumber(
                    ctx,
                    p,
                    "x",
                    "spec.placement.x",
                    unit === "percent" ? 0 : -2000,
                    unit === "percent" ? 100 : 4000,
                    defaultPlacement.x,
                ),
                y: readNumber(
                    ctx,
                    p,
                    "y",
                    "spec.placement.y",
                    unit === "percent" ? 0 : -2000,
                    unit === "percent" ? 100 : 4000,
                    defaultPlacement.y,
                ),
                unit,
            };
        }
    }

    let appearance = defaultAppearance;
    if (rawSpec.appearance !== undefined) {
        if (!isPlainRecord(rawSpec.appearance)) {
            addError(ctx, "spec.appearance", "Must be an object");
        } else {
            const ap = rawSpec.appearance;
            appearance = {
                sizePx: readNumber(ctx, ap, "sizePx", "spec.appearance.sizePx", 16, 400, defaultAppearance.sizePx, true),
                opacity: readNumber(ctx, ap, "opacity", "spec.appearance.opacity", 0.05, 1, defaultAppearance.opacity),
                rotationDeg: readNumber(ctx, ap, "rotationDeg", "spec.appearance.rotationDeg", -180, 180, defaultAppearance.rotationDeg),
                flipX: readBoolean(ctx, ap, "flipX", "spec.appearance.flipX", defaultAppearance.flipX),
            };
        }
    }

    let animation = defaultAnimation;
    if (rawSpec.animation !== undefined) {
        if (!isPlainRecord(rawSpec.animation)) {
            addError(ctx, "spec.animation", "Must be an object");
        } else {
            const an = rawSpec.animation;
            animation = {
                type: readEnum(ctx, an, "type", "spec.animation.type", STICKY_ANIMATIONS, defaultAnimation.type),
                amplitude: readNumber(ctx, an, "amplitude", "spec.animation.amplitude", 0, 60, defaultAnimation.amplitude),
                speed: readNumber(ctx, an, "speed", "spec.animation.speed", 0.05, 5, defaultAnimation.speed),
            };
        }
    }

    let mobile = defaultMobile;
    if (rawSpec.mobile !== undefined) {
        if (!isPlainRecord(rawSpec.mobile)) {
            addError(ctx, "spec.mobile", "Must be an object");
        } else {
            mobile = {
                enabled: readBoolean(ctx, rawSpec.mobile, "enabled", "spec.mobile.enabled", defaultMobile.enabled),
                scale: readNumber(ctx, rawSpec.mobile, "scale", "spec.mobile.scale", 0.3, 1.5, defaultMobile.scale),
            };
        }
    }

    // Threshold warnings for Sticky
    if (appearance.sizePx < 24) {
        addWarning(ctx, "spec.appearance.sizePx", `sizePx=${appearance.sizePx} is very small for a stationary element (recommended >= 24px)`);
    }
    if (appearance.opacity < 0.25) {
        addWarning(ctx, "spec.appearance.opacity", `opacity=${appearance.opacity} may be barely visible (recommended >= 0.25)`);
    }
    if (asset.animation && asset.fps < 3) {
        addWarning(ctx, "spec.asset.fps", `fps=${asset.fps} is low for spritesheet playback (recommended >= 3)`);
    }
    if (asset.pixelated && asset.frameHeight && appearance.sizePx % asset.frameHeight !== 0) {
        const nearest = Math.max(asset.frameHeight, Math.round(appearance.sizePx / asset.frameHeight) * asset.frameHeight);
        addWarning(
            ctx,
            "spec.appearance.sizePx",
            `sizePx (${appearance.sizePx}) is not an integer multiple of frameHeight (${asset.frameHeight}); try ${nearest} for crispest pixels`,
        );
    }

    return { zIndex, asset, placement, appearance, animation, mobile };
}

export type ValidateOverlayManifestResult =
    | { ok: true; manifest: OverlayEffectManifest; yaml: string; warnings: OverlayYamlValidationWarning[] }
    | { ok: false; errors: OverlayYamlValidationError[]; warnings: OverlayYamlValidationWarning[] };

export function validateOverlayEffectManifestYaml(
    rawYaml: string,
    options: { existingNames?: readonly string[] } = {},
): ValidateOverlayManifestResult {
    if (typeof rawYaml !== "string" || !rawYaml.trim()) {
        return {
            ok: false,
            errors: [{ path: "yaml", message: "YAML manifest cannot be empty", line: 1, col: 1 }],
            warnings: [],
        };
    }

    const byteLength = new TextEncoder().encode(rawYaml).length;
    if (byteLength > MAX_OVERLAY_YAML_BYTES) {
        return {
            ok: false,
            errors: [{ path: "yaml", message: `YAML exceeds maximum size of ${MAX_OVERLAY_YAML_BYTES / 1024} KB` }],
            warnings: [],
        };
    }

    const doc = parseDocument(rawYaml, { prettyErrors: true });
    if (doc.errors.length > 0) {
        return {
            ok: false,
            errors: doc.errors.map((err) => ({
                path: "syntax",
                message: err.message.split("\n")[0] || "YAML syntax error",
                line: err.linePos?.[0]?.line,
                col: err.linePos?.[0]?.col,
            })),
            warnings: [],
        };
    }

    const parsed = doc.toJS();
    if (!isPlainRecord(parsed)) {
        return {
            ok: false,
            errors: [{ path: "root", message: "Root YAML value must be a manifest object", line: 1, col: 1 }],
            warnings: [],
        };
    }

    const ctx: ValidationContext = { errors: [], warnings: [] };

    if (parsed.apiVersion !== OVERLAY_API_VERSION) {
        addError(ctx, "apiVersion", `apiVersion must be "${OVERLAY_API_VERSION}"`);
    }

    const kindRaw = parsed.kind;
    if (typeof kindRaw !== "string" || !OVERLAY_EFFECT_KINDS.includes(kindRaw as OverlayEffectKind)) {
        addError(ctx, "kind", `kind must be one of: ${OVERLAY_EFFECT_KINDS.join(", ")}`);
    }

    const metadata = validateMetadata(ctx, parsed.metadata, options.existingNames ?? []);

    if (kindRaw === "Crewmate") {
        const spec = validateCrewmateSpec(ctx, parsed.spec);
        if (ctx.errors.length > 0) return { ok: false, errors: ctx.errors, warnings: ctx.warnings };
        return {
            ok: true,
            manifest: {
                apiVersion: OVERLAY_API_VERSION,
                kind: "Crewmate",
                metadata,
                spec,
            },
            yaml: rawYaml,
            warnings: ctx.warnings,
        };
    }

    if (kindRaw === "Sticky") {
        const spec = validateStickySpec(ctx, parsed.spec);
        if (ctx.errors.length > 0) return { ok: false, errors: ctx.errors, warnings: ctx.warnings };
        return {
            ok: true,
            manifest: {
                apiVersion: OVERLAY_API_VERSION,
                kind: "Sticky",
                metadata,
                spec,
            },
            yaml: rawYaml,
            warnings: ctx.warnings,
        };
    }

    const spec = validateParticleSpec(ctx, parsed.spec);
    if (ctx.errors.length > 0) return { ok: false, errors: ctx.errors, warnings: ctx.warnings };

    return {
        ok: true,
        manifest: {
            apiVersion: OVERLAY_API_VERSION,
            kind: "Particle",
            metadata,
            spec,
        },
        yaml: rawYaml,
        warnings: ctx.warnings,
    };
}

/**
 * Patches a picked R2 asset URL cleanly into a Particle, Crewmate, or Sticky YAML manifest
 * while preserving existing YAML comments and formatting.
 */
export function patchManifestAssetUrl(rawYaml: string, url: string, replaceTargetUrl?: string): string {
    const doc = parseDocument(rawYaml, { prettyErrors: true });
    if (doc.errors.length > 0 || !isPlainRecord(doc.toJS())) {
        return rawYaml;
    }

    const kind = doc.get("kind");
    if (kind === "Crewmate" || kind === "Sticky") {
        doc.setIn(["spec", "asset", "url"], url);
        return doc.toString();
    }

    if (kind === "Particle") {
        const parsed = doc.toJS() as Record<string, unknown>;
        const spec = isPlainRecord(parsed.spec) ? parsed.spec : {};
        const assets = Array.isArray(spec.assets) ? spec.assets : [];

        if (replaceTargetUrl) {
            const matchIdx = assets.findIndex((item) => {
                if (typeof item === "string") return item.trim() === replaceTargetUrl.trim();
                if (isPlainRecord(item) && typeof item.url === "string") return item.url.trim() === replaceTargetUrl.trim();
                return false;
            });
            if (matchIdx >= 0) {
                const target = assets[matchIdx];
                if (typeof target === "string") doc.setIn(["spec", "assets", matchIdx], url);
                else doc.setIn(["spec", "assets", matchIdx, "url"], url);
                return doc.toString();
            }
        }

        const emptyIdx = assets.findIndex((item) => {
            if (typeof item === "string") return !item.trim();
            if (isPlainRecord(item)) return typeof item.url !== "string" || !item.url.trim();
            return false;
        });

        if (emptyIdx >= 0) {
            const target = assets[emptyIdx];
            if (typeof target === "string") {
                doc.setIn(["spec", "assets", emptyIdx], url);
            } else {
                doc.setIn(["spec", "assets", emptyIdx, "url"], url);
            }
        } else {
            doc.setIn(["spec", "assets", assets.length], { url, weight: 1 });
        }
        return doc.toString();
    }

    doc.setIn(["spec", "asset", "url"], url);
    return doc.toString();
}

export function patchManifestZIndex(rawYaml: string, zIndex: number): string {
    const doc = parseDocument(rawYaml, { prettyErrors: true });
    if (doc.errors.length > 0 || !isPlainRecord(doc.toJS())) {
        return rawYaml;
    }
    doc.setIn(["spec", "zIndex"], zIndex);
    return doc.toString();
}
