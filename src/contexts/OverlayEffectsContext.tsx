"use client";

import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
    type ReactNode,
} from "react";
import {
    DEFAULT_OVERLAY_EFFECTS_PUBLIC_CONFIG,
    type OverlayEffectsPublicConfig,
    type PublicOverlayEffectItem,
} from "@/config/overlay-effects";

const VISITOR_PREFS_STORAGE_KEY = "helios-overlay-effects-prefs";

interface VisitorOverlayPrefs {
    masterEnabled: boolean | null;
    effectOverrides: Record<string, boolean>;
}

const DEFAULT_VISITOR_PREFS: VisitorOverlayPrefs = {
    masterEnabled: null,
    effectOverrides: {},
};

function parseVisitorPrefs(raw: string | null): VisitorOverlayPrefs {
    if (!raw) return DEFAULT_VISITOR_PREFS;
    try {
        const parsed = JSON.parse(raw) as unknown;
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
            return DEFAULT_VISITOR_PREFS;
        }
        const record = parsed as { masterEnabled?: unknown; effectOverrides?: unknown };
        const masterEnabled = typeof record.masterEnabled === "boolean" ? record.masterEnabled : null;
        const effectOverrides: Record<string, boolean> = {};
        if (record.effectOverrides && typeof record.effectOverrides === "object" && !Array.isArray(record.effectOverrides)) {
            for (const [id, val] of Object.entries(record.effectOverrides as Record<string, unknown>)) {
                if (id && typeof val === "boolean") {
                    effectOverrides[id] = val;
                }
            }
        }
        return { masterEnabled, effectOverrides };
    } catch {
        return DEFAULT_VISITOR_PREFS;
    }
}

function persistVisitorPrefs(prefs: VisitorOverlayPrefs) {
    if (typeof window === "undefined") return;
    try {
        const hasOverrides = prefs.masterEnabled !== null || Object.keys(prefs.effectOverrides).length > 0;
        if (!hasOverrides) {
            window.localStorage.removeItem(VISITOR_PREFS_STORAGE_KEY);
        } else {
            window.localStorage.setItem(VISITOR_PREFS_STORAGE_KEY, JSON.stringify(prefs));
        }
    } catch {
        // Ignore storage quota or private-mode errors
    }
}

interface OverlayEffectsContextValue {
    config: OverlayEffectsPublicConfig;
    setConfig: (next: OverlayEffectsPublicConfig) => void;
    assetRevision: number;
    bumpAssetRevision: () => void;
    isPreviewModalOpen: boolean;
    setPreviewModalOpen: (open: boolean) => void;
    prefersReducedMotion: boolean;
    adminEnabledItems: PublicOverlayEffectItem[];
    effectiveMasterEnabled: boolean;
    activeItems: PublicOverlayEffectItem[];
    hasVisitorOverrides: boolean;
    isItemEnabledForVisitor: (id: string) => boolean;
    setVisitorMaster: (enabled: boolean) => void;
    toggleVisitorItem: (id: string) => void;
    resetVisitorPrefs: () => void;
}

const OverlayEffectsContext = createContext<OverlayEffectsContextValue | null>(null);

