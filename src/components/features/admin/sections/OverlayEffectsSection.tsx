"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
    ChevronLeft,
    ChevronRight,
    LayoutGrid,
    LayoutList,
    Plus,
    Search,
    Sparkles,
    Upload,
    X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import ToggleSwitch from "@/components/ui/ToggleSwitch";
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
import {
    OverlayEffectCardItem,
    OverlayEffectCompactItem,
} from "@/components/features/admin/overlay-effects/OverlayEffectCard";
import OverlayDeleteModal from "@/components/features/admin/overlay-effects/OverlayDeleteModal";

const CARD_PAGE_SIZE = 4;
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

type ModalEditorState =
    | { mode: "add"; yaml: string }
    | { mode: "edit"; item: StoredOverlayEffectItem };

/**
 * Admin management panel for declarative YAML Overlay Effect manifests (2-column layout).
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
            className="rounded-xl border border-(--border-color) bg-background/50 backdrop-blur-xs p-5 md:p-6 shadow-xs flex flex-col gap-4"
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

            <div className="space-y-3">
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
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {paginatedItems.map((item) => (
                            <OverlayEffectCompactItem
                                key={item.id}
                                item={item}
                                zDraft={zDrafts[item.id]}
                                isUpdating={isUpdating}
                                isSavingZ={savingZId === item.id}
                                layerLabels={layerLabels}
                                onDraftZChange={(val) => setZDrafts((prev) => ({ ...prev, [item.id]: val }))}
                                onSaveZ={(val) => void handleSaveZIndex(item.id, val)}
                                onRevertZ={() =>
                                    setZDrafts((prev) => {
                                        const next = { ...prev };
                                        delete next[item.id];
                                        return next;
                                    })
                                }
                                onToggle={(next) => void handleToggleItem(item.id, next)}
                                onPreview={() => setPreviewItem(item)}
                                onEdit={() => setEditorModal({ mode: "edit", item })}
                                onDownload={() => handleDownloadItemYaml(item)}
                                onDelete={() => setDeleteTarget(item)}
                            />
                        ))}
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {paginatedItems.map((item) => (
                            <OverlayEffectCardItem
                                key={item.id}
                                item={item}
                                zDraft={zDrafts[item.id]}
                                isUpdating={isUpdating}
                                isSavingZ={savingZId === item.id}
                                layerLabels={layerLabels}
                                onDraftZChange={(val) => setZDrafts((prev) => ({ ...prev, [item.id]: val }))}
                                onSaveZ={(val) => void handleSaveZIndex(item.id, val)}
                                onRevertZ={() =>
                                    setZDrafts((prev) => {
                                        const next = { ...prev };
                                        delete next[item.id];
                                        return next;
                                    })
                                }
                                onToggle={(next) => void handleToggleItem(item.id, next)}
                                onPreview={() => setPreviewItem(item)}
                                onEdit={() => setEditorModal({ mode: "edit", item })}
                                onDownload={() => handleDownloadItemYaml(item)}
                                onDelete={() => setDeleteTarget(item)}
                                onFilterLabel={(key) => {
                                    setSearchQuery(key);
                                    setPage(1);
                                }}
                            />
                        ))}
                    </div>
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

            <OverlayDeleteModal
                isOpen={Boolean(deleteTarget)}
                title={t("overlayEffectsDeleteConfirmTitle")}
                body={deleteTarget ? t("overlayEffectsDeleteConfirmBody", { name: deleteTarget.manifest.metadata.name }) : ""}
                confirmLabel={t("overlayEffectsDelete")}
                isDeleting={isUpdating}
                onCancel={() => !isUpdating && setDeleteTarget(null)}
                onConfirm={() => void handleConfirmDelete()}
            />
        </section>
    );
}
