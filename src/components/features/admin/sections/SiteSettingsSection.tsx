"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { Check, Code2, Eye, Flag, Palette, RotateCcw, SlidersHorizontal, Type, Upload } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSiteSettings } from "@/contexts/SiteSettingsContext";
import { useToast } from "@/components/ui/Toast";
import { Button } from "@/components/ui/Button";
import ToggleSwitch from "@/components/ui/ToggleSwitch";
import ElasticSlider from "@/components/ui/ElasticSlider";
import { DEFAULT_ACCENT_COLOR, DEFAULT_BANNER_CONFIG, type BannerConfig } from "@/config/site";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { sanitizeBannerHtml } from "@/lib/sanitize-html";
import { serializeSiteSettingsYaml } from "@/lib/presets-yaml";
import {
    AutoWrapField,
    ColorField,
    HEX_COLOR_RE,
} from "@/components/features/admin/site-settings/SiteSettingsFields";
import BannerPreviewModal from "@/components/features/admin/site-settings/BannerPreviewModal";

const SiteSettingsYamlModal = dynamic(
    () => import("@/components/features/admin/modals/SiteSettingsYamlModal"),
    { ssr: false },
);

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
    const [yamlModal, setYamlModal] = useState<{ mode: "add" | "edit"; yaml: string } | null>(null);
    const fileInputRef = useRef<HTMLInputElement | null>(null);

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
    ].every((c) => HEX_COLOR_RE.test(c));

    const isAccentValid = HEX_COLOR_RE.test(draft);
    const isValid = isAccentValid && bannerHexValid;

    function handleDiscard() {
        setDraft(accentColor);
        setBannerDraft(savedBanner);
    }

    async function save() {
        if (!isAccentValid || !bannerHexValid) {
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

    async function handleUploadYamlFile(file: File | undefined) {
        if (!file) return;
        try {
            const text = await file.text();
            setYamlModal({ mode: "add", yaml: text });
        } catch {
            showToast("error", t("settingsSaveError"));
        }
    }

    const rawPreviewContent = contentObj[editLang] ?? "";
    const sanitizedPreviewHtml = useMemo(
        () => sanitizeBannerHtml(rawPreviewContent),
        [rawPreviewContent],
    );

    const previewColor1 = HEX_COLOR_RE.test(bannerDraft.color1) ? bannerDraft.color1 : DEFAULT_BANNER_CONFIG.color1;
    const previewColor2 = HEX_COLOR_RE.test(bannerDraft.color2) ? bannerDraft.color2 : DEFAULT_BANNER_CONFIG.color2;
    const previewColor3 = HEX_COLOR_RE.test(bannerDraft.color3) ? bannerDraft.color3 : DEFAULT_BANNER_CONFIG.color3;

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

                            {bannerTab === "appearance" && (
                                <div className="space-y-4">
                                    <div className="space-y-1.5">
                                        <span className="block text-xs font-medium text-foreground/80">
                                            {t("bannerGradient")}
                                        </span>
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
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
                                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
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
                                            <span className="font-mono text-[11px] text-accent">
                                                {t("minutesShort", { count: bannerDraft.cooldownMinutes })}
                                            </span>
                                        </div>
                                        <ElasticSlider
                                            value={bannerDraft.cooldownMinutes}
                                            startingValue={0}
                                            maxValue={1440}
                                            isStepped
                                            stepSize={15}
                                            unit={t("minuteUnitShort")}
                                            onChange={(v) => setBannerDraft({ ...bannerDraft, cooldownMinutes: v })}
                                        />
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>
            </section>

            {/* Footer YAML tools */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-(--border-color)/70">
                <input
                    ref={fileInputRef}
                    type="file"
                    accept=".yaml,.yml,text/yaml,application/x-yaml"
                    className="hidden"
                    onChange={(e) => {
                        void handleUploadYamlFile(e.target.files?.[0]);
                        e.target.value = "";
                    }}
                />
                <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    icon={<Code2 size={13} />}
                    onClick={() =>
                        setYamlModal({
                            mode: "edit",
                            yaml: serializeSiteSettingsYaml({
                                accentColor: isAccentValid ? draft : accentColor,
                                banner: bannerDraft,
                            }),
                        })
                    }
                >
                    {t("siteSettingsEditYaml")}
                </Button>
                <Button
                    type="button"
                    variant="cancel"
                    size="xs"
                    icon={<Upload size={13} />}
                    onClick={() => fileInputRef.current?.click()}
                >
                    {t("overlayEffectsUploadYaml")}
                </Button>
            </div>

            <BannerPreviewModal
                isOpen={isPreviewOpen}
                bannerDraft={bannerDraft}
                sanitizedPreviewHtml={sanitizedPreviewHtml}
                buttonTextObj={buttonTextObj}
                editLang={editLang}
                onChangeLang={setEditLang}
                onClose={() => setIsPreviewOpen(false)}
            />

            {yamlModal && (
                <SiteSettingsYamlModal
                    mode={yamlModal.mode}
                    initialYaml={yamlModal.yaml}
                    onClose={() => setYamlModal(null)}
                    onSaved={(updated) => {
                        setAccentColor(updated.accentColor);
                        setDraft(updated.accentColor);
                        setBannerConfig(updated.bannerConfig);
                        setBannerDraft(normalizeBanner(updated.bannerConfig));
                        router.refresh();
                    }}
                />
            )}
        </section>
    );
}
