"use client";

import { useEffect, useSyncExternalStore } from "react";

const BANNER_STORAGE_PREFIX = "banner_dismissed_";

export function useBannerVisibility(id: string, cooldownMinutes: number) {
    const storageKey = `${BANNER_STORAGE_PREFIX}${id}`;
    const cooldownMs = cooldownMinutes * 60 * 1000;

    const subscribe = (callback: () => void) => {
        window.addEventListener("storage", callback);
        return () => window.removeEventListener("storage", callback);
    };

    const getSnapshot = () => {
        try {
            const dismissedAt = localStorage.getItem(storageKey);
            if (!dismissedAt) return true;
            return Date.now() - Number(dismissedAt) >= cooldownMs;
        } catch {
            return true;
        }
    };

    const isVisible = useSyncExternalStore(subscribe, getSnapshot, () => false);

    useEffect(() => {
        try {
            const dismissedAt = localStorage.getItem(storageKey);
            if (dismissedAt && Date.now() - Number(dismissedAt) >= cooldownMs) {
                localStorage.removeItem(storageKey);
            }
        } catch {
            // ignore storage errors
        }
    }, [cooldownMs, isVisible, storageKey]);

    return isVisible;
}

export function dismissBanner(id: string) {
    try {
        localStorage.setItem(`${BANNER_STORAGE_PREFIX}${id}`, Date.now().toString());
        window.dispatchEvent(new Event("storage"));
    } catch {
        // ignore storage errors
    }
}
