"use client";

import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { DEFAULT_BANNER_CONFIG, SITE_NAME, type BannerConfig } from "@/config/site";
import { HEX_COLOR_RE } from "./SiteSettingsFields";

interface BannerPreviewModalProps {
    isOpen: boolean;
    bannerDraft: BannerConfig;
    sanitizedPreviewHtml: string;
    buttonTextObj: { vi: string; en: string };
    editLang: "vi" | "en";
    onChangeLang: (lang: "vi" | "en") => void;
    onClose: () => void;
}

/**
 * Full-width browser preview modal for the top announcement banner.
 */
export default function BannerPreviewModal({
    isOpen,
    bannerDraft,
    sanitizedPreviewHtml,
    buttonTextObj,
    editLang,
    onChangeLang,
    onClose,
}: BannerPreviewModalProps) {
    const t = useTranslations("admin");
    const tCommon = useTranslations("common");

    if (!isOpen || typeof document === "undefined") return null;

    const previewColor1 = HEX_COLOR_RE.test(bannerDraft.color1) ? bannerDraft.color1 : DEFAULT_BANNER_CONFIG.color1;
    const previewColor2 = HEX_COLOR_RE.test(bannerDraft.color2) ? bannerDraft.color2 : DEFAULT_BANNER_CONFIG.color2;
    const previewColor3 = HEX_COLOR_RE.test(bannerDraft.color3) ? bannerDraft.color3 : DEFAULT_BANNER_CONFIG.color3;
    const previewBtnBg = HEX_COLOR_RE.test(bannerDraft.buttonBgColor) ? bannerDraft.buttonBgColor : DEFAULT_BANNER_CONFIG.buttonBgColor;
    const previewBtnText = HEX_COLOR_RE.test(bannerDraft.buttonTextColor) ? bannerDraft.buttonTextColor : DEFAULT_BANNER_CONFIG.buttonTextColor;
    const previewBtnBorder = HEX_COLOR_RE.test(bannerDraft.buttonBorderColor ?? "") ? bannerDraft.buttonBorderColor : previewBtnBg;

    return createPortal(
        <div
            role="dialog"
            aria-modal="true"
            aria-label={t("bannerPreviewLabel")}
            className="fixed inset-0 z-200 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
            onClick={onClose}
        >
            <div
                className="absolute top-4 right-4 z-10 flex items-center gap-2"
                onClick={(e) => e.stopPropagation()}
            >
                <div
                    role="group"
                    aria-label={t("bannerEditLang")}
                    className="inline-flex items-center rounded-full border border-(--border-color) bg-background/90 p-1 text-xs"
                >
                    {(["vi", "en"] as const).map((lang) => {
                        const selected = editLang === lang;
                        return (
                            <button
                                key={lang}
                                type="button"
                                onClick={() => onChangeLang(lang)}
                                aria-pressed={selected}
                                className={`rounded-full px-2.5 py-1 font-semibold uppercase transition-colors cursor-pointer ${
                                    selected
                                        ? "bg-accent text-white"
                                        : "text-foreground/70 hover:text-foreground"
                                }`}
                            >
                                {lang}
                            </button>
                        );
                    })}
                </div>
                <button
                    type="button"
                    onClick={onClose}
                    className="p-3 rounded-full bg-background/90 border border-(--border-color) hover:bg-red-500/40 hover:border-red-500 cursor-pointer transition-colors"
                    title={tCommon("close")}
                    aria-label={tCommon("close")}
                >
                    <X className="w-5 h-5" strokeWidth={3} />
                </button>
            </div>

            <div
                className="w-full max-w-6xl overflow-hidden rounded-xl border border-(--border-color) bg-background shadow-2xl"
                onClick={(e) => e.stopPropagation()}
            >
                <div
                    className="flex items-center px-3 py-1 text-sm text-white/90"
                    style={{
                        background: `linear-gradient(to right, ${previewColor1}, ${previewColor2}, ${previewColor3})`,
                        minHeight: `${bannerDraft.height}px`,
                    }}
                >
                    <div className="min-w-0 flex-1 text-center">
                        <div className="inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
                            <span dangerouslySetInnerHTML={{ __html: sanitizedPreviewHtml || "&nbsp;" }} />
                            {bannerDraft.hasButton && (
                                <span
                                    style={{
                                        backgroundColor: `color-mix(in srgb, ${previewBtnBg} ${bannerDraft.buttonOpacity ?? 100}%, transparent)`,
                                        borderColor: previewBtnBorder,
                                        borderWidth: "1.5px",
                                        color: previewBtnText,
                                    }}
                                    className="rounded-[7px] border-[1.5px] px-3 py-0.5 text-xs"
                                >
                                    {buttonTextObj[editLang] || "..."}
                                </span>
                            )}
                        </div>
                    </div>
                    <span className="ml-2 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded opacity-75" aria-hidden="true">
                        <X className="h-4 w-4" />
                    </span>
                </div>

                <div className="flex h-10 items-center justify-between border-b border-(--border-color) bg-background px-6 text-xs text-foreground/60">
                    <span className="font-semibold tracking-wider text-foreground uppercase">{SITE_NAME}</span>
                    <span className="font-mono text-[11px] text-foreground/45">
                        {t("bannerPreviewLabel")} · {bannerDraft.height}px · {editLang.toUpperCase()}
                    </span>
                </div>
            </div>
        </div>,
        document.body,
    );
}
