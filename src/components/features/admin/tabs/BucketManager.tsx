"use client";

import { useState, useEffect, useCallback, useRef, type ChangeEvent, type DragEvent, type MouseEvent as ReactMouseEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
    Upload,
    Trash2,
    Copy,
    Check,
    FileImage,
    File as FileIcon,
    RefreshCw,
    Pencil,
    Search,
    FolderPlus,
    Folder,
    ChevronRight,
    Home,
} from "lucide-react";
import Image from "next/image";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { copyToClipboard } from "@/lib/clipboard";
import { formatLocalizedDateTime } from "@/lib/format";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { useAdminCache, formatLoadedTime } from "@/contexts/AdminCacheContext";
import { useOverlayEffects } from "@/contexts/OverlayEffectsContext";
import BucketContextMenu from "@/components/features/admin/bucket/BucketContextMenu";
import {
    BucketConflictModal,
    BucketFileDetailModal,
    BucketMoveModal,
} from "@/components/features/admin/bucket/BucketModals";
import {
    formatBucketSize,
    getBucketPreviewSrc,
    isBucketImage,
    type BucketEntry,
    type BucketFolder,
    type BucketManagerProps,
    type ContextMenuTarget,
    type DuplicateUploadItem,
    type MoveTargetState,
    type RenameState,
} from "@/components/features/admin/bucket/types";

