"use client";

import { BookOpen } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMounted } from "@/hooks";
import { useZenReading } from "@/contexts/ZenReadingContext";

/**
 * Desktop-only Header toggle button placed beside OverlayEffectsMenu on post detail pages.
 */
export default function ZenReadingButton() {
    const mounted = useMounted();
    const t = useTranslations("zen");
    const { isZenMode, canUseZenMode, toggleZenMode } = useZenReading();

    if (!mounted || !canUseZenMode) {
        return null;
    }

    return (
        <button
            type="button"
            onClick={toggleZenMode}
            aria-pressed={isZenMode}
            aria-label={isZenMode ? t("exitLabel") : t("enterLabel")}
            title={isZenMode ? t("exitLabel") : t("enterLabel")}
            className={`hidden md:inline-flex flex-none items-center gap-1.5 h-7 px-2.5 rounded-md border text-xs font-medium cursor-pointer transition-colors ${
                isZenMode
                    ? "border-accent/40 bg-accent/15 text-accent"
                    : "border-(--border-color) bg-foreground/[0.03] text-(--foreground-dim) hover:border-accent/40 hover:bg-background-hover hover:text-foreground"
            }`}
        >
            <BookOpen
                className="h-3.5 w-3.5 shrink-0"
                strokeWidth={2.25}
                fill={isZenMode ? "currentColor" : "none"}
            />
            <span className="whitespace-nowrap">{isZenMode ? t("exitButton") : t("buttonLabel")}</span>
        </button>
    );
}
