"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Check, Eye, Flag, Palette, RotateCcw, SlidersHorizontal, Type, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSiteSettings } from "@/contexts/SiteSettingsContext";
import { useToast } from "@/components/ui/Toast";
import { Button } from "@/components/ui/Button";
import ElasticSlider from "@/components/ui/ElasticSlider";
import { DEFAULT_ACCENT_COLOR, DEFAULT_BANNER_CONFIG, SITE_NAME, type BannerConfig } from "@/config/site";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { sanitizeBannerHtml } from "@/lib/sanitize-html";

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

const ACCENT_PRESETS = [
    "#ff6b2b",
    "#e11d48",
    "#f59e0b",
    "#10b981",
    "#0ea5e9",
    "#8b5cf6",
] as const;

type BannerTab = "content" | "appearance" | "behavior";

function normalizeBanner(config?: BannerConfig | null): BannerConfig {
    const src = config ?? DEFAULT_BANNER_CONFIG;
    return {
        ...DEFAULT_BANNER_CONFIG,
        ...src,
        content: typeof src.content === "object" ? { vi: src.content.vi ?? "", en: src.content.en ?? "" } : { vi: String(src.content ?? ""), en: "" },
        buttonText: typeof src.buttonText === "object" ? { vi: src.buttonText.vi ?? "", en: src.buttonText.en ?? "" } : { vi: String(src.buttonText ?? ""), en: "" },
    };
}

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

interface AutoWrapFieldProps {
    id: string;
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    spellCheck?: boolean;
    stripNewlines?: "space" | "none" | false;
    className: string;
}

/** Auto-growing single-value textarea so long strings wrap instead of clipping horizontally. */
function AutoWrapField({
    id,
    value,
    onChange,
    placeholder,
    spellCheck,
    stripNewlines = "space",
    className,
}: AutoWrapFieldProps) {
    const ref = useRef<HTMLTextAreaElement>(null);

    const syncHeight = useCallback(() => {
        const el = ref.current;
        if (!el) return;
        el.style.height = "0px";
        const borderHeight = el.offsetHeight - el.clientHeight;
        el.style.height = `${el.scrollHeight + borderHeight}px`;
    }, []);

    useIsomorphicLayoutEffect(() => {
        syncHeight();
    }, [value, syncHeight]);

    useEffect(() => {
        const el = ref.current;
        if (!el || typeof ResizeObserver === "undefined") return;
        let lastWidth = el.clientWidth;
        const observer = new ResizeObserver(() => {
            if (el.clientWidth !== lastWidth) {
                lastWidth = el.clientWidth;
                syncHeight();
            }
        });
        observer.observe(el);
        return () => observer.disconnect();
    }, [syncHeight]);

    function sanitize(raw: string): string {
        if (!stripNewlines) return raw;
        return raw.replace(/[\r\n]+/g, stripNewlines === "space" ? " " : "");
    }

    return (
        <textarea
            ref={ref}
            id={id}
            rows={1}
            value={value}
            spellCheck={spellCheck}
            placeholder={placeholder}
            onKeyDown={(e) => {
                if (stripNewlines && e.key === "Enter") {
                    e.preventDefault();
                }
            }}
            onChange={(e) => onChange(sanitize(e.target.value))}
            className={`block w-full resize-none overflow-hidden ${className}`}
        />
    );
}

