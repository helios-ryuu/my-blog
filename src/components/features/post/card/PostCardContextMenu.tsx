"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Link2, QrCode, FileCode } from "lucide-react";
import { useTranslations } from "next-intl";

interface PostCardContextMenuProps {
    x: number;
    y: number;
    onClose: () => void;
    onShareQR: () => void;
    linkCopied: boolean;
    onCopyLink: () => void;
    onDownloadMarkdown?: () => void;
}

export default function PostCardContextMenu({
    x,
    y,
    onClose,
    onShareQR,
    linkCopied,
    onCopyLink,
    onDownloadMarkdown,
}: PostCardContextMenuProps) {
    const t = useTranslations("post");
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent | TouchEvent) => {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                onClose();
            }
        };

        const handleScroll = () => onClose();
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
        };

        document.addEventListener("mousedown", handleClickOutside);
        document.addEventListener("touchstart", handleClickOutside);
        document.addEventListener("scroll", handleScroll, true);
        document.addEventListener("keydown", handleKeyDown);

        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
            document.removeEventListener("touchstart", handleClickOutside);
            document.removeEventListener("scroll", handleScroll, true);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [onClose]);

    // Adjust position to stay within viewport (Force Top-Left relative to cursor)
    const clampedLeft = typeof window !== "undefined"
        ? Math.min(Math.max(x, 212), Math.max(212, window.innerWidth - 8))
        : Math.max(x, 212);
    const adjustedStyle = {
        left: `${clampedLeft}px`,
        top: `${Math.max(y, 150)}px`,
        transform: "translate(-100%, -100%)",
    };

    if (typeof document === "undefined") return null;

    return createPortal(
        <div
            ref={menuRef}
            role="menu"
            className="fixed z-100 min-w-[200px] p-1 rounded-md border border-(--border-color) bg-background shadow-lg flex flex-col"
            style={adjustedStyle}
        >
            {/* Share as Link */}
            <button
                type="button"
                role="menuitem"
                onClick={(e) => {
                    e.stopPropagation();
                    onCopyLink();
                }}
                className="w-full flex items-center gap-3 px-3 py-2 text-sm text-foreground hover:bg-accent/20 rounded-md cursor-pointer transition-colors text-left"
            >
                <Link2 className="w-4 h-4" />
                <span className="whitespace-nowrap">{linkCopied ? t("linkCopied") : t("shareAsLink")}</span>
            </button>

            {/* Share as QR Card */}
            <button
                type="button"
                role="menuitem"
                onClick={(e) => {
                    e.stopPropagation();
                    onShareQR();
                }}
                className="w-full flex items-center gap-3 px-3 py-2 text-sm text-foreground hover:bg-accent/20 rounded-md cursor-pointer transition-colors text-left"
            >
                <QrCode className="w-4 h-4" />
                <span className="whitespace-nowrap">{t("shareAsQrCard")}</span>
            </button>

            <div className="my-1 border-t border-(--border-color)/50"></div>
            {/* Download as Markdown */}
            <button
                type="button"
                role="menuitem"
                onClick={(e) => {
                    e.stopPropagation();
                    onDownloadMarkdown?.();
                }}
                className="w-full flex items-center gap-3 px-3 py-2 text-sm text-foreground hover:bg-accent/20 rounded-md cursor-pointer transition-colors text-left"
            >
                <FileCode className="w-4 h-4" />
                <span className="whitespace-nowrap">{t("downloadMarkdown")}</span>
            </button>
        </div>,
        document.body,
    );
}
