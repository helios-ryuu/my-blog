"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { copyToClipboard } from "@/lib/clipboard";

/**
 * Shared hook for post share interactions:
 * context menu, long-press, clipboard copy, QR popup, markdown download.
 *
 * Used by PostCard, PostListItem, and PostShareActions.
 */
export function usePostShareInteractions(slug: string) {
    const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
    const [showQRPopup, setShowQRPopup] = useState(false);
    const [linkCopied, setLinkCopied] = useState(false);
    const [postUrl, setPostUrl] = useState(`/post/${slug}`);
    const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const copyResetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const touchMoved = useRef(false);

    useEffect(() => {
        return () => {
            if (longPressTimer.current) clearTimeout(longPressTimer.current);
            if (copyResetTimer.current) clearTimeout(copyResetTimer.current);
        };
    }, []);

    const absolutePostUrl = useCallback(() => `${window.location.origin}/post/${slug}`, [slug]);

    const handleContextMenu = useCallback((e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setContextMenu({ x: e.clientX, y: e.clientY });
    }, []);

    const handleTouchStart = useCallback((e: React.TouchEvent) => {
        const touch = e.touches[0];
        if (!touch) return;
        const { clientX, clientY } = touch;
        touchMoved.current = false;
        if (longPressTimer.current) clearTimeout(longPressTimer.current);
        longPressTimer.current = setTimeout(() => {
            if (!touchMoved.current) {
                setContextMenu({ x: clientX, y: clientY });
            }
        }, 500);
    }, []);

    const handleTouchMove = useCallback(() => {
        touchMoved.current = true;
        if (longPressTimer.current) {
            clearTimeout(longPressTimer.current);
            longPressTimer.current = null;
        }
    }, []);

    const handleTouchEnd = useCallback(() => {
        if (longPressTimer.current) {
            clearTimeout(longPressTimer.current);
            longPressTimer.current = null;
        }
    }, []);

    const handleCloseMenu = useCallback(() => {
        setContextMenu(null);
        setLinkCopied(false);
    }, []);

    const handleCopyLink = useCallback(async () => {
        const copied = await copyToClipboard(absolutePostUrl());
        if (!copied) return;
        setLinkCopied(true);
        if (copyResetTimer.current) clearTimeout(copyResetTimer.current);
        copyResetTimer.current = setTimeout(() => {
            setContextMenu(null);
            setLinkCopied(false);
        }, 1000);
    }, [absolutePostUrl]);

    const handleOpenQRPopup = useCallback(() => {
        setPostUrl(absolutePostUrl());
        setContextMenu(null);
        setShowQRPopup(true);
    }, [absolutePostUrl]);

    const handleCloseQRPopup = useCallback(() => {
        setShowQRPopup(false);
    }, []);

    const handleDownloadMarkdown = useCallback(() => {
        const downloadUrl = `/api/posts/${slug}/download`;
        const link = document.createElement("a");
        link.href = downloadUrl;
        link.download = `${slug}.md`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setContextMenu(null);
    }, [slug]);

    return {
        // State
        contextMenu,
        showQRPopup,
        linkCopied,
        postUrl,
        // Handlers
        handleContextMenu,
        handleTouchStart,
        handleTouchMove,
        handleTouchEnd,
        handleCloseMenu,
        handleCopyLink,
        handleOpenQRPopup,
        handleCloseQRPopup,
        handleDownloadMarkdown,
    };
}
