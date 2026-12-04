"use client";

import { useTranslations } from "next-intl";

/**
 * Admin configuration panel scaffold for global Overlay Effects.
 *
 * Effects configured here will be rendered on the top-most viewport layer by
 * `OverlayEffectsLayer` (`src/components/layout/OverlayEffectsLayer.tsx`) —
 * for example roaming pets, falling snow, and future ambient or interactive
 * overlays.
 */
export default function OverlayEffectsSection() {
    const t = useTranslations("admin");

    return (
        <section
            aria-label={t("overlayEffectsTitle")}
            className="rounded-xl border border-(--border-color) bg-background/50 backdrop-blur-xs p-5 md:p-6 shadow-xs flex flex-1 flex-col min-h-[180px]"
        >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-(--border-color)/70">
                <div className="min-w-0 flex-1">
                    <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">
                        {t("overlayEffectsTitle")}
                    </h2>
                </div>
            </div>

            <div className="flex flex-1 items-center justify-center py-8 text-center">
                <p className="text-xs font-medium uppercase tracking-widest text-foreground/45">
                    {t("overlayEffectsComingSoon")}
                </p>
            </div>
        </section>
    );
}
