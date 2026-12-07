"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
    Bookmark,
    Check,
    ChevronLeft,
    ChevronRight,
    Code2,
    Download,
    LayoutGrid,
    LayoutList,
    Play,
    Plus,
    Search,
    Trash2,
    Upload,
    X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { useAdminCache } from "@/contexts/AdminCacheContext";
import { useSiteSettings } from "@/contexts/SiteSettingsContext";
import { useOverlayEffects } from "@/contexts/OverlayEffectsContext";
import {
    DEFAULT_OVERLAY_GLOBAL_CONFIG,
    toPublicOverlayEffectsConfig,
    type OverlayEffectsStore,
} from "@/config/overlay-effects";
import {
    DEFAULT_CONFIGURATION_PRESETS_STORE,
    type ConfigurationPresetsStore,
    type StoredConfigurationPreset,
} from "@/config/presets";
import {
    buildPresetYamlFromCurrentState,
    isPresetCurrentlyActive,
} from "@/lib/presets-yaml";
import type { AppliedPresetResult } from "@/lib/site-settings";
import OverlayDeleteModal from "@/components/features/admin/overlay-effects/OverlayDeleteModal";

const ConfigurationPresetYamlModal = dynamic(
    () => import("@/components/features/admin/modals/ConfigurationPresetYamlModal"),
    { ssr: false },
);

const CARD_PAGE_SIZE = 3;
const COMPACT_PAGE_SIZE = 8;
const VIEW_MODE_STORAGE_KEY = "helios-admin-presets-view-mode";

type ModalEditorState =
    | { mode: "add"; yaml: string }
    | { mode: "edit"; item: StoredConfigurationPreset };

/**
 * Admin panel for storing, editing, uploading, and applying Configuration Presets (`presets/v1`).
 */
