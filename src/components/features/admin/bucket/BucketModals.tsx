"use client";

import { createPortal } from "react-dom";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { AlertTriangle, Check, Copy, Folder, FolderOpen, Pencil, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
    formatBucketSize,
    getBucketPreviewSrc,
    isBucketImage,
    type BucketEntry,
    type DuplicateUploadItem,
    type MoveTargetState,
    type RenameState,
} from "./types";

interface BucketConflictModalProps {
    activeConflict: DuplicateUploadItem | null;
    showDiscardWarning: boolean;
    isRetrying: boolean;
    onNameChange: (name: string) => void;
    onRetryUpload: () => void;
    onRequestClose: () => void;
    onDismissDiscardWarning: () => void;
    onConfirmDiscard: () => void;
}

export function BucketConflictModal({
    activeConflict,
    showDiscardWarning,
    isRetrying,
    onNameChange,
    onRetryUpload,
    onRequestClose,
    onDismissDiscardWarning,
    onConfirmDiscard,
}: BucketConflictModalProps) {
    const t = useTranslations("admin");
    const tCommon = useTranslations("common");

    if (typeof document === "undefined") return null;

    return (
        <>
            {activeConflict && createPortal(
                <div
                    className="fixed inset-0 z-[150] flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
                    onClick={() => !isRetrying && onRequestClose()}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-label={t("uploadConflictTitle")}
                        className="w-full max-w-md rounded-xl border border-(--border-color) bg-background shadow-2xl overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between px-5 py-3.5 border-b border-(--border-color)">
                            <h3 className="text-sm font-bold uppercase tracking-wider text-foreground">
                                {t("uploadConflictTitle")}
                            </h3>
                            <button
                                type="button"
                                aria-label={tCommon("close")}
                                disabled={isRetrying}
                                onClick={onRequestClose}
                                className="p-1 rounded hover:bg-foreground/10 text-foreground/60 hover:text-foreground cursor-pointer"
                            >
                                <X size={16} />
                            </button>
                        </div>

                        <div className="p-5 space-y-4">
                            <div className="flex items-center gap-3">
                                <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-(--border-color) bg-foreground/5">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                        src={activeConflict.previewUrl}
                                        alt={activeConflict.originalName}
                                        className="h-full w-full object-contain"
                                    />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="text-xs font-medium text-foreground truncate">{activeConflict.originalName}</p>
                                    <p className="text-[11px] text-foreground/55 mt-0.5">{t("uploadConflictHint")}</p>
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs font-medium text-foreground/75 block">
                                    {t("newName")}
                                </label>
                                <input
                                    type="text"
                                    value={activeConflict.name}
                                    onChange={(e) => onNameChange(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter") onRetryUpload();
                                    }}
                                    autoFocus
                                    className="w-full rounded-md border border-(--border-color) bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-accent"
                                />
                                {activeConflict.error && (
                                    <p className="text-xs text-red-500">{activeConflict.error}</p>
                                )}
                            </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-(--border-color)">
                            <Button variant="cancel" size="xs" disabled={isRetrying} onClick={onRequestClose}>
                                {tCommon("cancel")}
                            </Button>
                            <Button variant="primary" size="xs" isLoading={isRetrying} onClick={onRetryUpload}>
                                {t("uploadConflictSave")}
                            </Button>
                        </div>
                    </div>
                </div>,
                document.body,
            )}

            {showDiscardWarning && createPortal(
                <div
                    className="fixed inset-0 z-[165] flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
                    onClick={onDismissDiscardWarning}
                >
                    <div
                        role="alertdialog"
                        aria-modal="true"
                        aria-label={t("uploadUnsavedTitle")}
                        className="w-full max-w-md rounded-xl border border-(--border-color) bg-background shadow-2xl overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start gap-3 p-5">
                            <div className="rounded-lg bg-amber-500/15 p-2 text-amber-500 shrink-0">
                                <AlertTriangle size={18} />
                            </div>
                            <div className="min-w-0">
                                <h4 className="text-sm font-bold text-foreground">{t("uploadUnsavedTitle")}</h4>
                                <p className="text-xs text-foreground/65 mt-1 leading-relaxed">
                                    {t("uploadUnsavedBody")}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-(--border-color)/70">
                            <Button variant="cancel" size="xs" onClick={onDismissDiscardWarning}>
                                {t("overlayEffectsKeepEditing")}
                            </Button>
                            <Button variant="danger" size="xs" onClick={onConfirmDiscard}>
                                {t("overlayEffectsDiscardClose")}
                            </Button>
                        </div>
                    </div>
                </div>,
                document.body,
            )}
        </>
    );
}