export default function BucketManager({
    mode = "manage",
    initialPrefix,
    onPick,
}: BucketManagerProps) {
    const { showToast } = useToast();
    const { bumpAssetRevision } = useOverlayEffects();
    const t = useTranslations("admin");
    const tCommon = useTranslations("common");
    const locale = useLocale();
    const {
        getBucketPrefixCache,
        totalBucketStats,
        isBucketLoading,
        bucketLoadedAt,
        loadBucketPrefix,
    } = useAdminCache();

    const [prefix, setPrefix] = useState<string>(initialPrefix ?? "");
    const [isUploading, setIsUploading] = useState(false);
    const [isDraggingOver, setIsDraggingOver] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [newFolderName, setNewFolderName] = useState("");
    const [isCreatingFolder, setIsCreatingFolder] = useState(false);
    const [selectedFile, setSelectedFile] = useState<BucketEntry | null>(null);
    const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
    const [renameState, setRenameState] = useState<RenameState | null>(null);
    const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
    const [contextMenu, setContextMenu] = useState<{ x: number; y: number; target: ContextMenuTarget } | null>(null);

    const [conflictQueue, setConflictQueue] = useState<DuplicateUploadItem[]>([]);
    const [showConflictDiscardWarning, setShowConflictDiscardWarning] = useState(false);
    const [isRetryingConflict, setIsRetryingConflict] = useState(false);

    const [moveTarget, setMoveTarget] = useState<MoveTargetState | null>(null);
    const [availableFolders, setAvailableFolders] = useState<string[]>([]);
    const [isLoadingFolders, setIsLoadingFolders] = useState(false);
    const [selectedMoveDest, setSelectedMoveDest] = useState<string>("");
    const [isMoving, setIsMoving] = useState(false);

    const dragCounterRef = useRef(0);
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (initialPrefix !== undefined) {
            setPrefix(initialPrefix);
        }
    }, [initialPrefix]);

    useEffect(() => {
        if (mode !== "manage" || initialPrefix !== undefined || typeof window === "undefined") return;
        const param = new URLSearchParams(window.location.search).get("prefix");
        if (param) {
            setPrefix(param.replace(/^\/+|\/+$/g, ""));
        }
    }, [initialPrefix, mode]);

    const activeConflict = conflictQueue[0] ?? null;

    const cachedEntry = getBucketPrefixCache(prefix);
    const folders = cachedEntry?.folders ?? [];
    const files = cachedEntry?.files ?? [];
    const isLoading = !cachedEntry && isBucketLoading;
    const loadedTime = formatLoadedTime(bucketLoadedAt);
    const refreshLabel = loadedTime
        ? `${tCommon("refresh")} • ${loadedTime}`
        : tCommon("refresh");

    useEscapeKey(() => {
        if (showConflictDiscardWarning) {
            setShowConflictDiscardWarning(false);
            return;
        }
        if (activeConflict && !isRetryingConflict) {
            setShowConflictDiscardWarning(true);
            return;
        }
        if (moveTarget && !isMoving) {
            setMoveTarget(null);
            return;
        }
        setContextMenu(null);
        setSelectedFile(null);
        setDeleteConfirm(null);
        setRenameState(null);
    }, Boolean(selectedFile || deleteConfirm || renameState || activeConflict || moveTarget || showConflictDiscardWarning || contextMenu));

    const fetchEntries = useCallback(async (force = false) => {
        await loadBucketPrefix(prefix, {
            force,
            onError: (msg) => showToast("error", msg || t("loadFilesError")),
        });
    }, [loadBucketPrefix, prefix, showToast, t]);

    useEffect(() => {
        void fetchEntries(false);
    }, [fetchEntries]);

    function navigateInto(folder: BucketFolder) {
        setPrefix(folder.path);
        setSearchQuery("");
    }

    function pathInCurrentFolder(name: string) {
        const cleanName = name.replace(/^\/+|\/+$/g, "");
        return prefix ? `${prefix}/${cleanName}` : cleanName;
    }

    async function handleCreateFolder() {
        const name = newFolderName.trim();
        if (!name) {
            showToast("warning", t("folderNameRequired"));
            return;
        }
        setIsCreatingFolder(true);
        try {
            const res = await fetch("/api/admin/bucket", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "create-folder", path: pathInCurrentFolder(name) }),
            });
            const json = await res.json();
            if (!json.success) throw new Error(json.message || t("createFolderError"));
            showToast("success", t("createFolderSuccess"));
            setNewFolderName("");
            setSearchQuery("");
            await fetchEntries(true);
        } catch (e) {
            showToast("error", e instanceof Error ? e.message : t("createFolderError"));
        } finally {
            setIsCreatingFolder(false);
        }
    }

    function navigateToCrumb(target: string) {
        setPrefix(target);
        setSearchQuery("");
    }

    async function uploadFiles(incoming: File[]) {
        if (incoming.length === 0) return;
        setIsUploading(true);
        let uploadedCount = 0;
        const conflicts: DuplicateUploadItem[] = [];

        try {
            for (const file of incoming) {
                const fd = new FormData();
                fd.append("file", file);
                if (prefix) fd.append("prefix", prefix);
                const res = await fetch("/api/admin/bucket", { method: "POST", body: fd });
                const json = await res.json();
                if (json.success) {
                    uploadedCount++;
                } else if (res.status === 409 && json.code === "FILE_EXISTS") {
                    const conflictName = typeof json.filename === "string" ? json.filename : file.name;
                    showToast("warning", t("uploadDuplicateToast", { name: conflictName }));
                    conflicts.push({
                        file,
                        name: conflictName,
                        originalName: conflictName,
                        previewUrl: URL.createObjectURL(file),
                        error: t("uploadDuplicateInline", { name: conflictName }),
                    });
                } else {
                    showToast("error", json.message || t("uploadFileError", { name: file.name }));
                }
            }
            if (uploadedCount > 0) {
                showToast("success", t("uploadSuccess", { count: uploadedCount }));
                bumpAssetRevision();
                await fetchEntries(true);
            }
            if (conflicts.length > 0) {
                setConflictQueue((prev) => [...prev, ...conflicts]);
            }
        } finally {
            setIsUploading(false);
            if (fileInputRef.current) fileInputRef.current.value = "";
        }
    }

    async function handleUpload(e: ChangeEvent<HTMLInputElement>) {
        const selected = e.target.files;
        if (!selected || selected.length === 0) return;
        await uploadFiles(Array.from(selected));
    }

    async function handleRetryConflictUpload() {
        if (!activeConflict) return;
        const trimmedName = activeConflict.name.trim();
        if (!trimmedName) {
            setConflictQueue((prev) => prev.map((item, i) => (i === 0 ? { ...item, error: t("uploadFilenameRequired") } : item)));
            return;
        }

        setIsRetryingConflict(true);
        try {
            const fd = new FormData();
            fd.append("file", activeConflict.file);
            if (prefix) fd.append("prefix", prefix);
            fd.append("filename", trimmedName);
            const res = await fetch("/api/admin/bucket", { method: "POST", body: fd });
            const json = await res.json();

            if (json.success) {
                URL.revokeObjectURL(activeConflict.previewUrl);
                setConflictQueue((prev) => prev.slice(1));
                showToast("success", t("uploadSuccess", { count: 1 }));
                bumpAssetRevision();
                await fetchEntries(true);
            } else if (res.status === 409 && json.code === "FILE_EXISTS") {
                const conflictName = typeof json.filename === "string" ? json.filename : trimmedName;
                const msg = t("uploadDuplicateInline", { name: conflictName });
                showToast("warning", t("uploadDuplicateToast", { name: conflictName }));
                setConflictQueue((prev) => prev.map((item, i) => (i === 0 ? { ...item, error: msg } : item)));
            } else {
                const msg = json.message || t("uploadError");
                setConflictQueue((prev) => prev.map((item, i) => (i === 0 ? { ...item, error: msg } : item)));
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : t("uploadError");
            setConflictQueue((prev) => prev.map((item, i) => (i === 0 ? { ...item, error: msg } : item)));
        } finally {
            setIsRetryingConflict(false);
        }
    }

    function discardActiveConflict() {
        if (!activeConflict) return;
        URL.revokeObjectURL(activeConflict.previewUrl);
        setConflictQueue((prev) => prev.slice(1));
        setShowConflictDiscardWarning(false);
    }

    function handleDragEnter(e: DragEvent<HTMLDivElement>) {
        if (mode !== "manage" || !e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        e.stopPropagation();
        dragCounterRef.current += 1;
        setIsDraggingOver(true);
    }

    function handleDragOver(e: DragEvent<HTMLDivElement>) {
        if (mode !== "manage" || !e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = "copy";
    }

    function handleDragLeave(e: DragEvent<HTMLDivElement>) {
        if (mode !== "manage") return;
        e.preventDefault();
        e.stopPropagation();
        dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
        if (dragCounterRef.current === 0) {
            setIsDraggingOver(false);
        }
    }

    async function handleDrop(e: DragEvent<HTMLDivElement>) {
        if (mode !== "manage") return;
        e.preventDefault();
        e.stopPropagation();
        dragCounterRef.current = 0;
        setIsDraggingOver(false);
        const droppedFiles = Array.from(e.dataTransfer.files);
        if (droppedFiles.length > 0) {
            await uploadFiles(droppedFiles);
        }
    }

    async function handleDelete(path: string, type: "file" | "folder" = "file") {
        try {
            const res = await fetch("/api/admin/bucket", {
                method: "DELETE",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ path, type }),
            });
            const json = await res.json();
            if (json.success) {
                showToast("success", type === "folder" ? t("folderDeleted") : t("fileDeleted"));
                setSelectedFile(null);
                setDeleteConfirm(null);
                bumpAssetRevision();
                await fetchEntries(true);
            } else {
                showToast("error", json.message || t("deleteFailed"));
            }
        } catch (e) {
            showToast("error", e instanceof Error ? e.message : t("deleteFailed"));
        }
    }

    async function handleRename() {
        if (!renameState) {
            setRenameState(null);
            return;
        }
        const trimmedTo = renameState.to.trim();
        if (!trimmedTo) {
            setRenameState(null);
            return;
        }
        const slashIdx = renameState.from.lastIndexOf("/");
        const folderPrefix = slashIdx >= 0 ? renameState.from.slice(0, slashIdx + 1) : "";
        const toBase = trimmedTo.includes("/") ? trimmedTo : folderPrefix + trimmedTo;
        if (toBase === renameState.from) {
            setRenameState(null);
            return;
        }
        try {
            const res = await fetch("/api/admin/bucket", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ from: renameState.from, to: toBase, type: renameState.type }),
            });
            const json = await res.json();
            if (res.status === 409 && json.code === "TARGET_EXISTS") {
                showToast("warning", t("targetExistsToast", { name: typeof json.name === "string" ? json.name : trimmedTo }));
                return;
            }
            if (json.success) {
                showToast("success", t("renameSuccess"));
                setRenameState(null);
                setSelectedFile(null);
                bumpAssetRevision();
                await fetchEntries(true);
            } else {
                showToast("error", json.message || t("renameFailed"));
            }
        } catch (e) {
            showToast("error", e instanceof Error ? e.message : t("renameFailed"));
        }
    }

    async function openMoveModal(target: ContextMenuTarget) {
        const path = target.type === "file" ? target.file.path : target.folder.path;
        const name = target.type === "file" ? target.file.name : target.folder.name;
        const lastSlash = path.lastIndexOf("/");
        const currentParent = lastSlash >= 0 ? path.slice(0, lastSlash) : "";
        setMoveTarget({ type: target.type, from: path, name, currentParent });
        setSelectedMoveDest(currentParent);
        setIsLoadingFolders(true);
        try {
            const res = await fetch("/api/admin/bucket?action=list-folders", { cache: "no-store" });
            const json = await res.json();
            if (json.success && Array.isArray(json.data?.folders)) {
                setAvailableFolders(json.data.folders);
            } else {
                setAvailableFolders([]);
            }
        } catch {
            setAvailableFolders([]);
        } finally {
            setIsLoadingFolders(false);
        }
    }

    async function handleConfirmMove() {
        if (!moveTarget) return;
        const destination = selectedMoveDest
            ? `${selectedMoveDest}/${moveTarget.name}`
            : moveTarget.name;
        if (destination === moveTarget.from) {
            setMoveTarget(null);
            return;
        }
        setIsMoving(true);
        try {
            const res = await fetch("/api/admin/bucket", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ from: moveTarget.from, to: destination, type: moveTarget.type }),
            });
            const json = await res.json();
            if (res.status === 409 && json.code === "TARGET_EXISTS") {
                showToast("warning", t("targetExistsToast", { name: typeof json.name === "string" ? json.name : moveTarget.name }));
                return;
            }
            if (!json.success) throw new Error(json.message || t("moveFailed"));
            showToast("success", t("moveSuccess"));
            setMoveTarget(null);
            setSelectedFile(null);
            bumpAssetRevision();
            await fetchEntries(true);
        } catch (e) {
            showToast("error", e instanceof Error ? e.message : t("moveFailed"));
        } finally {
            setIsMoving(false);
        }
    }

    async function copyUrl(url: string) {
        const ok = await copyToClipboard(url);
        if (ok) {
            setCopiedUrl(url);
            setTimeout(() => setCopiedUrl(null), 1500);
        } else {
            showToast("error", t("clipboardError"));
        }
    }

    function openContextMenu(e: ReactMouseEvent, target: ContextMenuTarget) {
        e.preventDefault();
        e.stopPropagation();
        setContextMenu({ x: e.clientX, y: e.clientY, target });
    }

    const filteredFolders = folders.filter((f) =>
        f.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
    const filteredFiles = files.filter((f) =>
        f.name.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const breadcrumbs = prefix ? prefix.split("/") : [];

    return (
        <div className="space-y-4">
            {/* Header */}
            <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                        {mode === "manage" ? (
                            <h1 className="text-lg font-semibold text-foreground">{t("storageBucket")}</h1>
                        ) : (
                            <h2 className="text-lg font-semibold text-foreground">{t("storageBucket")}</h2>
                        )}
                        <span className="rounded-sm border border-(--border-color) bg-foreground/5 px-2 py-0.5 text-xs text-foreground/60">
                            Cloudflare R2
                        </span>
                        {totalBucketStats !== null && (
                            <span className="rounded-sm border border-(--border-color) bg-foreground/5 px-2 py-0.5 text-xs text-foreground/60">
                                {t("totalStorage")}: {formatBucketSize(totalBucketStats.totalSize)} ({totalBucketStats.totalFiles} {t("filesCount")})
                            </span>
                        )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            type="button"
                            variant="utility"
                            size="sm"
                            onClick={() => void fetchEntries(true)}
                            disabled={isBucketLoading}
                            icon={<RefreshCw size={14} className={isBucketLoading ? "animate-spin" : ""} />}
                        >
                            {refreshLabel}
                        </Button>
                        <label
                            tabIndex={0}
                            onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    fileInputRef.current?.click();
                                }
                            }}
                            className="inline-flex items-center justify-center font-medium rounded-md transition-colors px-3 py-1.5 text-sm gap-1.5 bg-accent text-white hover:bg-accent/90 cursor-pointer"
                        >
                            <Upload size={14} />
                            {isUploading ? t("uploading") : t("upload")}
                            <input
                                ref={fileInputRef}
                                type="file"
                                multiple
                                accept="image/png,image/jpeg,image/gif,image/webp,image/avif"
                                onChange={handleUpload}
                                disabled={isUploading}
                                className="hidden"
                            />
                        </label>
                    </div>
                </div>

                {/* Breadcrumbs */}
                <div className="flex items-center gap-1 text-xs text-foreground/60 flex-wrap">
                    <button
                        type="button"
                        onClick={() => navigateToCrumb("")}
                        className="flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-foreground/5 hover:text-foreground transition-colors cursor-pointer"
                    >
                        <Home size={12} />
                        {t("bucketMedia")}
                    </button>
                    {breadcrumbs.map((crumb, idx) => {
                        const target = breadcrumbs.slice(0, idx + 1).join("/");
                        return (
                            <span key={target} className="flex items-center gap-1">
                                <ChevronRight size={12} />
                                <button
                                    type="button"
                                    onClick={() => navigateToCrumb(target)}
                                    className="px-1.5 py-0.5 rounded hover:bg-foreground/5 hover:text-foreground transition-colors cursor-pointer"
                                >
                                    {crumb}
                                </button>
                            </span>
                        );
                    })}
                </div>

                {/* Search */}
                <div className="relative">
                    <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-foreground/40" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={t("filterFolder")}
                        className="w-full pl-8 pr-3 py-1.5 text-sm rounded-md border border-(--border-color) bg-background focus:outline-none focus:ring-2 focus:ring-accent/50"
                    />
                </div>

                {mode === "manage" && (
                    <div className="flex flex-col gap-2 rounded-md border border-(--border-color) bg-foreground/5 py-2 px-3 sm:px-5 sm:flex-row sm:items-center">
                        <div className="flex min-w-0 flex-1 items-center gap-2">
                            <FolderPlus size={15} className="shrink-0 text-accent" />
                            <input
                                value={newFolderName}
                                onChange={(e) => setNewFolderName(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                        e.preventDefault();
                                        handleCreateFolder();
                                    }
                                }}
                                placeholder={t("newFolderPlaceholder")}
                                className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                            />
                        </div>
                        <Button
                            type="button"
                            variant="utility"
                            size="sm"
                            onClick={handleCreateFolder}
                            isLoading={isCreatingFolder}
                            disabled={isCreatingFolder}
                            loadingText={t("creatingFolder")}
                        >
                            {t("createFolder")}
                        </Button>
                    </div>
                )}

                {renameState && !selectedFile && (
                    <div className="rounded-md border border-accent/40 bg-accent/10 p-2">
                        <p className="mb-2 text-xs text-foreground/70">{t(renameState.type === "folder" ? "renameFolderTitle" : "newName")}</p>
                        <div className="flex flex-wrap gap-2">
                            <input
                                value={renameState.to}
                                onChange={(e) => setRenameState({ ...renameState, to: e.target.value })}
                                className="min-w-0 flex-1 rounded-md border border-(--border-color) bg-background px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-accent/50"
                                autoFocus
                                onKeyDown={(e) => {
                                    if (e.key === "Enter") handleRename();
                                    if (e.key === "Escape") setRenameState(null);
                                }}
                            />
                            <Button variant="cancel" size="sm" onClick={() => setRenameState(null)}>{tCommon("cancel")}</Button>
                            <Button variant="primary" size="sm" onClick={handleRename}>{tCommon("save")}</Button>
                        </div>
                    </div>
                )}

                {deleteConfirm && !selectedFile && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-red-500/30 bg-red-500/10 p-2">
                        <span className="text-sm text-foreground/80">{t("deleteFolderConfirm")}</span>
                        <div className="flex flex-wrap gap-2">
                            <Button variant="cancel" size="sm" onClick={() => setDeleteConfirm(null)}>{tCommon("cancel")}</Button>
                            <Button variant="danger" size="sm" onClick={() => handleDelete(deleteConfirm, "folder")}>{tCommon("delete")}</Button>
                        </div>
                    </div>
                )}
            </div>

            {/* Body (supports drag-and-drop upload beneath "New folder name") */}
            <div
                onDragEnter={handleDragEnter}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={(e) => void handleDrop(e)}
                className={`relative rounded-lg transition-colors ${
                    isDraggingOver ? "ring-2 ring-accent ring-dashed bg-accent/5" : ""
                }`}
            >
                {isDraggingOver && (
                    <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center rounded-lg bg-background/75 backdrop-blur-xs border-2 border-dashed border-accent">
                        <div className="flex items-center gap-2 rounded-lg bg-background px-4 py-2.5 text-sm font-medium text-accent shadow-md border border-accent/40">
                            <Upload size={16} />
                            <span>{t("dropToUploadHere", { folder: prefix || t("bucketMedia") })}</span>
                        </div>
                    </div>
                )}

                {isLoading ? (
                    <div className="p-8 text-center text-foreground/50">{t("loadingFiles")}</div>
                ) : filteredFolders.length === 0 && filteredFiles.length === 0 ? (
                    <div className="p-8 rounded-lg border border-(--border-color) bg-(--post-card) text-center">
                        <FileImage size={40} className="mx-auto mb-3 text-foreground/30" />
                        <p className="text-foreground/50 text-sm">{t("emptyFolder")}</p>
                        {mode === "manage" && (
                            <p className="text-foreground/40 text-xs mt-1">{t("dragDropHint")}</p>
                        )}
                    </div>
                ) : (
                    <div className="rounded-lg border border-(--border-color) bg-(--post-card) divide-y divide-(--border-color)">
                        {filteredFolders.map((f) => (
                            <div
                                key={f.path}
                                onContextMenu={(e) => openContextMenu(e, { type: "folder", folder: f })}
                                className="w-full flex items-center gap-3 p-3 hover:bg-foreground/5 transition-colors text-left"
                            >
                                <button
                                    type="button"
                                    onClick={() => navigateInto(f)}
                                    className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                                >
                                    <div className="w-10 h-10 shrink-0 rounded-md bg-foreground/5 flex items-center justify-center">
                                        <Folder size={18} className="text-accent" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-medium text-foreground truncate">{f.name}/</p>
                                        <p className="text-xs text-foreground/50 break-all">{f.path}</p>
                                        <div className="flex items-center gap-2 text-xs text-foreground/50">
                                            <span>{formatBucketSize(f.size ?? 0)}</span>
                                            <span>•</span>
                                            <span>{f.fileCount ?? 0} {t("filesCount")}</span>
                                        </div>
                                    </div>
                                    <ChevronRight size={16} className="shrink-0 text-foreground/40" />
                                </button>
                                {mode === "manage" && (
                                    <div className="flex shrink-0 items-center gap-1">
                                        <button
                                            type="button"
                                            onClick={() => setRenameState({ from: f.path, to: f.name, type: "folder" })}
                                            className="p-2 rounded-md hover:bg-foreground/10 text-foreground/50 hover:text-foreground cursor-pointer"
                                            title={t("rename")}
                                        >
                                            <Pencil size={15} />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setDeleteConfirm(f.path)}
                                            className="p-2 rounded-md hover:bg-red-500/10 text-red-400 cursor-pointer"
                                            title={tCommon("delete")}
                                        >
                                            <Trash2 size={15} />
                                        </button>
                                    </div>
                                )}
                            </div>
                        ))}
                        {filteredFiles.map((file) => (
                            <div
                                key={file.path}
                                onContextMenu={(e) => openContextMenu(e, { type: "file", file })}
                                className="w-full flex items-center gap-3 p-3 hover:bg-foreground/5 transition-colors text-left"
                            >
                                <button
                                    type="button"
                                    onClick={() => setSelectedFile(file)}
                                    className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                                >
                                    <div className="w-10 h-10 rounded-md overflow-hidden bg-foreground/5 shrink-0 flex items-center justify-center relative">
                                        {isBucketImage(file.name) ? (
                                            <Image
                                                src={getBucketPreviewSrc(file)}
                                                alt={file.name}
                                                fill
                                                sizes="40px"
                                                className="object-cover"
                                                unoptimized
                                            />
                                        ) : (
                                            <FileIcon size={18} className="text-foreground/40" />
                                        )}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-medium text-foreground truncate">{file.name}</p>
                                        <div className="flex items-center gap-2 text-xs text-foreground/50">
                                            <span>{formatBucketSize(file.size)}</span>
                                            {file.createdAt && (
                                                <>
                                                    <span>•</span>
                                                    <span>{formatLocalizedDateTime(file.createdAt, locale)}</span>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </button>
                                {mode === "picker" ? (
                                    <Button
                                        size="sm"
                                        variant="primary"
                                        onClick={() => onPick?.(file)}
                                    >
                                        {t("useFilePicker")}
                                    </Button>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={() => copyUrl(file.publicUrl)}
                                        className="p-2 rounded-md hover:bg-foreground/10 transition-colors text-foreground/50 hover:text-foreground cursor-pointer"
                                        title={t("copyUrl")}
                                        aria-label={t("copyUrl")}
                                    >
                                        {copiedUrl === file.publicUrl ? (
                                            <Check size={16} className="text-green-500" />
                                        ) : (
                                            <Copy size={16} />
                                        )}
                                    </button>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {contextMenu && (
                <BucketContextMenu
                    x={contextMenu.x}
                    y={contextMenu.y}
                    target={contextMenu.target}
                    onClose={() => setContextMenu(null)}
                    onRename={() => {
                        setSelectedFile(null);
                        setRenameState(
                            contextMenu.target.type === "folder"
                                ? { from: contextMenu.target.folder.path, to: contextMenu.target.folder.name, type: "folder" }
                                : { from: contextMenu.target.file.path, to: contextMenu.target.file.name, type: "file" },
                        );
                    }}
                    onMove={() => void openMoveModal(contextMenu.target)}
                    onOpenTab={() => {
                        if (contextMenu.target.type === "file") {
                            window.open(contextMenu.target.file.publicUrl, "_blank", "noopener,noreferrer");
                        } else {
                            window.open(
                                `/admin/bucket?prefix=${encodeURIComponent(contextMenu.target.folder.path)}`,
                                "_blank",
                                "noopener,noreferrer",
                            );
                        }
                    }}
                    onCopyUrl={
                        contextMenu.target.type === "file"
                            ? () => void copyUrl(contextMenu.target.type === "file" ? contextMenu.target.file.publicUrl : "")
                            : undefined
                    }
                    onDelete={() => {
                        if (contextMenu.target.type === "folder") {
                            setSelectedFile(null);
                            setDeleteConfirm(contextMenu.target.folder.path);
                        } else {
                            setSelectedFile(contextMenu.target.file);
                            setDeleteConfirm(contextMenu.target.file.path);
                        }
                    }}
                />
            )}

            <BucketConflictModal
                activeConflict={activeConflict}
                showDiscardWarning={showConflictDiscardWarning}
                isRetrying={isRetryingConflict}
                onNameChange={(val) =>
                    setConflictQueue((prev) => prev.map((item, i) => (i === 0 ? { ...item, name: val, error: null } : item)))
                }
                onRetryUpload={() => void handleRetryConflictUpload()}
                onRequestClose={() => setShowConflictDiscardWarning(true)}
                onDismissDiscardWarning={() => setShowConflictDiscardWarning(false)}
                onConfirmDiscard={discardActiveConflict}
            />

            <BucketMoveModal
                moveTarget={moveTarget}
                availableFolders={availableFolders}
                isLoadingFolders={isLoadingFolders}
                selectedDest={selectedMoveDest}
                isMoving={isMoving}
                onSelectDest={setSelectedMoveDest}
                onClose={() => setMoveTarget(null)}
                onConfirm={() => void handleConfirmMove()}
            />

            <BucketFileDetailModal
                file={selectedFile}
                mode={mode}
                copiedUrl={copiedUrl}
                renameState={renameState}
                deleteConfirm={deleteConfirm}
                onClose={() => {
                    setSelectedFile(null);
                    setDeleteConfirm(null);
                    setRenameState(null);
                }}
                onPick={onPick}
                onCopyUrl={(url) => void copyUrl(url)}
                onStartRename={(file) => setRenameState({ from: file.path, to: file.name, type: "file" })}
                onRenameChange={(to) => setRenameState((prev) => (prev ? { ...prev, to } : null))}
                onConfirmRename={() => void handleRename()}
                onCancelRename={() => setRenameState(null)}
                onRequestDelete={(path) => setDeleteConfirm(path)}
                onCancelDelete={() => setDeleteConfirm(null)}
                onConfirmDelete={(path) => void handleDelete(path, "file")}
            />
        </div>
    );
}

export type { BucketEntry };