function ColorField({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
    const inputId = useId();
    const pickerValue = HEX_COLOR.test(value) ? value : "#000000";
    const valid = HEX_COLOR.test(value);

    return (
        <div className="flex flex-col gap-1">
            <label htmlFor={inputId} className="text-[11px] font-medium truncate text-foreground/70" title={label}>
                {label}
            </label>
            <div
                className={`flex items-center gap-1.5 rounded-md border bg-background p-1 transition-colors ${
                    valid
                        ? "border-(--border-color) focus-within:border-accent"
                        : "border-red-500/80 focus-within:border-red-500"
                }`}
            >
                <label className="relative h-6 w-6 shrink-0 cursor-pointer overflow-hidden rounded-full border border-(--border-color)/80">
                    <span className="absolute inset-0" style={{ backgroundColor: pickerValue }} />
                    <input
                        type="color"
                        value={pickerValue}
                        onChange={(e) => onChange(e.target.value.toUpperCase())}
                        className="absolute inset-0 cursor-pointer opacity-0"
                        aria-label={label}
                    />
                </label>
                <input
                    id={inputId}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    maxLength={7}
                    spellCheck={false}
                    className="h-6 w-full min-w-0 bg-transparent font-mono text-[11px] uppercase outline-none"
                />
            </div>
        </div>
    );
}

function ToggleSwitch({
    checked,
    onChange,
    label,
}: {
    checked: boolean;
    onChange: (next: boolean) => void;
    label: string;
}) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={label}
            onClick={() => onChange(!checked)}
            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                checked
                    ? "border-accent bg-accent"
                    : "border-(--border-color) bg-foreground/15"
            }`}
        >
            <span
                className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform ${
                    checked ? "translate-x-[18px]" : "translate-x-[2px]"
                }`}
            />
        </button>
    );
}