interface BucketMoveModalProps {
    moveTarget: MoveTargetState | null;
    availableFolders: string[];
    isLoadingFolders: boolean;
    selectedDest: string;
    isMoving: boolean;
    onSelectDest: (folder: string) => void;
    onClose: () => void;
    onConfirm: () => void;
}

export function BucketMoveModal({
    moveTarget,
    availableFolders,
    isLoadingFolders,
    selectedDest,
    isMoving,
    onSelectDest,
    onClose,
    onConfirm,
}: BucketMoveModalProps) {
    const t = useTranslations("admin");
    const tCommon = useTranslations("common");

    if (!moveTarget || typeof document === "undefined") return null;

    return createPortal(
        <div
            className="fixed inset-0 z-[150] flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
            onClick={() => !isMoving && onClose()}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label={t("moveToFolder")}
                className="w-full max-w-md rounded-xl border border-(--border-color) bg-background shadow-2xl overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between px-5 py-3.5 border-b border-(--border-color)">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-foreground">
                        {t("moveToFolder")}
                    </h3>
                    <button
                        type="button"
                        aria-label={tCommon("close")}
                        disabled={isMoving}
                        onClick={onClose}
                        className="p-1 rounded hover:bg-foreground/10 text-foreground/60 hover:text-foreground cursor-pointer"
                    >
                        <X size={16} />
                    </button>
                </div>

                <div className="p-5 space-y-3">
                    <p className="text-xs text-foreground/65">
                        {t("moveSelectTarget", { name: moveTarget.name })}
                    </p>

                    {isLoadingFolders ? (
                        <div className="py-6 text-center text-xs text-foreground/50">{t("loadingFiles")}</div>
                    ) : (
                        <div className="max-h-64 overflow-y-auto rounded-lg border border-(--border-color) divide-y divide-(--border-color)/60">
                            {["", ...availableFolders].map((folderPath) => {
                                const isInvalidSelf =
                                    moveTarget.type === "folder" &&
                                    (folderPath === moveTarget.from || folderPath.startsWith(`${moveTarget.from}/`));
                                const isCurrent = folderPath === moveTarget.currentParent;
                                const selected = selectedDest === folderPath;
                                return (
                                    <button
                                        key={folderPath || "__root__"}
                                        type="button"
                                        disabled={isInvalidSelf}
                                        onClick={() => onSelectDest(folderPath)}
                                        className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                                            selected ? "bg-accent/15 text-accent font-semibold" : "text-foreground/80 hover:bg-foreground/5"
                                        }`}
                                    >
                                        <span className="flex items-center gap-2 min-w-0 truncate">
                                            <Folder size={14} className="shrink-0" />
                                            <span className="truncate font-mono">
                                                {folderPath ? `/${folderPath}` : `/ (${t("bucketMedia")})`}
                                            </span>
                                        </span>
                                        {isCurrent && (
                                            <span className="text-[10px] text-foreground/45 shrink-0">{t("currentFolderTag")}</span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>

                <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-(--border-color)">
                    <Button variant="cancel" size="xs" disabled={isMoving} onClick={onClose}>
                        {tCommon("cancel")}
                    </Button>
                    <Button
                        variant="primary"
                        size="xs"
                        isLoading={isMoving}
                        disabled={isMoving || selectedDest === moveTarget.currentParent}
                        onClick={onConfirm}
                    >
                        {t("moveAction")}
                    </Button>
                </div>
            </div>
        </div>,
        document.body,
    );
}

interface BucketFileDetailModalProps {
    file: BucketEntry | null;
    mode: "manage" | "picker";
    copiedUrl: string | null;
    renameState: RenameState | null;
    deleteConfirm: string | null;
    onClose: () => void;
    onPick?: (file: BucketEntry) => void;
    onCopyUrl: (url: string) => void;
    onStartRename: (file: BucketEntry) => void;
    onRenameChange: (to: string) => void;
    onConfirmRename: () => void;
    onCancelRename: () => void;
    onRequestDelete: (path: string) => void;
    onCancelDelete: () => void;
    onConfirmDelete: (path: string) => void;
}

export function BucketFileDetailModal({
    file,
    mode,
    copiedUrl,
    renameState,
    deleteConfirm,
    onClose,
    onPick,
    onCopyUrl,
    onStartRename,
    onRenameChange,
    onConfirmRename,
    onCancelRename,
    onRequestDelete,
    onCancelDelete,
    onConfirmDelete,
}: BucketFileDetailModalProps) {
    const t = useTranslations("admin");
    const tCommon = useTranslations("common");

    if (!file) return null;

    const isRenamingThis = Boolean(renameState && renameState.from === file.path && renameState.type === "file");

    return (
        <div
            className="fixed inset-0 z-200 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
            onClick={onClose}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label={file.name}
                className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 rounded-xl border border-(--border-color) bg-background shadow-2xl"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-foreground truncate pr-4">{file.name}</h3>
                    <button
                        type="button"
                        aria-label={tCommon("close")}
                        onClick={onClose}
                        className="p-1 text-foreground/50 hover:text-foreground cursor-pointer"
                    >
                        <X size={20} />
                    </button>
                </div>

                <div className="aspect-video bg-foreground/5 rounded-lg overflow-hidden mb-4 flex items-center justify-center relative">
                    {isBucketImage(file.name) ? (
                        <Image
                            src={getBucketPreviewSrc(file)}
                            alt={file.name}
                            fill
                            sizes="100vw"
                            className="object-contain"
                            unoptimized
                        />
                    ) : (
                        <FolderOpen size={64} className="text-foreground/30" />
                    )}
                </div>

                <div className="text-sm text-foreground/60 mb-4 space-y-1">
                    <p><span className="text-foreground/80">{t("fileSize")}:</span> {formatBucketSize(file.size)}</p>
                    <p className="break-all"><span className="text-foreground/80">{t("filePath")}:</span> {file.path}</p>
                </div>

                {isRenamingThis && renameState && (
                    <div className="mb-4">
                        <p className="text-sm text-foreground/70 mb-2">{t("newName")}</p>
                        <p className="text-yellow-500 text-xs mb-2">
                            ⚠️ {t("renameWarning")}
                        </p>
                        <div className="flex flex-wrap gap-2">
                            <input
                                type="text"
                                value={renameState.to}
                                onChange={(e) => onRenameChange(e.target.value)}
                                className="min-w-0 flex-1 px-3 py-2 text-sm rounded-md border border-(--border-color) bg-background focus:outline-none focus:ring-2 focus:ring-accent/50"
                                autoFocus
                                onKeyDown={(e) => {
                                    if (e.key === "Enter") onConfirmRename();
                                    if (e.key === "Escape") onCancelRename();
                                }}
                            />
                            <Button variant="cancel" size="sm" onClick={onCancelRename}>{tCommon("cancel")}</Button>
                            <Button variant="primary" size="sm" onClick={onConfirmRename}>{tCommon("save")}</Button>
                        </div>
                    </div>
                )}

                {deleteConfirm === file.path && (
                    <div className="mb-4 p-4 bg-red-500/10 border border-red-500/30 rounded-lg">
                        <p className="text-sm text-foreground font-medium mb-2">{t("deleteFileConfirm")}</p>
                        <div className="flex gap-2">
                            <Button variant="cancel" size="sm" onClick={onCancelDelete}>{tCommon("cancel")}</Button>
                            <Button variant="danger" size="sm" onClick={() => onConfirmDelete(file.path)}>{tCommon("delete")}</Button>
                        </div>
                    </div>
                )}

                {!renameState && deleteConfirm !== file.path && (
                    <div className="grid grid-cols-2 gap-2">
                        {mode === "picker" && (
                            <Button
                                variant="primary"
                                size="sm"
                                icon={<Check size={14} />}
                                onClick={() => onPick?.(file)}
                            >
                                {t("useFile")}
                            </Button>
                        )}
                        <Button
                            variant="utility"
                            size="sm"
                            icon={copiedUrl === file.publicUrl ? <Check size={14} className="text-green-500" /> : <Copy size={14} />}
                            onClick={() => onCopyUrl(file.publicUrl)}
                        >
                            {copiedUrl === file.publicUrl ? t("copied") : t("copyUrl")}
                        </Button>
                        <a
                            href={file.publicUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-sm rounded-md border border-(--border-color) text-foreground/70 hover:border-accent hover:text-accent transition-colors"
                        >
                            {t("openFile")}
                        </a>
                        {mode === "manage" && (
                            <>
                                <Button
                                    variant="attention"
                                    size="sm"
                                    icon={<Pencil size={14} />}
                                    onClick={() => onStartRename(file)}
                                >
                                    {t("rename")}
                                </Button>
                                <Button
                                    variant="danger"
                                    size="sm"
                                    icon={<Trash2 size={14} />}
                                    onClick={() => onRequestDelete(file.path)}
                                >
                                    {tCommon("delete")}
                                </Button>
                            </>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
