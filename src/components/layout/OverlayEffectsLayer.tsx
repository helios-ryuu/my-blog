"use client";

import dynamic from "next/dynamic";
import { useOverlayEffects } from "@/contexts/OverlayEffectsContext";
import { useZenReading } from "@/contexts/ZenReadingContext";
import { useMounted } from "@/hooks";

const ParticleOverlay = dynamic(() => import("@/components/overlay-effects/ParticleOverlay"), {
    ssr: false,
});

const CrewmateOverlay = dynamic(() => import("@/components/overlay-effects/CrewmateOverlay"), {
    ssr: false,
});

const StickyOverlay = dynamic(() => import("@/components/overlay-effects/StickyOverlay"), {
    ssr: false,
});

/**
 * Global top-most Overlay Effects layer (`z-[10000]`).
 *
 * Dynamically mounts active `Particle`, `Crewmate`, and `Sticky` effects
 * ordered by `spec.zIndex`. Pauses automatically while the Admin Preview modal is open.
 */
export default function OverlayEffectsLayer() {
    const mounted = useMounted();
    const { config, activeItems, assetRevision, isPreviewModalOpen } = useOverlayEffects();
    const { isZenMode } = useZenReading();

    if (!mounted || isPreviewModalOpen || isZenMode || activeItems.length === 0) {
        return null;
    }

    return (
        <div
            id="app-overlay-effects-layer"
            aria-hidden="true"
            data-overlay-effects={activeItems.map((item) => item.manifest.metadata.name).join(",")}
            className="pointer-events-none fixed inset-0 z-[10000] overflow-hidden"
        >
            {activeItems.map((item) => {
                if (item.manifest.kind === "Particle") {
                    return (
                        <ParticleOverlay
                            key={item.id}
                            spec={item.manifest.spec}
                            global={config.global}
                            assetRevision={assetRevision}
                        />
                    );
                }
                if (item.manifest.kind === "Sticky") {
                    return (
                        <StickyOverlay
                            key={item.id}
                            spec={item.manifest.spec}
                            global={config.global}
                            assetRevision={assetRevision}
                        />
                    );
                }
                return (
                    <CrewmateOverlay
                        key={item.id}
                        spec={item.manifest.spec}
                        global={config.global}
                        label={item.manifest.metadata.name}
                        assetRevision={assetRevision}
                    />
                );
            })}
        </div>
    );
}
