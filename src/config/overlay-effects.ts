/**
 * Pure TypeScript schema types & defaults for Declarative Overlay Effect Manifests.
 *
 * 1 YAML file = 1 standalone effect (`apiVersion: v1`, `kind: Particle | Crewmate | Sticky`, `metadata`, `spec`).
 * Keep this module completely free of `yaml` imports so public visitor bundles ship 0 KB of parser code.
 */

export const OVERLAY_API_VERSION = "v1" as const;
export const OVERLAY_EFFECT_KINDS = ["Particle", "Crewmate", "Sticky"] as const;
export type OverlayEffectKind = (typeof OVERLAY_EFFECT_KINDS)[number];

export type ParticleDirectionPreset =
    | "down"
    | "up"
    | "left"
    | "right"
    | "down-left"
    | "down-right"
    | "up-left"
    | "up-right";

export interface OverlayEffectMetadata {
    name: string;
    labels: Record<string, string>;
}

export interface ParticleAssetItem {
    url: string;
    weight: number;
}

export interface ParticleSpec {
    zIndex: number;
    pixelated: boolean;
    count: number;
    assets: ParticleAssetItem[];
    motion: {
        direction: ParticleDirectionPreset;
        angleDeg: number;
        angleSpreadDeg: number;
        speed: [number, number];
        swayAmplitude: number;
        swayFrequency: number;
        rotationSpeed: [number, number];
    };
    appearance: {
        sizePx: [number, number];
        opacity: [number, number];
    };
    mobile: {
        enabled: boolean;
        countScale: number;
    };
}

export type CrewmateState = "idle" | "walk" | "sit" | "sleep" | "jump";
export type CrewmatePatrolState = "walk" | "idle" | "sit" | "sleep";
export type CrewmateClickAction = "jump" | "bounce" | "none";
export type CrewmateFrameCell = [number, number];

export interface CrewmateSpriteAnimationRow {
    row: number;
    startCol: number;
    frames: number;
    cells?: CrewmateFrameCell[];
}

export interface CrewmateSpec {
    zIndex: number;
    asset: {
        url: string;
        pixelated: boolean;
        frameWidth: number | null;
        frameHeight: number | null;
        fps: number;
        animations: Partial<Record<CrewmateState, CrewmateSpriteAnimationRow>> | null;
    };
    appearance: {
        sizePx: number;
        flipByDirection: boolean;
    };
    behavior: {
        bottomOffsetPx: number;
        edgePaddingPx: number;
        walkSpeedPx: number;
        stateDurationsMs: Record<CrewmatePatrolState, [number, number]>;
        stateWeights: Record<CrewmatePatrolState, number>;
    };
    events: {
        onClick: {
            enabled: boolean;
            action: CrewmateClickAction;
            jumpHeightPx: number;
            cooldownMs: number;
        };
    };
    mobile: {
        enabled: boolean;
        scale: number;
    };
}

export type StickyAnchor =
    | "top-left"
    | "top-center"
    | "top-right"
    | "right-center"
    | "bottom-right"
    | "bottom-center"
    | "bottom-left"
    | "left-center";

export type StickyAnimationType = "none" | "float" | "sway" | "pulse" | "twinkle" | "spin";

export interface StickySpec {
    zIndex: number;
    asset: {
        url: string;
        pixelated: boolean;
        frameWidth: number | null;
        frameHeight: number | null;
        fps: number;
        animation: CrewmateSpriteAnimationRow | null;
    };
    placement: {
        mode: "border" | "coordinates";
        anchor: StickyAnchor;
        offsetX: number;
        offsetY: number;
        x: number;
        y: number;
        unit: "percent" | "px";
    };
    appearance: {
        sizePx: number;
        opacity: number;
        rotationDeg: number;
        flipX: boolean;
    };
    animation: {
        type: StickyAnimationType;
        amplitude: number;
        speed: number;
    };
    mobile: {
        enabled: boolean;
        scale: number;
    };
}

interface ParticleManifest {
    apiVersion: typeof OVERLAY_API_VERSION;
    kind: "Particle";
    metadata: OverlayEffectMetadata;
    spec: ParticleSpec;
}

interface CrewmateManifest {
    apiVersion: typeof OVERLAY_API_VERSION;
    kind: "Crewmate";
    metadata: OverlayEffectMetadata;
    spec: CrewmateSpec;
}

interface StickyManifest {
    apiVersion: typeof OVERLAY_API_VERSION;
    kind: "Sticky";
    metadata: OverlayEffectMetadata;
    spec: StickySpec;
}

export type OverlayEffectManifest = ParticleManifest | CrewmateManifest | StickyManifest;

export interface OverlayGlobalConfig {
    respectReducedMotion: boolean;
    pauseWhenHidden: boolean;
    visitorControls: boolean;
    maxDpr: number;
    mobileBreakpointPx: number;
}

export interface PublicOverlayEffectItem {
    id: string;
    enabled: boolean;
    manifest: OverlayEffectManifest;
}

export interface StoredOverlayEffectItem extends PublicOverlayEffectItem {
    yaml: string;
    updatedAt: string;
}

export interface OverlayEffectsPublicConfig {
    version: 2;
    enabled: boolean;
    mediaRevision?: number;
    global: OverlayGlobalConfig;
    items: PublicOverlayEffectItem[];
}

export interface OverlayEffectsStore {
    version: 2;
    enabled: boolean;
    mediaRevision?: number;
    global: OverlayGlobalConfig;
    items: StoredOverlayEffectItem[];
}

export interface OverlayYamlValidationError {
    path: string;
    message: string;
    line?: number;
    col?: number;
}

export interface OverlayYamlValidationWarning {
    path: string;
    message: string;
}

export const DEFAULT_OVERLAY_GLOBAL_CONFIG: OverlayGlobalConfig = {
    respectReducedMotion: true,
    pauseWhenHidden: true,
    visitorControls: true,
    maxDpr: 2,
    mobileBreakpointPx: 768,
};

export const DEFAULT_OVERLAY_EFFECTS_PUBLIC_CONFIG: OverlayEffectsPublicConfig = {
    version: 2,
    enabled: false,
    global: DEFAULT_OVERLAY_GLOBAL_CONFIG,
    items: [],
};

export const DEFAULT_OVERLAY_EFFECTS_STORE: OverlayEffectsStore = {
    version: 2,
    enabled: false,
    global: DEFAULT_OVERLAY_GLOBAL_CONFIG,
    items: [],
};

export function toPublicOverlayEffectsConfig(store: OverlayEffectsStore): OverlayEffectsPublicConfig {
    return {
        version: store.version,
        enabled: store.enabled,
        mediaRevision: store.mediaRevision,
        global: store.global,
        items: store.items.map((item) => ({
            id: item.id,
            enabled: item.enabled,
            manifest: item.manifest,
        })),
    };
}
