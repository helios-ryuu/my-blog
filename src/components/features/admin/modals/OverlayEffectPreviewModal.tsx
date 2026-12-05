"use client";

import { useEffect } from "react";
import dynamic from "next/dynamic";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useOverlayEffects } from "@/contexts/OverlayEffectsContext";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import type { OverlayGlobalConfig, StoredOverlayEffectItem } from "@/config/overlay-effects";

const ParticleOverlay = dynamic(() => import("@/components/overlay-effects/ParticleOverlay"), {
    ssr: false,
});

const CrewmateOverlay = dynamic(() => import("@/components/overlay-effects/CrewmateOverlay"), {
    ssr: false,
});

const StickyOverlay = dynamic(() => import("@/components/overlay-effects/StickyOverlay"), {
    ssr: false,
});

interface OverlayEffectPreviewModalProps {
    item: StoredOverlayEffectItem;
    global: OverlayGlobalConfig;
    onClose: () => void;
}

export default function OverlayEffectPreviewModal({
    item,
    global,
    onClose,
}: OverlayEffectPreviewModalProps) {
    const t = useTranslations("admin");
    const tCommon = useTranslations("common");
    const { assetRevision, setPreviewModalOpen } = useOverlayEffects();
    const { manifest } = item;
    const labels = Object.entries(manifest.metadata.labels);

    useEscapeKey(onClose, true);

    useEffect(() => {
        setPreviewModalOpen(true);
        return () => setPreviewModalOpen(false);
    }, [setPreviewModalOpen]);

    if (typeof document === "undefined") return null;

    return createPortal(
        <div
            className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 sm:p-6"
            onClick={onClose}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label={t("overlayEffectsPreviewTitle")}
                className="w-full max-w-4xl rounded-xl border border-(--border-color) bg-background shadow-2xl overflow-hidden flex flex-col"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-(--border-color)">
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-bold uppercase tracking-wider text-foreground truncate">
                                {manifest.metadata.name}
                            </h3>
                            <span className="rounded-md border border-(--border-color) bg-foreground/5 px-2 py-0.5 font-mono text-[10px] font-semibold text-foreground/75">
                                {manifest.kind}
                            </span>
                            <span className="rounded-md border border-(--border-color) bg-foreground/5 px-2 py-0.5 font-mono text-[10px] text-foreground/60">
                                z:{manifest.spec.zIndex}
                            </span>
                        </div>
                        <p className="text-xs text-foreground/55 mt-0.5">
                            {t("overlayEffectsPreviewHint")}
                        </p>
                    </div>
                    <button
                        type="button"
                        aria-label={tCommon("close")}
                        onClick={onClose}
                        className="p-1.5 rounded-full border border-(--border-color) hover:bg-red-500/20 hover:border-red-500/60 cursor-pointer text-foreground/70 hover:text-foreground transition-colors"
                    >
                        <X size={16} />
                    </button>
                </div>

                <div className="p-4 sm:p-5 space-y-3">
                    <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-(--border-color) bg-background shadow-inner">
                        {manifest.kind === "Particle" ? (
                            <ParticleOverlay
                                spec={manifest.spec}
                                global={global}
                                mode="contained"
                                assetRevision={assetRevision}
                            />
                        ) : manifest.kind === "Sticky" ? (
                            <StickyOverlay
                                spec={manifest.spec}
                                global={global}
                                mode="contained"
                                assetRevision={assetRevision}
                            />
                        ) : (
                            <CrewmateOverlay
                                spec={manifest.spec}
                                global={global}
                                label={manifest.metadata.name}
                                mode="contained"
                                assetRevision={assetRevision}
                            />
                        )}
                    </div>

                    {labels.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                            {labels.map(([k, v]) => (
                                <span
                                    key={`${k}-${v}`}
                                    className="inline-flex items-center rounded border border-(--border-color) bg-foreground/[0.03] px-2 py-0.5 font-mono text-[11px] text-foreground/75"
                                >
                                    {k}: {v}
                                </span>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>,
        document.body,
    );
}
