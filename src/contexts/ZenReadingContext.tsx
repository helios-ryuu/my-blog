"use client";

import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
    type ReactNode,
} from "react";
import { usePathname } from "next/navigation";

interface ZenReadingContextValue {
    isZenMode: boolean;
    canUseZenMode: boolean;
    toggleZenMode: () => void;
    exitZenMode: () => void;
}

const ZenReadingContext = createContext<ZenReadingContextValue | null>(null);

const DESKTOP_MEDIA_QUERY = "(min-width: 768px)";

function matchesPostDetailRoute(pathname: string): boolean {
    return /^\/post\/[^/]+\/?$/.test(pathname);
}

export function ZenReadingProvider({ children }: { children: ReactNode }) {
    const pathname = usePathname();
    const isPostDetailRoute = matchesPostDetailRoute(pathname);
    const [isDesktop, setIsDesktop] = useState(false);
    const [rawZenMode, setRawZenMode] = useState(false);

    useEffect(() => {
        if (typeof window === "undefined") return;
        const mq = window.matchMedia(DESKTOP_MEDIA_QUERY);
        const sync = () => {
            setIsDesktop(mq.matches);
            if (!mq.matches) {
                setRawZenMode(false);
            }
        };
        sync();
        mq.addEventListener("change", sync);
        return () => mq.removeEventListener("change", sync);
    }, []);

    useEffect(() => {
        if (!isPostDetailRoute) {
            setRawZenMode(false);
        }
    }, [isPostDetailRoute]);

    const canUseZenMode = isPostDetailRoute && isDesktop;
    const isZenMode = canUseZenMode && rawZenMode;

    const exitZenMode = useCallback(() => {
        setRawZenMode(false);
    }, []);

    const toggleZenMode = useCallback(() => {
        if (!canUseZenMode) return;
        setRawZenMode((prev) => !prev);
    }, [canUseZenMode]);

    useEffect(() => {
        if (!isZenMode) return;
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key !== "Escape" || event.defaultPrevented) return;
            // Let nested dialogs (e.g. Share QR popup) handle Escape first
            if (document.querySelector('[aria-modal="true"]')) return;
            setRawZenMode(false);
        };
        document.addEventListener("keydown", handleKeyDown);
        return () => document.removeEventListener("keydown", handleKeyDown);
    }, [isZenMode]);

    const value = useMemo<ZenReadingContextValue>(
        () => ({
            isZenMode,
            canUseZenMode,
            toggleZenMode,
            exitZenMode,
        }),
        [canUseZenMode, exitZenMode, isZenMode, toggleZenMode],
    );

    return <ZenReadingContext.Provider value={value}>{children}</ZenReadingContext.Provider>;
}

export function useZenReading(): ZenReadingContextValue {
    const context = useContext(ZenReadingContext);
    if (!context) {
        throw new Error("useZenReading must be used within ZenReadingProvider");
    }
    return context;
}
