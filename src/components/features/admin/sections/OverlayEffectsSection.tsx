"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
    AlertTriangle,
    Check,
    ChevronLeft,
    ChevronRight,
    Code2,
    Download,
    Eye,
    Layers,
    LayoutGrid,
    LayoutList,
    Minus,
    Plus,
    Search,
    Sparkles,
    Trash2,
    Upload,
    X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { useAdminCache } from "@/contexts/AdminCacheContext";
import { useOverlayEffects } from "@/contexts/OverlayEffectsContext";
import {
    DEFAULT_OVERLAY_GLOBAL_CONFIG,
    toPublicOverlayEffectsConfig,
    type OverlayEffectsStore,
    type StoredOverlayEffectItem,
} from "@/config/overlay-effects";

const CARD_PAGE_SIZE = 3;
const COMPACT_PAGE_SIZE = 8;
const VIEW_MODE_STORAGE_KEY = "helios-admin-overlay-view-mode";

const OverlayEffectsYamlModal = dynamic(
    () => import("@/components/features/admin/modals/OverlayEffectsYamlModal"),
    { ssr: false },
);

const OverlayEffectPreviewModal = dynamic(
    () => import("@/components/features/admin/modals/OverlayEffectPreviewModal"),
    { ssr: false },
);

function ToggleSwitch({
    checked,
    onChange,
    disabled,
    label,
}: {
    checked: boolean;
    onChange: (next: boolean) => void;
    disabled?: boolean;
    label: string;
}) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={label}
            disabled={disabled}
            onClick={() => onChange(!checked)}
            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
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

function LayerIndexControl({
    savedZ,
    draftValue,
    disabled,
    isSaving,
    onDraftChange,
    onSave,
    onRevert,
    labels,
}: {
    savedZ: number;
    draftValue: string | undefined;
    disabled: boolean;
    isSaving: boolean;
    onDraftChange: (next: string) => void;
    onSave: (value: number) => void;
    onRevert: () => void;
    labels: {
        title: string;
        decrease: string;
        increase: string;
        saveIndex: string;
    };
}) {
    const displayValue = draftValue !== undefined ? draftValue : String(savedZ);
    const parsedNum = /^\d+$/.test(displayValue) ? Number(displayValue) : null;
    const isValidPositive = parsedNum !== null && parsedNum >= 1 && parsedNum <= 100;
    const isDirty = isValidPositive && parsedNum !== savedZ;
    const stepBase = isValidPositive ? parsedNum : Math.min(100, Math.max(1, savedZ));

    return (
        <div className="flex items-center gap-1.5">
            {isDirty && (
                <Button
                    variant="save"
                    size="xs"
                    icon={<Check size={11} />}
                    isLoading={isSaving}
                    disabled={disabled}
                    onClick={() => onSave(parsedNum)}
                    className="px-2 py-0.5 text-[11px] h-6"
                >
                    {labels.saveIndex}
                </Button>
            )}
            <div
                className="inline-flex h-6 items-center rounded-md border border-(--border-color) bg-background/80 text-[10px] font-mono text-foreground/75"
                title={labels.title}
            >
                <span className="flex items-center gap-1 px-1.5 h-full border-r border-(--border-color)/70 text-foreground/50">
                    <Layers size={10} />
                    <span>Z</span>
                </span>
                <button
                    type="button"
                    disabled={disabled || stepBase <= 1}
                    onClick={() => onDraftChange(String(Math.max(1, stepBase - 1)))}
                    aria-label={labels.decrease}
                    className="px-1 h-full hover:bg-foreground/10 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                >
                    <Minus size={10} />
                </button>
                <input
                    type="text"
                    inputMode="numeric"
                    value={displayValue}
                    disabled={disabled}
                    aria-label={labels.title}
                    onChange={(e) => {
                        const raw = e.target.value.replace(/\D+/g, "").replace(/^0+/, "");
                        if (raw === "") {
                            onDraftChange("");
                            return;
                        }
                        const num = Number(raw);
                        onDraftChange(String(num > 100 ? 100 : num));
                    }}
                    onKeyDown={(e) => {
                        if (e.key === "Enter" && isDirty) {
                            e.preventDefault();
                            onSave(parsedNum);
                        } else if (e.key === "Escape") {
                            e.preventDefault();
                            onRevert();
                        }
                    }}
                    onBlur={() => {
                        if (!isValidPositive) onRevert();
                    }}
                    className="w-7 bg-transparent text-center font-semibold text-foreground outline-none focus:text-accent"
                />
                <button
                    type="button"
                    disabled={disabled || stepBase >= 100}
                    onClick={() => onDraftChange(String(Math.min(100, stepBase + 1)))}
                    aria-label={labels.increase}
                    className="px-1 h-full hover:bg-foreground/10 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                >
                    <Plus size={10} />
                </button>
            </div>
        </div>
    );
}

