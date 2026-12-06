"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { Copy, ExternalLink, FolderInput, Pencil, Trash2 } from "lucide-react";
import type { ContextMenuTarget } from "./types";

interface BucketContextMenuProps {
    x: number;
    y: number;
    target: ContextMenuTarget;
    onClose: () => void;
    onRename: () => void;
    onMove: () => void;
    onOpenTab: () => void;
    onCopyUrl?: () => void;
    onDelete: () => void;
}

/**
 * Floating right-click context menu for R2 Bucket files and folders.
 */
export default function BucketContextMenu({
    x,
    y,
    target,
    onClose,
    onRename,
    onMove,
    onOpenTab,
    onCopyUrl,
    onDelete,
}: BucketContextMenuProps) {
    const t = useTranslations("admin");
    const tCommon = useTranslations("common");
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleOutside = (e: MouseEvent | TouchEvent) => {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                onClose();
            }
        };
        const handleScroll = () => onClose();
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
        };

        document.addEventListener("mousedown", handleOutside);
        document.addEventListener("touchstart", handleOutside);
        document.addEventListener("scroll", handleScroll, true);
        document.addEventListener("keydown", handleKeyDown);
        return () => {
            document.removeEventListener("mousedown", handleOutside);
            document.removeEventListener("touchstart", handleOutside);
            document.removeEventListener("scroll", handleScroll, true);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [onClose]);

    const menuW = 210;
    const menuH = target.type === "file" ? 210 : 175;
    const clampedLeft = typeof window !== "undefined"
        ? Math.min(Math.max(8, x), Math.max(8, window.innerWidth - menuW - 8))
        : x;
    const clampedTop = typeof window !== "undefined"
        ? Math.min(Math.max(8, y), Math.max(8, window.innerHeight - menuH - 8))
        : y;

    if (typeof document === "undefined") return null;

    return createPortal(
        <div
            ref={menuRef}
            role="menu"
            style={{ left: `${clampedLeft}px`, top: `${clampedTop}px` }}
            className="fixed z-[160] min-w-[200px] p-1 rounded-md border border-(--border-color) bg-background shadow-lg flex flex-col"
            onContextMenu={(e) => e.preventDefault()}
        >
            <button
                type="button"
                role="menuitem"
                onClick={(e) => {
                    e.stopPropagation();
                    onRename();
                    onClose();
                }}
                className="w-full flex items-center gap-3 px-3 py-2 text-sm text-foreground hover:bg-accent/20 rounded-md cursor-pointer transition-colors text-left"
            >
                <Pencil className="w-4 h-4 shrink-0" />
                <span className="whitespace-nowrap">
                    {target.type === "folder" ? t("renameFolderMenu") : t("renameFileMenu")}
                </span>
            </button>

            <button
                type="button"
                role="menuitem"
                onClick={(e) => {
                    e.stopPropagation();
                    onMove();
                    onClose();
                }}
                className="w-full flex items-center gap-3 px-3 py-2 text-sm text-foreground hover:bg-accent/20 rounded-md cursor-pointer transition-colors text-left"
            >
                <FolderInput className="w-4 h-4 shrink-0" />
                <span className="whitespace-nowrap">{t("moveToFolder")}</span>
            </button>

            <button
                type="button"
                role="menuitem"
                onClick={(e) => {
                    e.stopPropagation();
                    onOpenTab();
                    onClose();
                }}
                className="w-full flex items-center gap-3 px-3 py-2 text-sm text-foreground hover:bg-accent/20 rounded-md cursor-pointer transition-colors text-left"
            >
                <ExternalLink className="w-4 h-4 shrink-0" />
                <span className="whitespace-nowrap">{t("openInNewTab")}</span>
            </button>

            {target.type === "file" && onCopyUrl && (
                <button
                    type="button"
                    role="menuitem"
                    onClick={(e) => {
                        e.stopPropagation();
                        onCopyUrl();
                        onClose();
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2 text-sm text-foreground hover:bg-accent/20 rounded-md cursor-pointer transition-colors text-left"
                >
                    <Copy className="w-4 h-4 shrink-0" />
                    <span className="whitespace-nowrap">{t("copyUrl")}</span>
                </button>
            )}

            <div className="my-1 border-t border-(--border-color)/50" />

            <button
                type="button"
                role="menuitem"
                onClick={(e) => {
                    e.stopPropagation();
                    onDelete();
                    onClose();
                }}
                className="w-full flex items-center gap-3 px-3 py-2 text-sm text-red-500 hover:bg-red-500/15 rounded-md cursor-pointer transition-colors text-left"
            >
                <Trash2 className="w-4 h-4 shrink-0" />
                <span className="whitespace-nowrap">{tCommon("delete")}</span>
            </button>
        </div>,
        document.body,
    );
}