export default function SiteSettingsSection() {
    const router = useRouter();
    const t = useTranslations("admin");
    const tCommon = useTranslations("common");
    const { accentColor, setAccentColor, bannerConfig, setBannerConfig } = useSiteSettings();
    const { showToast } = useToast();

    const [draft, setDraft] = useState(accentColor);
    const [bannerDraft, setBannerDraft] = useState<BannerConfig>(() => normalizeBanner(bannerConfig));
    const [isSaving, setIsSaving] = useState(false);
    const [editLang, setEditLang] = useState<"vi" | "en">("vi");
    const [bannerTab, setBannerTab] = useState<BannerTab>("content");
    const [isPreviewOpen, setIsPreviewOpen] = useState(false);

    useEscapeKey(() => setIsPreviewOpen(false), isPreviewOpen);

    const bannerContentId = useId();
    const bannerBtnLabelId = useId();
    const bannerBtnLinkId = useId();

    useEffect(() => setDraft(accentColor), [accentColor]);
    useEffect(() => setBannerDraft(normalizeBanner(bannerConfig)), [bannerConfig]);

    const savedBanner = useMemo(() => normalizeBanner(bannerConfig), [bannerConfig]);
    const contentObj = typeof bannerDraft.content === "object" ? bannerDraft.content : { vi: String(bannerDraft.content ?? ""), en: "" };
    const buttonTextObj = typeof bannerDraft.buttonText === "object" ? bannerDraft.buttonText : { vi: String(bannerDraft.buttonText ?? ""), en: "" };

    const isDirty = useMemo(() => {
        return draft.toLowerCase() !== accentColor.toLowerCase()
            || JSON.stringify(bannerDraft) !== JSON.stringify(savedBanner);
    }, [accentColor, bannerDraft, draft, savedBanner]);

    const bannerHexValid = !bannerDraft.enabled || [
        bannerDraft.color1,
        bannerDraft.color2,
        bannerDraft.color3,
        bannerDraft.buttonBgColor,
        bannerDraft.buttonTextColor,
        bannerDraft.buttonBorderColor ?? bannerDraft.buttonBgColor,
    ].every((c) => HEX_COLOR.test(c));

    const isAccentValid = HEX_COLOR.test(draft);
    const isValid = isAccentValid && bannerHexValid;

    function handleDiscard() {
        setDraft(accentColor);
        setBannerDraft(savedBanner);
    }

    async function save() {
        if (!isAccentValid) {
            showToast("warning", t("accentInvalid"));
            return;
        }
        if (!bannerHexValid) {
            showToast("warning", t("accentInvalid"));
            return;
        }
        setIsSaving(true);
        try {
            const response = await fetch("/api/admin/settings", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ accentColor: draft, bannerConfig: bannerDraft }),
            });
            const result = await response.json();
            if (!response.ok || !result.success) throw new Error(result.message || t("settingsSaveError"));
            setAccentColor(result.data.accentColor);
            setDraft(result.data.accentColor);
            setBannerConfig(result.data.bannerConfig);
            setBannerDraft(normalizeBanner(result.data.bannerConfig));
            router.refresh();
            showToast("success", t("bannerSaveSuccess"));
        } catch (error) {
            showToast("error", error instanceof Error ? error.message : t("settingsSaveError"));
        } finally {
            setIsSaving(false);
        }
    }

    const rawPreviewContent = contentObj[editLang] ?? "";
    const sanitizedPreviewHtml = useMemo(
        () => sanitizeBannerHtml(rawPreviewContent),
        [rawPreviewContent],
    );

    const previewColor1 = HEX_COLOR.test(bannerDraft.color1) ? bannerDraft.color1 : DEFAULT_BANNER_CONFIG.color1;
    const previewColor2 = HEX_COLOR.test(bannerDraft.color2) ? bannerDraft.color2 : DEFAULT_BANNER_CONFIG.color2;
    const previewColor3 = HEX_COLOR.test(bannerDraft.color3) ? bannerDraft.color3 : DEFAULT_BANNER_CONFIG.color3;
    const previewBtnBg = HEX_COLOR.test(bannerDraft.buttonBgColor) ? bannerDraft.buttonBgColor : DEFAULT_BANNER_CONFIG.buttonBgColor;
    const previewBtnText = HEX_COLOR.test(bannerDraft.buttonTextColor) ? bannerDraft.buttonTextColor : DEFAULT_BANNER_CONFIG.buttonTextColor;
    const previewBtnBorder = HEX_COLOR.test(bannerDraft.buttonBorderColor ?? "") ? bannerDraft.buttonBorderColor : previewBtnBg;

    return (
        <section className="rounded-xl border border-(--border-color) bg-background/50 backdrop-blur-xs p-5 md:p-6 shadow-xs space-y-6">
            {/* Top Bar — matches Content Management */}
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-(--border-color)/70">
                <div className="min-w-0 flex-1">
                    <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">
                        {t("siteSettingsTitle")}
                    </h2>
                    <p className="text-xs text-foreground/55 mt-0.5">
                        {t("siteSettingsSubtitle")}
                    </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                    {isDirty && (
                        <Button
                            type="button"
                            variant="utility"
                            size="sm"
                            onClick={handleDiscard}
                            disabled={isSaving}
                            icon={<RotateCcw size={13} />}
                            title={t("discardChanges")}
                            aria-label={t("discardChanges")}
                        >
                            <span className="hidden sm:inline">{t("discardChanges")}</span>
                        </Button>
                    )}
                    <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={save}
                        disabled={!isDirty || !isValid || isSaving}
                        isLoading={isSaving}
                        loadingText={t("accentSaving")}
                        icon={<Check size={14} />}
                    >
                        {tCommon("save")}
                    </Button>
                </div>
            </div>

            {/* ── GROUP 1: ACCENT COLOR ── */}
            <section className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <Palette className="h-4 w-4 text-accent" />
                        <h3 className="text-sm font-semibold uppercase tracking-wider text-foreground">
                            {t("appearanceTitle")}
                        </h3>
                        <span className="rounded-full border border-accent/30 bg-accent/10 px-2 py-0.5 font-mono text-[11px] font-medium uppercase text-accent">
                            {isAccentValid ? draft : accentColor}
                        </span>
                    </div>
                </div>

                <div className="rounded-xl border border-(--border-color) bg-foreground/[0.03] p-4 space-y-3.5">
                    <p className="text-xs text-foreground/60 leading-relaxed">
                        {t("appearanceDescription")}
                    </p>

                    <div className="flex items-center gap-2.5">
                        <label
                            className="relative h-9 w-9 shrink-0 cursor-pointer overflow-hidden rounded-full border border-(--border-color) shadow-2xs"
                            title={t("accentPickerLabel")}
                        >
                            <span className="absolute inset-0" style={{ backgroundColor: isAccentValid ? draft : accentColor }} />
                            <input
                                type="color"
                                value={isAccentValid ? draft : accentColor}
                                onChange={(event) => setDraft(event.target.value.toUpperCase())}
                                className="absolute inset-0 cursor-pointer opacity-0"
                                aria-label={t("accentPickerLabel")}
                            />
                        </label>
                        <input
                            value={draft}
                            onChange={(event) => setDraft(event.target.value)}
                            maxLength={7}
                            spellCheck={false}
                            aria-label={t("accentHexLabel")}
                            className={`h-9 min-w-0 flex-1 rounded-lg border bg-background px-3 font-mono text-sm uppercase outline-none focus:ring-1 ${
                                isAccentValid
                                    ? "border-(--border-color) focus:border-accent focus:ring-accent"
                                    : "border-red-500 focus:ring-red-500"
                            }`}
                        />
                        <button
                            type="button"
                            onClick={() => setDraft(DEFAULT_ACCENT_COLOR)}
                            disabled={draft.toLowerCase() === DEFAULT_ACCENT_COLOR.toLowerCase()}
                            title={t("accentResetDefault")}
                            aria-label={t("accentResetDefault")}
                            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-(--border-color) bg-background text-foreground/65 transition-colors hover:border-accent hover:text-accent disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                        >
                            <RotateCcw className="h-3.5 w-3.5" />
                        </button>
                    </div>

                    {/* Quick Preset Swatches */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="text-[11px] font-medium text-foreground/55">{t("accentPresets")}</span>
                        <div className="flex items-center gap-2">
                            {ACCENT_PRESETS.map((preset) => {
                                const selected = draft.toLowerCase() === preset.toLowerCase();
                                return (
                                    <button
                                        key={preset}
                                        type="button"
                                        onClick={() => setDraft(preset.toUpperCase())}
                                        aria-label={preset}
                                        aria-pressed={selected}
                                        title={preset.toUpperCase()}
                                        className={`h-6 w-6 rounded-full cursor-pointer transition-transform hover:scale-110 ${
                                            selected
                                                ? "ring-2 ring-foreground ring-offset-2 ring-offset-background scale-105"
                                                : "border border-white/20"
                                        }`}
                                        style={{ backgroundColor: preset }}
                                    />
                                );
                            })}
                        </div>
                    </div>
                </div>
            </section>

            <hr className="border-(--border-color)/70" />

            {/* ── GROUP 2: ANNOUNCEMENT BANNER ── */}
            <section className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                        <Flag className="h-4 w-4 shrink-0 text-accent" />
                        <h3 className="text-sm font-semibold uppercase tracking-wider text-foreground">
                            {t("bannerTitle")}
                        </h3>
                        <span
                            className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                                bannerDraft.enabled
                                    ? "border-emerald-500/35 bg-emerald-500/12 text-emerald-500"
                                    : "border-(--border-color) bg-foreground/5 text-foreground/50"
                            }`}
                        >
                            {bannerDraft.enabled ? t("bannerStatusOn") : t("bannerStatusOff")}
                        </span>
                    </div>

                    <ToggleSwitch
                        checked={bannerDraft.enabled}
                        onChange={(next) => setBannerDraft({ ...bannerDraft, enabled: next })}
                        label={t("bannerEnabled")}
                    />
                </div>

                <div className="rounded-xl border border-(--border-color) bg-foreground/[0.03] p-4 space-y-4">
                    <p className="text-xs text-foreground/60 leading-relaxed">
                        {bannerDraft.enabled ? t("bannerDescription") : t("bannerDisabledHint")}
                    </p>

                    {bannerDraft.enabled && (
                        <>
                            {/* Preview Trigger Button */}
                            <button
                                type="button"
                                onClick={() => setIsPreviewOpen(true)}
                                className="group flex w-full items-center justify-between gap-3 rounded-lg border border-(--border-color) bg-background/70 px-3 py-2 text-left transition-all hover:border-accent hover:bg-accent/8 cursor-pointer"
                            >
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <Eye size={14} className="shrink-0 text-accent" />
                                    <span className="truncate text-xs font-medium text-foreground group-hover:text-accent transition-colors">
                                        {t("bannerClickToPreview")}
                                    </span>
                                </div>
                                <span
                                    className="h-2.5 w-16 shrink-0 rounded-full bg-no-repeat ring-1 ring-inset ring-white/15 shadow-2xs"
                                    style={{
                                        backgroundImage: `linear-gradient(to right, ${previewColor1}, ${previewColor2}, ${previewColor3})`,
                                    }}
                                    aria-hidden="true"
                                />
                            </button>

                            {/* Segmented Sub-tabs */}
                            <div
                                role="tablist"
                                aria-label={t("bannerTitle")}
                                className="grid grid-cols-3 rounded-lg border border-(--border-color) bg-foreground/5 p-0.5 text-xs"
                            >
                                {(
                                    [
                                        { id: "content", icon: Type, label: t("bannerTabContent") },
                                        { id: "appearance", icon: Palette, label: t("bannerTabAppearance") },
                                        { id: "behavior", icon: SlidersHorizontal, label: t("bannerTabBehavior") },
                                    ] as const
                                ).map(({ id, icon: TabIcon, label }) => {
                                    const active = bannerTab === id;
                                    return (
                                        <button
                                            key={id}
                                            type="button"
                                            role="tab"
                                            aria-selected={active}
                                            onClick={() => setBannerTab(id)}
                                            className={`flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 transition-colors cursor-pointer ${
                                                active
                                                    ? "bg-background text-foreground font-semibold shadow-xs"
                                                    : "text-foreground/60 hover:text-foreground"
                                            }`}
                                        >
                                            <TabIcon size={12} />
                                            <span className="truncate">{label}</span>
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Tab 1: Content & CTA */}
                            {bannerTab === "content" && (
                                <div className="space-y-3">
                                    <div className="space-y-1.5">
                                        <div className="flex items-center justify-between gap-2">
                                            <label htmlFor={bannerContentId} className="text-xs font-medium text-foreground/80">
                                                {t("bannerContent")}
                                            </label>
                                            <div
                                                role="group"
                                                aria-label={t("bannerEditLang")}
                                                className="inline-flex rounded-md border border-(--border-color) bg-background p-0.5 text-[11px]"
                                            >
                                                {(["vi", "en"] as const).map((lang) => {
                                                    const selected = editLang === lang;
                                                    const hasContent = Boolean(contentObj[lang]?.trim());
                                                    return (
                                                        <button
                                                            key={lang}
                                                            type="button"
                                                            onClick={() => setEditLang(lang)}
                                                            aria-pressed={selected}
                                                            className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-semibold uppercase transition-colors cursor-pointer ${
                                                                selected
                                                                    ? "bg-accent text-white"
                                                                    : "text-foreground/60 hover:text-foreground"
                                                            }`}
                                                        >
                                                            <span>{lang}</span>
                                                            {hasContent && !selected && (
                                                                <span className="h-1 w-1 rounded-full bg-accent" aria-hidden="true" />
                                                            )}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                        <AutoWrapField
                                            id={bannerContentId}
                                            value={contentObj[editLang]}
                                            onChange={(nextValue) =>
                                                setBannerDraft({
                                                    ...bannerDraft,
                                                    content: { ...contentObj, [editLang]: nextValue },
                                                })
                                            }
                                            stripNewlines="space"
                                            placeholder={t("bannerContentPlaceholder")}
                                            className="min-h-9 rounded-md border border-(--border-color) bg-background px-3 py-2 text-sm leading-snug break-words outline-none focus:border-accent focus:ring-1 focus:ring-accent"
                                        />
                                    </div>

                                    {/* CTA Button Subsection */}
                                    <div className="rounded-lg border border-(--border-color)/70 bg-background/40 p-3 space-y-3">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs font-medium text-foreground">
                                                {t("bannerShowButton")}
                                            </span>
                                            <ToggleSwitch
                                                checked={bannerDraft.hasButton}
                                                onChange={(next) => setBannerDraft({ ...bannerDraft, hasButton: next })}
                                                label={t("bannerShowButton")}
                                            />
                                        </div>

                                        {bannerDraft.hasButton && (
                                            <div className="space-y-2.5 pt-2.5 border-t border-(--border-color)/50">
                                                <div className="flex flex-col gap-1">
                                                    <label htmlFor={bannerBtnLabelId} className="text-[11px] font-medium text-foreground/75">
                                                        {t("bannerButtonText")} ({editLang.toUpperCase()})
                                                    </label>
                                                    <AutoWrapField
                                                        id={bannerBtnLabelId}
                                                        value={buttonTextObj[editLang]}
                                                        onChange={(nextValue) =>
                                                            setBannerDraft({
                                                                ...bannerDraft,
                                                                buttonText: { ...buttonTextObj, [editLang]: nextValue },
                                                            })
                                                        }
                                                        stripNewlines="space"
                                                        className="min-h-8 rounded-md border border-(--border-color) bg-background px-2.5 py-1.5 text-xs leading-snug break-words outline-none focus:border-accent focus:ring-1 focus:ring-accent"
                                                    />
                                                </div>
                                                <div className="flex flex-col gap-1">
                                                    <label htmlFor={bannerBtnLinkId} className="text-[11px] font-medium text-foreground/75">
                                                        {t("bannerButtonLink")}
                                                    </label>
                                                    <AutoWrapField
                                                        id={bannerBtnLinkId}
                                                        value={bannerDraft.buttonLink}
                                                        onChange={(nextValue) => setBannerDraft({ ...bannerDraft, buttonLink: nextValue })}
                                                        stripNewlines="none"
                                                        spellCheck={false}
                                                        placeholder="https://..."
                                                        className="min-h-8 rounded-md border border-(--border-color) bg-background px-2.5 py-1.5 font-mono text-xs leading-snug break-all outline-none focus:border-accent focus:ring-1 focus:ring-accent"
                                                    />
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* Tab 2: Colors & Styling */}
                            {bannerTab === "appearance" && (
                                <div className="space-y-4">
                                    <div className="space-y-1.5">
                                        <span className="block text-xs font-medium text-foreground/80">
                                            {t("bannerGradient")}
                                        </span>
                                        <div className="grid grid-cols-3 gap-2">
                                            {(["color1", "color2", "color3"] as const).map((key, idx) => (
                                                <ColorField
                                                    key={key}
                                                    label={t("bannerGradientColor", { index: idx + 1 })}
                                                    value={bannerDraft[key]}
                                                    onChange={(v) => setBannerDraft({ ...bannerDraft, [key]: v })}
                                                />
                                            ))}
                                        </div>
                                    </div>

                                    {bannerDraft.hasButton && (
                                        <div className="space-y-3 pt-3 border-t border-(--border-color)/50">
                                            <div className="space-y-1.5">
                                                <span className="block text-xs font-medium text-foreground/80">
                                                    {t("bannerButtonStyle")}
                                                </span>
                                                <div className="grid grid-cols-3 gap-2">
                                                    <ColorField
                                                        label={t("bannerButtonBg")}
                                                        value={bannerDraft.buttonBgColor}
                                                        onChange={(v) => setBannerDraft({ ...bannerDraft, buttonBgColor: v })}
                                                    />
                                                    <ColorField
                                                        label={t("bannerButtonColor")}
                                                        value={bannerDraft.buttonTextColor}
                                                        onChange={(v) => setBannerDraft({ ...bannerDraft, buttonTextColor: v })}
                                                    />
                                                    <ColorField
                                                        label={t("bannerButtonBorder")}
                                                        value={bannerDraft.buttonBorderColor ?? bannerDraft.buttonBgColor}
                                                        onChange={(v) => setBannerDraft({ ...bannerDraft, buttonBorderColor: v })}
                                                    />
                                                </div>
                                            </div>

                                            <div className="space-y-1">
                                                <div className="flex items-center justify-between text-[11px]">
                                                    <span className="font-medium text-foreground/70">{t("bannerButtonOpacity")}</span>
                                                    <span className="font-mono text-[11px] text-accent">{bannerDraft.buttonOpacity ?? 100}%</span>
                                                </div>
                                                <ElasticSlider
                                                    value={bannerDraft.buttonOpacity ?? 100}
                                                    startingValue={0}
                                                    maxValue={100}
                                                    isStepped
                                                    stepSize={5}
                                                    unit="%"
                                                    onChange={(v) => setBannerDraft({ ...bannerDraft, buttonOpacity: v })}
                                                />
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Tab 3: Display Behavior */}
                            {bannerTab === "behavior" && (
                                <div className="space-y-4">
                                    <div className="space-y-1">
                                        <div className="flex items-center justify-between text-xs">
                                            <span className="font-medium text-foreground/80">{t("bannerHeight")}</span>
                                            <span className="font-mono text-[11px] text-accent">{bannerDraft.height} px</span>
                                        </div>
                                        <ElasticSlider
                                            value={bannerDraft.height}
                                            startingValue={24}
                                            maxValue={150}
                                            isStepped
                                            stepSize={2}
                                            unit="px"
                                            onChange={(v) => setBannerDraft({ ...bannerDraft, height: v })}
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <div className="flex items-center justify-between text-xs">
                                            <span className="font-medium text-foreground/80">{t("bannerCooldown")}</span>
                                            <span className="font-mono text-[11px] text-accent">{bannerDraft.cooldownMinutes}m</span>
                                        </div>
                                        <ElasticSlider
                                            value={bannerDraft.cooldownMinutes}
                                            startingValue={0}
                                            maxValue={1440}
                                            isStepped
                                            stepSize={15}
                                            unit="m"
                                            onChange={(v) => setBannerDraft({ ...bannerDraft, cooldownMinutes: v })}
                                        />
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>
            </section>

            {/* Full-Width Banner Preview Overlay */}
            {isPreviewOpen && typeof document !== "undefined" && createPortal(
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label={t("bannerPreviewLabel")}
                    className="fixed inset-0 z-200 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
                    onClick={() => setIsPreviewOpen(false)}
                >
                    {/* Top-right floating controls (matching ShareQRPopup) */}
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
                                        onClick={() => setEditLang(lang)}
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
                            onClick={() => setIsPreviewOpen(false)}
                            className="p-3 rounded-full bg-background/90 border border-(--border-color) hover:bg-red-500/40 hover:border-red-500 cursor-pointer transition-colors"
                            title={tCommon("close")}
                            aria-label={tCommon("close")}
                        >
                            <X className="w-5 h-5" strokeWidth={3} />
                        </button>
                    </div>

                    {/* Full-width Browser Preview */}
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

                        {/* Simulated Header context strip */}
                        <div className="flex h-10 items-center justify-between border-b border-(--border-color) bg-background px-6 text-xs text-foreground/60">
                            <span className="font-semibold tracking-wider text-foreground uppercase">{SITE_NAME}</span>
                            <span className="font-mono text-[11px] text-foreground/45">
                                {t("bannerPreviewLabel")} · {bannerDraft.height}px · {editLang.toUpperCase()}
                            </span>
                        </div>
                    </div>
                </div>,
                document.body,
            )}
        </section>
    );
}