export function OverlayEffectsProvider({
    initialConfig = DEFAULT_OVERLAY_EFFECTS_PUBLIC_CONFIG,
    children,
}: {
    initialConfig?: OverlayEffectsPublicConfig;
    children: ReactNode;
}) {
    const [config, setConfig] = useState<OverlayEffectsPublicConfig>(initialConfig);
    const [localRevisionBump, setLocalRevisionBump] = useState(0);
    const [isPreviewModalOpen, setPreviewModalOpen] = useState(false);
    const [visitorPrefs, setVisitorPrefs] = useState<VisitorOverlayPrefs>(DEFAULT_VISITOR_PREFS);
    const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

    const assetRevision = useMemo(
        () => Math.max(config.mediaRevision ?? 0, localRevisionBump),
        [config.mediaRevision, localRevisionBump],
    );

    const bumpAssetRevision = useCallback(() => {
        setLocalRevisionBump(Date.now());
    }, []);

    useEffect(() => {
        setConfig(initialConfig);
    }, [initialConfig]);

    useEffect(() => {
        if (typeof window === "undefined") return;
        try {
            setVisitorPrefs(parseVisitorPrefs(window.localStorage.getItem(VISITOR_PREFS_STORAGE_KEY)));
        } catch {
            // Ignore storage access errors in restricted mobile/private contexts
        }

        const media = window.matchMedia("(prefers-reduced-motion: reduce)");
        setPrefersReducedMotion(media.matches);
        const handleMediaChange = (event: MediaQueryListEvent) => {
            setPrefersReducedMotion(event.matches);
        };
        media.addEventListener("change", handleMediaChange);

        const handleStorage = (event: StorageEvent) => {
            if (event.key === VISITOR_PREFS_STORAGE_KEY) {
                setVisitorPrefs(parseVisitorPrefs(event.newValue));
            }
        };
        window.addEventListener("storage", handleStorage);

        return () => {
            media.removeEventListener("change", handleMediaChange);
            window.removeEventListener("storage", handleStorage);
        };
    }, []);

    const adminEnabledItems = useMemo<PublicOverlayEffectItem[]>(() => {
        return config.items
            .filter((item) => item.enabled)
            .slice()
            .sort((a, b) => a.manifest.spec.zIndex - b.manifest.spec.zIndex);
    }, [config.items]);

    const effectiveMasterEnabled = useMemo(() => {
        if (!config.enabled || adminEnabledItems.length === 0) return false;
        if (config.global.visitorControls && visitorPrefs.masterEnabled !== null) {
            return visitorPrefs.masterEnabled;
        }
        if (config.global.respectReducedMotion && prefersReducedMotion) {
            return false;
        }
        return true;
    }, [
        adminEnabledItems.length,
        config.enabled,
        config.global.respectReducedMotion,
        config.global.visitorControls,
        prefersReducedMotion,
        visitorPrefs.masterEnabled,
    ]);

    const isItemEnabledForVisitor = useCallback(
        (id: string) => {
            if (!config.global.visitorControls) return true;
            return visitorPrefs.effectOverrides[id] ?? true;
        },
        [config.global.visitorControls, visitorPrefs.effectOverrides],
    );

    const activeItems = useMemo<PublicOverlayEffectItem[]>(() => {
        if (!effectiveMasterEnabled) return [];
        return adminEnabledItems.filter((item) => isItemEnabledForVisitor(item.id));
    }, [adminEnabledItems, effectiveMasterEnabled, isItemEnabledForVisitor]);

    const hasVisitorOverrides = useMemo(() => {
        return visitorPrefs.masterEnabled !== null || Object.keys(visitorPrefs.effectOverrides).length > 0;
    }, [visitorPrefs]);

    const setVisitorMaster = useCallback((enabled: boolean) => {
        setVisitorPrefs((prev) => {
            const next: VisitorOverlayPrefs = { ...prev, masterEnabled: enabled };
            persistVisitorPrefs(next);
            return next;
        });
    }, []);

    const toggleVisitorItem = useCallback((id: string) => {
        setVisitorPrefs((prev) => {
            const currentlyEnabled = prev.effectOverrides[id] ?? true;
            const nextOverrides = { ...prev.effectOverrides, [id]: !currentlyEnabled };
            const nextMaster = prev.masterEnabled === false && !currentlyEnabled ? true : prev.masterEnabled;
            const next: VisitorOverlayPrefs = {
                masterEnabled: nextMaster,
                effectOverrides: nextOverrides,
            };
            persistVisitorPrefs(next);
            return next;
        });
    }, []);

    const resetVisitorPrefs = useCallback(() => {
        setVisitorPrefs(DEFAULT_VISITOR_PREFS);
        persistVisitorPrefs(DEFAULT_VISITOR_PREFS);
    }, []);

    const value = useMemo<OverlayEffectsContextValue>(
        () => ({
            config,
            setConfig,
            assetRevision,
            bumpAssetRevision,
            isPreviewModalOpen,
            setPreviewModalOpen,
            prefersReducedMotion,
            adminEnabledItems,
            effectiveMasterEnabled,
            activeItems,
            hasVisitorOverrides,
            isItemEnabledForVisitor,
            setVisitorMaster,
            toggleVisitorItem,
            resetVisitorPrefs,
        }),
        [
            activeItems,
            adminEnabledItems,
            assetRevision,
            bumpAssetRevision,
            config,
            effectiveMasterEnabled,
            hasVisitorOverrides,
            isItemEnabledForVisitor,
            isPreviewModalOpen,
            prefersReducedMotion,
            resetVisitorPrefs,
            setVisitorMaster,
            toggleVisitorItem,
        ],
    );

    return <OverlayEffectsContext.Provider value={value}>{children}</OverlayEffectsContext.Provider>;
}

export function useOverlayEffects(): OverlayEffectsContextValue {
    const context = useContext(OverlayEffectsContext);
    if (!context) {
        throw new Error("useOverlayEffects must be used within OverlayEffectsProvider");
    }
    return context;
}