type ModalEditorState =
    | { mode: "add"; yaml: string }
    | { mode: "edit"; item: StoredOverlayEffectItem };

/**
 * Admin management panel for declarative YAML Overlay Effect manifests.
 */
export default function OverlayEffectsSection() {
    const router = useRouter();
    const t = useTranslations("admin");
    const tCommon = useTranslations("common");
    const { showToast } = useToast();
    const { config, setConfig } = useOverlayEffects();
    const {
        overlayEffectsStore,
        setOverlayEffectsStore,
        isOverlayEffectsLoading,
        hasLoadedOverlayEffects,
        ensureOverlayEffectsLoaded,
    } = useAdminCache();

    const store = useMemo<OverlayEffectsStore>(
        () =>
            overlayEffectsStore ?? {
                version: 2,
                enabled: config.enabled,
                mediaRevision: config.mediaRevision,
                global: config.global ?? DEFAULT_OVERLAY_GLOBAL_CONFIG,
                items: [],
            },
        [config.enabled, config.global, config.mediaRevision, overlayEffectsStore],
    );
    const [isUpdating, setIsUpdating] = useState(false);
    const [savingZId, setSavingZId] = useState<string | null>(null);
    const [zDrafts, setZDrafts] = useState<Record<string, string>>({});
    const [searchQuery, setSearchQuery] = useState("");
    const [page, setPage] = useState(1);
    const [viewMode, setViewMode] = useState<"card" | "compact">("card");
    const [editorModal, setEditorModal] = useState<ModalEditorState | null>(null);
    const [previewItem, setPreviewItem] = useState<StoredOverlayEffectItem | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<StoredOverlayEffectItem | null>(null);
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    useEscapeKey(() => setDeleteTarget(null), Boolean(deleteTarget) && !isUpdating);

    useEffect(() => {
        if (typeof window === "undefined") return;
        const stored = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY);
        if (stored === "compact" || stored === "card") {
            setViewMode(stored);
        }
    }, []);

    useEffect(() => {
        if (hasLoadedOverlayEffects) return;
        void ensureOverlayEffectsLoaded();
    }, [ensureOverlayEffectsLoaded, hasLoadedOverlayEffects]);

    function applyNextStore(nextStore: OverlayEffectsStore) {
        setOverlayEffectsStore(nextStore);
        setConfig(toPublicOverlayEffectsConfig(nextStore));
        router.refresh();
    }

    function toggleViewMode() {
        setViewMode((prev) => {
            const next = prev === "card" ? "compact" : "card";
            if (typeof window !== "undefined") {
                try {
                    window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, next);
                } catch {
                    // Ignore storage write failures
                }
            }
            return next;
        });
        setPage(1);
    }

    async function handleToggleMaster(nextEnabled: boolean) {
        setIsUpdating(true);
        try {
            const res = await fetch("/api/admin/overlay-effects", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "toggle_master", enabled: nextEnabled }),
            });
            const json = await res.json();
            if (!json.success || !json.data?.store) {
                throw new Error(json.message || t("overlayEffectsSaveError"));
            }
            applyNextStore(json.data.store);
            showToast("success", t("overlayEffectsSaved"));
        } catch (err) {
            showToast("error", err instanceof Error ? err.message : t("overlayEffectsSaveError"));
        } finally {
            setIsUpdating(false);
        }
    }

    async function handleToggleItem(id: string, nextEnabled: boolean) {
        setIsUpdating(true);
        try {
            const res = await fetch("/api/admin/overlay-effects", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "toggle_item", id, enabled: nextEnabled }),
            });
            const json = await res.json();
            if (!json.success || !json.data?.store) {
                throw new Error(json.message || t("overlayEffectsSaveError"));
            }
            applyNextStore(json.data.store);
            showToast("success", t("overlayEffectsSaved"));
        } catch (err) {
            showToast("error", err instanceof Error ? err.message : t("overlayEffectsSaveError"));
        } finally {
            setIsUpdating(false);
        }
    }

    async function handleSaveZIndex(id: string, nextZIndex: number) {
        const clamped = Math.min(100, Math.max(1, Math.round(nextZIndex)));
        setSavingZId(id);
        try {
            const res = await fetch("/api/admin/overlay-effects", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "set_z_index", id, zIndex: clamped }),
            });
            const json = await res.json();
            if (!json.success || !json.data?.store) {
                throw new Error(json.message || t("overlayEffectsSaveError"));
            }
            setZDrafts((prev) => {
                const next = { ...prev };
                delete next[id];
                return next;
            });
            applyNextStore(json.data.store);
            showToast("success", t("overlayEffectsSaved"));
        } catch (err) {
            showToast("error", err instanceof Error ? err.message : t("overlayEffectsSaveError"));
        } finally {
            setSavingZId(null);
        }
    }

    async function handleConfirmDelete() {
        if (!deleteTarget) return;
        setIsUpdating(true);
        try {
            const res = await fetch(`/api/admin/overlay-effects?id=${encodeURIComponent(deleteTarget.id)}`, {
                method: "DELETE",
            });
            const json = await res.json();
            if (!json.success || !json.data?.store) {
                throw new Error(json.message || t("overlayEffectsDeleteError"));
            }
            applyNextStore(json.data.store);
            setDeleteTarget(null);
            showToast("success", t("overlayEffectsDeleted"));
        } catch (err) {
            showToast("error", err instanceof Error ? err.message : t("overlayEffectsDeleteError"));
        } finally {
            setIsUpdating(false);
        }
    }

    async function handleUploadSelectedFile(file: File | undefined) {
        if (!file) return;
        try {
            const text = await file.text();
            setEditorModal({ mode: "add", yaml: text });
        } catch {
            showToast("error", t("overlayEffectsLoadError"));
        }
    }

    function handleDownloadItemYaml(item: StoredOverlayEffectItem) {
        const slug = item.manifest.metadata.name.toLowerCase().replace(/[^a-z0-9-_]+/g, "-") || "overlay-effect";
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
        const base = !q
            ? store.items
            : store.items.filter((item) => {
                const { name, labels } = item.manifest.metadata;
                if (name.toLowerCase().includes(q)) return true;
                if (item.manifest.kind.toLowerCase().includes(q)) return true;
                return Object.entries(labels).some(
                    ([k, v]) => k.toLowerCase().includes(q) || v.toLowerCase().includes(q),
                );
            });
        return base.slice().sort((a, b) => b.manifest.spec.zIndex - a.manifest.spec.zIndex);
    }, [searchQuery, store.items]);

    const pageSize = viewMode === "compact" ? COMPACT_PAGE_SIZE : CARD_PAGE_SIZE;
    const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
    const currentPage = Math.min(page, totalPages);
    const paginatedItems = useMemo(
        () => filteredItems.slice((currentPage - 1) * pageSize, currentPage * pageSize),
        [currentPage, filteredItems, pageSize],
    );

    const enabledCount = store.items.filter((item) => item.enabled).length;

    const existingNamesForModal = useMemo(() => {
        if (!editorModal) return [];
        if (editorModal.mode === "add") {
            return store.items.map((i) => i.manifest.metadata.name);
        }
        return store.items
            .filter((i) => i.id !== editorModal.item.id)
            .map((i) => i.manifest.metadata.name);
    }, [editorModal, store.items]);

    const layerLabels = {
        title: t("overlayEffectsLayerTitle"),
        decrease: t("overlayEffectsLayerDecrease"),
        increase: t("overlayEffectsLayerIncrease"),
        saveIndex: t("overlayEffectsSaveIndex"),
    };

    return (
        <section
            aria-label={t("overlayEffectsTitle")}
            className="rounded-xl border border-(--border-color) bg-background/50 backdrop-blur-xs p-5 md:p-6 shadow-xs flex flex-1 flex-col gap-4"
        >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-(--border-color)/70">
                <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <Sparkles size={15} className="text-accent shrink-0" />
                        <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">
                            {t("overlayEffectsTitle")}
                        </h2>
                        <span
                            className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                                config.enabled
                                    ? "border-emerald-500/35 bg-emerald-500/12 text-emerald-500"
                                    : "border-(--border-color) bg-foreground/5 text-foreground/50"
                            }`}
                        >
                            {config.enabled ? t("overlayEffectsStatusActive") : t("overlayEffectsStatusOff")}
                        </span>
                        <span
                            className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${
                                enabledCount > 0 && config.enabled
                                    ? "border-emerald-500/35 bg-emerald-500/12 text-emerald-500"
                                    : "border-(--border-color) bg-foreground/5 text-foreground/55"
                            }`}
                        >
                            {t("overlayEffectsActiveRatio", { enabled: enabledCount, total: store.items.length })}
                        </span>
                    </div>
                    <p className="mt-1 text-xs text-foreground/60 leading-relaxed">
                        {t("overlayEffectsSubtitleLabel")}
                    </p>
                </div>

                <div className="flex items-center gap-2 pt-0.5">
                    <ToggleSwitch
                        checked={config.enabled}
                        disabled={isUpdating}
                        onChange={(next) => void handleToggleMaster(next)}
                        label={t("overlayEffectsMasterToggle")}
                    />
                </div>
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
                        placeholder={t("overlayEffectsSearchPlaceholder")}
                        aria-label={t("overlayEffectsSearchPlaceholder")}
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
                {isOverlayEffectsLoading && !hasLoadedOverlayEffects ? (
                    <div className="py-6 text-center text-xs text-foreground/50">{t("overlayEffectsLoading")}</div>
                ) : store.items.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-(--border-color) py-7 px-4 text-center">
                        <p className="text-xs text-foreground/55">{t("overlayEffectsEmpty")}</p>
                    </div>
                ) : filteredItems.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-(--border-color) py-6 px-4 text-center">
                        <p className="text-xs text-foreground/55">{t("overlayEffectsNoMatch")}</p>
                    </div>
                ) : viewMode === "compact" ? (
                    <div className="divide-y divide-(--border-color)/70 rounded-lg border border-(--border-color)/80 bg-background/60">
                        {paginatedItems.map((item) => {
                            const { name } = item.manifest.metadata;
                            const zIndex = item.manifest.spec.zIndex;

                            return (
                                <div
                                    key={item.id}
                                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                                >
                                    <div className="min-w-0 flex-1 flex items-center gap-1.5">
                                        <span className="text-xs font-semibold text-foreground truncate">
                                            {name}
                                        </span>
                                        <span className="rounded bg-foreground/8 px-1.5 py-0.5 font-mono text-[10px] text-foreground/65 shrink-0">
                                            {item.manifest.kind}
                                        </span>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                        <LayerIndexControl
                                            savedZ={zIndex}
                                            draftValue={zDrafts[item.id]}
                                            disabled={isUpdating || savingZId === item.id}
                                            isSaving={savingZId === item.id}
                                            onDraftChange={(val) => setZDrafts((prev) => ({ ...prev, [item.id]: val }))}
                                            onSave={(val) => void handleSaveZIndex(item.id, val)}
                                            onRevert={() =>
                                                setZDrafts((prev) => {
                                                    const next = { ...prev };
                                                    delete next[item.id];
                                                    return next;
                                                })
                                            }
                                            labels={layerLabels}
                                        />
                                        <button
                                            type="button"
                                            aria-label={t("overlayEffectsPreview")}
                                            title={t("overlayEffectsPreview")}
                                            onClick={() => setPreviewItem(item)}
                                            className="inline-flex h-6 w-6 items-center justify-center rounded border border-blue-500/40 bg-blue-500/10 text-blue-600 dark:text-blue-400 hover:bg-blue-500/20 cursor-pointer transition-colors"
                                        >
                                            <Eye size={12} />
                                        </button>
                                        <button
                                            type="button"
                                            aria-label={t("overlayEffectsEdit")}
                                            title={t("overlayEffectsEdit")}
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
                                            disabled={isUpdating}
                                            onClick={() => setDeleteTarget(item)}
                                            className="inline-flex h-6 w-6 items-center justify-center rounded border border-(--border-color) bg-foreground/5 text-foreground/70 hover:border-red-500/60 hover:text-red-500 cursor-pointer transition-colors disabled:opacity-40"
                                        >
                                            <Trash2 size={12} />
                                        </button>
                                        <ToggleSwitch
                                            checked={item.enabled}
                                            disabled={isUpdating}
                                            onChange={(next) => void handleToggleItem(item.id, next)}
                                            label={name}
                                        />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    paginatedItems.map((item) => {
                        const { name, labels } = item.manifest.metadata;
                        const labelEntries = Object.entries(labels);
                        const zIndex = item.manifest.spec.zIndex;

                        return (
                            <div
                                key={item.id}
                                className="rounded-lg border border-(--border-color)/80 bg-background/60 p-3 space-y-2.5"
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <span className="text-xs font-semibold text-foreground truncate">
                                                {name}
                                            </span>
                                            <span className="rounded bg-foreground/8 px-1.5 py-0.5 font-mono text-[10px] text-foreground/65">
                                                {item.manifest.kind}
                                            </span>
                                        </div>

                                        {labelEntries.length > 0 && (
                                            <div className="flex flex-wrap items-center gap-1 mt-1.5">
                                                {labelEntries.map(([k, v]) => (
                                                    <button
                                                        key={`${k}-${v}`}
                                                        type="button"
                                                        onClick={() => {
                                                            setSearchQuery(`${k}`);
                                                            setPage(1);
                                                        }}
                                                        className="inline-flex items-center rounded border border-(--border-color)/80 bg-foreground/[0.03] px-1.5 py-0.5 font-mono text-[10px] text-foreground/65 hover:border-accent/50 hover:text-foreground cursor-pointer transition-colors"
                                                    >
                                                        {k}: {v}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0">
                                        <LayerIndexControl
                                            savedZ={zIndex}
                                            draftValue={zDrafts[item.id]}
                                            disabled={isUpdating || savingZId === item.id}
                                            isSaving={savingZId === item.id}
                                            onDraftChange={(val) => setZDrafts((prev) => ({ ...prev, [item.id]: val }))}
                                            onSave={(val) => void handleSaveZIndex(item.id, val)}
                                            onRevert={() =>
                                                setZDrafts((prev) => {
                                                    const next = { ...prev };
                                                    delete next[item.id];
                                                    return next;
                                                })
                                            }
                                            labels={layerLabels}
                                        />

                                        <ToggleSwitch
                                            checked={item.enabled}
                                            disabled={isUpdating}
                                            onChange={(next) => void handleToggleItem(item.id, next)}
                                            label={name}
                                        />
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-(--border-color)/60">
                                    <Button
                                        variant="utility"
                                        size="xs"
                                        icon={<Eye size={12} />}
                                        onClick={() => setPreviewItem(item)}
                                    >
                                        {t("overlayEffectsPreview")}
                                    </Button>
                                    <Button
                                        variant="secondary"
                                        size="xs"
                                        icon={<Code2 size={12} />}
                                        onClick={() => setEditorModal({ mode: "edit", item })}
                                    >
                                        {t("overlayEffectsEdit")}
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
                                    <Button
                                        variant="cancel"
                                        size="xs"
                                        icon={<Trash2 size={12} />}
                                        disabled={isUpdating}
                                        className="ml-auto hover:border-red-500/60 hover:text-red-500"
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
                    disabled={isUpdating}
                    onClick={() => setEditorModal({ mode: "add", yaml: "" })}
                >
                    {t("overlayEffectsAddYaml")}
                </Button>
                <Button
                    variant="cancel"
                    size="xs"
                    icon={<Upload size={13} />}
                    disabled={isUpdating}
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
                <OverlayEffectsYamlModal
                    mode={editorModal.mode}
                    itemId={editorModal.mode === "edit" ? editorModal.item.id : undefined}
                    initialYaml={editorModal.mode === "edit" ? editorModal.item.yaml : editorModal.yaml}
                    existingNames={existingNamesForModal}
                    onClose={() => setEditorModal(null)}
                    onSaved={applyNextStore}
                />
            )}

            {previewItem && (
                <OverlayEffectPreviewModal
                    item={previewItem}
                    global={store.global}
                    onClose={() => setPreviewItem(null)}
                />
            )}

            {deleteTarget && typeof document !== "undefined" && createPortal(
                <div
                    className="fixed inset-0 z-[120] flex items-center justify-center bg-black/65 backdrop-blur-xs p-4"
                    onClick={() => !isUpdating && setDeleteTarget(null)}
                >
                    <div
                        role="alertdialog"
                        aria-modal="true"
                        aria-label={t("overlayEffectsDeleteConfirmTitle")}
                        className="w-full max-w-md rounded-xl border border-(--border-color) bg-background shadow-2xl overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start gap-3 p-5">
                            <div className="rounded-lg bg-red-500/15 p-2 text-red-500 shrink-0">
                                <AlertTriangle size={18} />
                            </div>
                            <div className="min-w-0">
                                <h4 className="text-sm font-bold text-foreground">
                                    {t("overlayEffectsDeleteConfirmTitle")}
                                </h4>
                                <p className="text-xs text-foreground/65 mt-1 leading-relaxed">
                                    {t("overlayEffectsDeleteConfirmBody", { name: deleteTarget.manifest.metadata.name })}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-(--border-color)/70">
                            <Button variant="cancel" size="xs" disabled={isUpdating} onClick={() => setDeleteTarget(null)}>
                                {tCommon("cancel")}
                            </Button>
                            <Button variant="danger" size="xs" isLoading={isUpdating} onClick={() => void handleConfirmDelete()}>
                                {t("overlayEffectsDelete")}
                            </Button>
                        </div>
                    </div>
                </div>,
                document.body,
            )}
        </section>
    );
}