export default function ConfigurationPresetsSection() {
    const router = useRouter();
    const t = useTranslations("admin");
    const tCommon = useTranslations("common");
    const { showToast } = useToast();
    const { accentColor, setAccentColor, bannerConfig, setBannerConfig } = useSiteSettings();
    const { config: overlayPublicConfig, setConfig: setOverlayPublicConfig } = useOverlayEffects();
    const {
        overlayEffectsStore,
        setOverlayEffectsStore,
        hasLoadedOverlayEffects,
        ensureOverlayEffectsLoaded,
        presetsStore,
        setPresetsStore,
        isPresetsLoading,
        hasLoadedPresets,
        ensurePresetsLoaded,
    } = useAdminCache();

    const store = useMemo<ConfigurationPresetsStore>(
        () => presetsStore ?? DEFAULT_CONFIGURATION_PRESETS_STORE,
        [presetsStore],
    );

    const liveOverlayStore = useMemo<OverlayEffectsStore>(
        () =>
            overlayEffectsStore ?? {
                version: 2,
                enabled: overlayPublicConfig.enabled,
                mediaRevision: overlayPublicConfig.mediaRevision,
                global: overlayPublicConfig.global ?? DEFAULT_OVERLAY_GLOBAL_CONFIG,
                items: [],
            },
        [
            overlayEffectsStore,
            overlayPublicConfig.enabled,
            overlayPublicConfig.global,
            overlayPublicConfig.mediaRevision,
        ],
    );

    const [searchQuery, setSearchQuery] = useState("");
    const [page, setPage] = useState(1);
    const [viewMode, setViewMode] = useState<"card" | "compact">("card");
    const [applyingId, setApplyingId] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [editorModal, setEditorModal] = useState<ModalEditorState | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<StoredConfigurationPreset | null>(null);
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    useEscapeKey(() => setDeleteTarget(null), Boolean(deleteTarget) && !isDeleting);

    useEffect(() => {
        if (typeof window === "undefined") return;
        const stored = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY);
        if (stored === "compact" || stored === "card") {
            setViewMode(stored);
        }
    }, []);

    useEffect(() => {
        if (hasLoadedPresets) return;
        void ensurePresetsLoaded();
    }, [ensurePresetsLoaded, hasLoadedPresets]);

    useEffect(() => {
        if (hasLoadedOverlayEffects) return;
        void ensureOverlayEffectsLoaded();
    }, [ensureOverlayEffectsLoaded, hasLoadedOverlayEffects]);

    function syncAppliedState(applied: AppliedPresetResult) {
        setAccentColor(applied.accentColor);
        setBannerConfig(applied.bannerConfig);
        setOverlayEffectsStore(applied.overlayStore);
        setOverlayPublicConfig(toPublicOverlayEffectsConfig(applied.overlayStore));
        router.refresh();
    }

    function toggleViewMode() {
        setViewMode((prev) => {
            const next = prev === "card" ? "compact" : "card";
            if (typeof window !== "undefined") {
                try {
                    window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, next);
                } catch {
                    // Ignore storage write errors
                }
            }
            return next;
        });
        setPage(1);
    }

    function handleSaveCurrent() {
        const suffix = store.items.length + 1;
        const defaultName = `preset-${suffix}`;
        const yaml = buildPresetYamlFromCurrentState(defaultName, {
            accentColor,
            bannerConfig,
            overlayStore: liveOverlayStore,
        });
        setEditorModal({ mode: "add", yaml });
    }

    async function handleApplyPreset(item: StoredConfigurationPreset) {
        setApplyingId(item.id);
        try {
            const res = await fetch("/api/admin/presets", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "apply", id: item.id }),
            });
            const json = await res.json();
            if (!res.ok || !json.success || !json.data) {
                throw new Error(json.message || t("presetsApplyError"));
            }
            const applied = json.data as AppliedPresetResult;
            syncAppliedState(applied);
            if (applied.skippedEffects.length > 0) {
                showToast("warning", t("presetsAppliedWithSkipped", { effects: applied.skippedEffects.join(", ") }));
            } else {
                showToast("success", t("presetsApplied", { name: item.manifest.metadata.name }));
            }
        } catch (err) {
            showToast("error", err instanceof Error ? err.message : t("presetsApplyError"));
        } finally {
            setApplyingId(null);
        }
    }

    async function handleConfirmDelete() {
        if (!deleteTarget) return;
        setIsDeleting(true);
        try {
            const res = await fetch(`/api/admin/presets?id=${encodeURIComponent(deleteTarget.id)}`, {
                method: "DELETE",
            });
            const json = await res.json();
            if (!res.ok || !json.success || !json.data?.store) {
                throw new Error(json.message || t("presetsDeleteError"));
            }
            setPresetsStore(json.data.store as ConfigurationPresetsStore);
            setDeleteTarget(null);
            showToast("success", t("presetsDeleted"));
        } catch (err) {
            showToast("error", err instanceof Error ? err.message : t("presetsDeleteError"));
        } finally {
            setIsDeleting(false);
        }
    }

    async function handleUploadSelectedFile(file: File | undefined) {
        if (!file) return;
        try {
            const text = await file.text();
            setEditorModal({ mode: "add", yaml: text });
        } catch {
            showToast("error", t("presetsLoadError"));
        }
    }

    function handleDownloadItemYaml(item: StoredConfigurationPreset) {
        const slug = item.manifest.metadata.name.toLowerCase().replace(/[^a-z0-9-_]+/g, "-") || "site-preset";
        const blob = new Blob([item.yaml], { type: "text/yaml;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = `${slug}.yaml`;
        anchor.click();
        URL.revokeObjectURL(url);
    }

    const filteredItems = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return store.items;
        return store.items.filter((item) => {
            const { name, description, labels } = item.manifest.metadata;
            if (name.toLowerCase().includes(q)) return true;
            if (description && description.toLowerCase().includes(q)) return true;
            return Object.entries(labels).some(
                ([k, v]) => k.toLowerCase().includes(q) || v.toLowerCase().includes(q),
            );
        });
    }, [searchQuery, store.items]);

    const pageSize = viewMode === "compact" ? COMPACT_PAGE_SIZE : CARD_PAGE_SIZE;
    const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
    const currentPage = Math.min(page, totalPages);
    const paginatedItems = useMemo(
        () => filteredItems.slice((currentPage - 1) * pageSize, currentPage * pageSize),
        [currentPage, filteredItems, pageSize],
    );

    const existingPresetNamesForModal = useMemo(() => {
        if (!editorModal) return [];
        if (editorModal.mode === "add") {
            return store.items.map((i) => i.manifest.metadata.name);
        }
        return store.items
            .filter((i) => i.id !== editorModal.item.id)
            .map((i) => i.manifest.metadata.name);
    }, [editorModal, store.items]);

    const existingOverlayNames = useMemo(
        () => liveOverlayStore.items.map((i) => i.manifest.metadata.name),
        [liveOverlayStore.items],
    );

    const hasOverlayStoreReady = Boolean(overlayEffectsStore);

    return (
        <section
            aria-label={t("presetsTitle")}
            className="rounded-xl border border-(--border-color) bg-background/50 backdrop-blur-xs p-5 md:p-6 shadow-xs flex flex-1 flex-col gap-4"
        >
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between pb-3 border-b border-(--border-color)/70">
                <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 min-w-0">
                        <Bookmark size={15} className="text-accent shrink-0" />
                        <h2 className="text-sm font-bold uppercase tracking-wider text-foreground truncate">
                            {t("presetsTitle")}
                        </h2>
                        <span className="inline-flex shrink-0 items-center rounded-md border border-(--border-color) bg-foreground/5 px-1.5 py-0.5 text-[10px] font-semibold text-foreground/65">
                            {store.items.length}
                        </span>
                    </div>
                    <p className="mt-1 text-xs text-foreground/60 leading-relaxed">
                        {t("presetsSubtitle")}
                    </p>
                </div>

                <Button
                    variant="primary"
                    size="xs"
                    icon={<Plus size={13} />}
                    onClick={handleSaveCurrent}
                    className="shrink-0 self-start sm:self-auto"
                >
                    {t("presetsSaveCurrent")}
                </Button>
            </div>

            {store.items.length > 0 && (
                <div className="relative">
                    <Search size={13} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-foreground/45" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => {
                            setSearchQuery(e.target.value);
                            setPage(1);
                        }}
                        placeholder={t("presetsSearchPlaceholder")}
                        aria-label={t("presetsSearchPlaceholder")}
                        className="h-8 w-full rounded-lg border border-(--border-color) bg-background/70 pl-8 pr-8 text-xs text-foreground placeholder:text-foreground/40 outline-none focus:border-accent"
                    />
                    {searchQuery && (
                        <button
                            type="button"
                            aria-label={tCommon("close")}
                            onClick={() => {
                                setSearchQuery("");
                                setPage(1);
                            }}
                            className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-foreground/45 hover:text-foreground cursor-pointer"
                        >
                            <X size={12} />
                        </button>
                    )}
                </div>
            )}

            <div className="space-y-2.5 flex-1">
                {isPresetsLoading && !hasLoadedPresets ? (
                    <div className="py-6 text-center text-xs text-foreground/50">{t("presetsLoading")}</div>
                ) : store.items.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-(--border-color) py-7 px-4 text-center">
                        <p className="text-xs text-foreground/55">{t("presetsEmpty")}</p>
                    </div>
                ) : filteredItems.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-(--border-color) py-6 px-4 text-center">
                        <p className="text-xs text-foreground/55">{t("presetsNoMatch")}</p>
                    </div>
                ) : viewMode === "compact" ? (
                    <div className="divide-y divide-(--border-color)/70 rounded-lg border border-(--border-color)/80 bg-background/60">
                        {paginatedItems.map((item) => {
                            const { name } = item.manifest.metadata;
                            const { siteSettings } = item.manifest.spec;
                            const isCurrent = hasOverlayStoreReady && isPresetCurrentlyActive(item, {
                                accentColor,
                                bannerConfig,
                                overlayStore: liveOverlayStore,
                            });

                            return (
                                <div
                                    key={item.id}
                                    className="flex flex-col gap-2 px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
                                >
                                    <div className="min-w-0 w-full sm:w-auto sm:flex-1 flex items-center gap-1.5">
                                        <span
                                            className="h-3 w-3 rounded-full shrink-0 border border-white/20"
                                            style={{ backgroundColor: siteSettings.accentColor }}
                                            aria-hidden="true"
                                        />
                                        <span className="text-xs font-semibold text-foreground truncate">
                                            {name}
                                        </span>
                                        {isCurrent && (
                                            <span className="inline-flex items-center rounded-md border border-emerald-500/35 bg-emerald-500/12 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-500 shrink-0">
                                                {t("presetsCurrentBadge")}
                                            </span>
                                        )}
                                    </div>

                                    <div className="flex items-center justify-end gap-1.5 shrink-0">
                                        <button
                                            type="button"
                                            disabled={applyingId === item.id || isCurrent}
                                            onClick={() => void handleApplyPreset(item)}
                                            aria-label={t("presetsApply")}
                                            title={isCurrent ? t("presetsCurrentBadge") : t("presetsApply")}
                                            className="inline-flex h-6 w-6 items-center justify-center rounded border border-emerald-500/40 bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
                                        >
                                            {isCurrent ? <Check size={12} /> : <Play size={11} />}
                                        </button>
                                        <button
                                            type="button"
                                            aria-label={t("presetsEdit")}
                                            title={t("presetsEdit")}
                                            onClick={() => setEditorModal({ mode: "edit", item })}
                                            className="inline-flex h-6 w-6 items-center justify-center rounded border border-accent/50 bg-accent/15 text-foreground hover:bg-accent/25 cursor-pointer transition-colors"
                                        >
                                            <Code2 size={12} />
                                        </button>
                                        <button
                                            type="button"
                                            aria-label={t("overlayEffectsDownloadYaml")}
                                            title={t("overlayEffectsDownloadYaml")}
                                            onClick={() => handleDownloadItemYaml(item)}
                                            className="inline-flex h-6 w-6 items-center justify-center rounded border border-(--border-color) bg-foreground/5 text-foreground/75 hover:bg-foreground/10 cursor-pointer transition-colors"
                                        >
                                            <Download size={12} />
                                        </button>
                                        <button
                                            type="button"
                                            aria-label={t("overlayEffectsDelete")}
                                            title={t("overlayEffectsDelete")}
                                            onClick={() => setDeleteTarget(item)}
                                            className="inline-flex h-6 w-6 items-center justify-center rounded border border-(--border-color) bg-foreground/5 text-foreground/70 hover:border-red-500/60 hover:text-red-500 cursor-pointer transition-colors"
                                        >
                                            <Trash2 size={12} />
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    paginatedItems.map((item) => {
                        const { name, description, labels } = item.manifest.metadata;
                        const { siteSettings, overlayEffects } = item.manifest.spec;
                        const activeEffectsCount = overlayEffects.enabled
                            ? overlayEffects.effects.filter((e) => e.enabled).length
                            : 0;
                        const isCurrent = hasOverlayStoreReady && isPresetCurrentlyActive(item, {
                            accentColor,
                            bannerConfig,
                            overlayStore: liveOverlayStore,
                        });
                        const labelEntries = Object.entries(labels);

                        return (
                            <div
                                key={item.id}
                                className="rounded-lg border border-(--border-color)/80 bg-background/60 p-3 space-y-2.5"
                            >
                                <div className="flex items-start justify-between gap-2.5">
                                    <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <span
                                                className="h-3.5 w-3.5 rounded-full shrink-0 border border-white/25 shadow-2xs"
                                                style={{ backgroundColor: siteSettings.accentColor }}
                                                aria-hidden="true"
                                            />
                                            <span className="text-xs font-semibold text-foreground truncate">
                                                {name}
                                            </span>
                                            {isCurrent && (
                                                <span className="inline-flex items-center rounded-md border border-emerald-500/35 bg-emerald-500/12 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-500">
                                                    {t("presetsCurrentBadge")}
                                                </span>
                                            )}
                                        </div>

                                        {description && (
                                            <p className="mt-1 text-[11px] text-foreground/55 line-clamp-2">
                                                {description}
                                            </p>
                                        )}

                                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[10px] text-foreground/55 font-mono">
                                            <span className="inline-flex items-center gap-1 rounded bg-foreground/6 px-1.5 py-0.5">
                                                <span>{t("presetsBannerLabel")}</span>
                                                <span
                                                    className={`rounded px-1 py-[1px] text-[9px] font-bold uppercase tracking-wider leading-tight ${
                                                        siteSettings.banner.enabled
                                                            ? "border border-emerald-500/35 bg-emerald-500/15 text-emerald-500"
                                                            : "bg-foreground/10 text-foreground/45"
                                                    }`}
                                                >
                                                    {siteSettings.banner.enabled ? t("presetsStatusOn") : t("presetsStatusOff")}
                                                </span>
                                            </span>
                                            <span className="inline-flex items-center gap-1 rounded bg-foreground/6 px-1.5 py-0.5">
                                                <span>
                                                    {overlayEffects.enabled
                                                        ? t("presetsOverlaysActiveLabel", { count: activeEffectsCount })
                                                        : t("presetsOverlaysLabel")}
                                                </span>
                                                <span
                                                    className={`rounded px-1 py-[1px] text-[9px] font-bold uppercase tracking-wider leading-tight ${
                                                        overlayEffects.enabled
                                                            ? "border border-emerald-500/35 bg-emerald-500/15 text-emerald-500"
                                                            : "bg-foreground/10 text-foreground/45"
                                                    }`}
                                                >
                                                    {overlayEffects.enabled ? t("presetsStatusOn") : t("presetsStatusOff")}
                                                </span>
                                            </span>
                                            {labelEntries.map(([k, v]) => (
                                                <button
                                                    key={`${k}-${v}`}
                                                    type="button"
                                                    onClick={() => {
                                                        setSearchQuery(k);
                                                        setPage(1);
                                                    }}
                                                    className="inline-flex items-center rounded border border-(--border-color)/80 bg-foreground/[0.03] px-1.5 py-0.5 hover:border-accent/50 hover:text-foreground cursor-pointer transition-colors"
                                                >
                                                    {k}: {v}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                <div className="pt-2 border-t border-(--border-color)/60 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <Button
                                            variant={isCurrent ? "cancel" : "save"}
                                            size="xs"
                                            icon={isCurrent ? <Check size={12} /> : <Play size={11} />}
                                            isLoading={applyingId === item.id}
                                            disabled={isCurrent || applyingId === item.id}
                                            onClick={() => void handleApplyPreset(item)}
                                        >
                                            {isCurrent ? t("presetsCurrentBadge") : t("presetsApply")}
                                        </Button>
                                        <Button
                                            variant="secondary"
                                            size="xs"
                                            icon={<Code2 size={12} />}
                                            onClick={() => setEditorModal({ mode: "edit", item })}
                                        >
                                            {t("presetsEdit")}
                                        </Button>
                                        <Button
                                            variant="cancel"
                                            size="xs"
                                            aria-label={t("overlayEffectsDownloadYaml")}
                                            title={t("overlayEffectsDownloadYaml")}
                                            onClick={() => handleDownloadItemYaml(item)}
                                            className="px-2"
                                        >
                                            <Download size={13} />
                                        </Button>
                                    </div>
                                    <Button
                                        variant="cancel"
                                        size="xs"
                                        icon={<Trash2 size={12} />}
                                        className="self-end sm:self-auto sm:ml-auto hover:border-red-500/60 hover:text-red-500"
                                        aria-label={t("overlayEffectsDelete")}
                                        onClick={() => setDeleteTarget(item)}
                                    >
                                        {t("overlayEffectsDelete")}
                                    </Button>
                                </div>
                            </div>
                        );
                    })
                )}

                {filteredItems.length > pageSize && (
                    <div className="flex items-center justify-between pt-1 text-xs text-foreground/60">
                        <span className="font-mono text-[11px]">
                            {currentPage} / {totalPages}
                        </span>
                        <div className="flex items-center gap-1">
                            <button
                                type="button"
                                disabled={currentPage <= 1}
                                aria-label={t("overlayEffectsPagePrev")}
                                onClick={() => setPage((p) => Math.max(1, p - 1))}
                                className="inline-flex h-6 w-6 items-center justify-center rounded border border-(--border-color) bg-background/70 hover:bg-foreground/10 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                            >
                                <ChevronLeft size={13} />
                            </button>
                            <button
                                type="button"
                                disabled={currentPage >= totalPages}
                                aria-label={t("overlayEffectsPageNext")}
                                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                className="inline-flex h-6 w-6 items-center justify-center rounded border border-(--border-color) bg-background/70 hover:bg-foreground/10 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                            >
                                <ChevronRight size={13} />
                            </button>
                        </div>
                    </div>
                )}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-(--border-color)/70">
                <input
                    ref={fileInputRef}
                    type="file"
                    accept=".yaml,.yml,text/yaml,application/x-yaml"
                    className="hidden"
                    onChange={(e) => {
                        void handleUploadSelectedFile(e.target.files?.[0]);
                        e.target.value = "";
                    }}
                />
                <Button
                    variant="secondary"
                    size="xs"
                    icon={<Plus size={13} />}
                    onClick={() => {
                        const yaml = buildPresetYamlFromCurrentState(`preset-${store.items.length + 1}`, {
                            accentColor,
                            bannerConfig,
                            overlayStore: liveOverlayStore,
                        });
                        setEditorModal({ mode: "add", yaml });
                    }}
                >
                    {t("overlayEffectsAddYaml")}
                </Button>
                <Button
                    variant="cancel"
                    size="xs"
                    icon={<Upload size={13} />}
                    onClick={() => fileInputRef.current?.click()}
                >
                    {t("overlayEffectsUploadYaml")}
                </Button>

                {store.items.length > 0 && (
                    <button
                        type="button"
                        onClick={toggleViewMode}
                        aria-label={viewMode === "card" ? t("overlayEffectsViewCompact") : t("overlayEffectsViewCards")}
                        title={viewMode === "card" ? t("overlayEffectsViewCompact") : t("overlayEffectsViewCards")}
                        className="ml-auto inline-flex h-7 w-7 items-center justify-center rounded-md border border-(--border-color) bg-foreground/5 text-foreground/70 hover:bg-foreground/10 hover:text-foreground cursor-pointer transition-colors"
                    >
                        {viewMode === "card" ? <LayoutList size={14} /> : <LayoutGrid size={14} />}
                    </button>
                )}
            </div>

            {editorModal && (
                <ConfigurationPresetYamlModal
                    mode={editorModal.mode}
                    itemId={editorModal.mode === "edit" ? editorModal.item.id : undefined}
                    initialYaml={editorModal.mode === "edit" ? editorModal.item.yaml : editorModal.yaml}
                    existingPresetNames={existingPresetNamesForModal}
                    existingOverlayNames={existingOverlayNames}
                    onClose={() => setEditorModal(null)}
                    onSaved={({ store: nextStore, applied }) => {
                        setPresetsStore(nextStore);
                        if (applied) {
                            syncAppliedState(applied);
                        }
                    }}
                />
            )}

            <OverlayDeleteModal
                isOpen={Boolean(deleteTarget)}
                title={t("presetsDeleteConfirmTitle")}
                body={deleteTarget ? t("presetsDeleteConfirmBody", { name: deleteTarget.manifest.metadata.name }) : ""}
                confirmLabel={t("overlayEffectsDelete")}
                isDeleting={isDeleting}
                onCancel={() => !isDeleting && setDeleteTarget(null)}
                onConfirm={() => void handleConfirmDelete()}
            />
        </section>
    );
}
