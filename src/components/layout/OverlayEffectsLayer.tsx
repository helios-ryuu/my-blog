"use client";

/**
 * Global top-most Overlay Effects layer (`z-[10000]`).
 *
 * Reserved for site-wide visual overlays rendered above every page, header,
 * banner, modal, and toast (e.g., falling snow, roaming pets, seasonal or
 * custom interactive overlays).
 *
 * Uses `pointer-events-none` at the layer root so page interactions remain
 * unobstructed; future interactive overlays (such as a clickable pet) can
 * opt in per-element with `pointer-events-auto`.
 *
 * TODO(overlay-effects): Connect to `SiteSettingsContext` / `site_settings`
 * (`overlay_effects_config`) once effect controls are built in `OverlayEffectsSection`.
 */
type OverlayEffectId = "none" | "snow" | "pet";

interface OverlayEffectsConfig {
    enabled: boolean;
    activeEffect: OverlayEffectId;
}

const DEFAULT_OVERLAY_EFFECTS_CONFIG: OverlayEffectsConfig = {
    enabled: false,
    activeEffect: "none",
};

export default function OverlayEffectsLayer() {
    const config: OverlayEffectsConfig = DEFAULT_OVERLAY_EFFECTS_CONFIG;

    if (!config.enabled || config.activeEffect === "none") {
        return null;
    }

    return (
        <div
            id="app-overlay-effects-layer"
            aria-hidden="true"
            data-overlay-effect={config.activeEffect}
            className="pointer-events-none fixed inset-0 z-[10000] overflow-hidden"
        >
            {/* Future overlay effect renderers mount here (interactive elements opt in with pointer-events-auto). */}
        </div>
    );
}
