"use client";

import { useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import { usePathname } from "next/navigation";
import { useLocale } from "next-intl";
import { ThemeProvider } from "next-themes";
import Banner from "@/components/layout/Banner";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileSearchBar from "@/components/layout/MobileSearchBar";
import NavigationPanel from "@/components/layout/NavigationPanel";
import OverlayEffectsLayer from "@/components/layout/OverlayEffectsLayer";
import PageLoadingShell from "@/components/layout/PageLoadingShell";
import dynamic from "next/dynamic";
import { ToastProvider } from "@/components/ui/Toast";
import { AdminCacheProvider } from "@/contexts/AdminCacheContext";
import { OverlayEffectsProvider } from "@/contexts/OverlayEffectsContext";
import { SiteSettingsProvider, useSiteSettings } from "@/contexts/SiteSettingsContext";
import { ZenReadingProvider, useZenReading } from "@/contexts/ZenReadingContext";
import { isSafeUrl, sanitizeBannerHtml } from "@/lib/sanitize-html";

const HomeBackground = dynamic(() => import("@/components/ui/HomeBackground"), { ssr: false });
const PostBackground = dynamic(() => import("@/components/ui/PostBackground"), { ssr: false });
import { UserProvider } from "@/contexts/UserContext";
import { DEFAULT_BANNER_CONFIG, type BannerConfig } from "@/config/site";
import type { OverlayEffectsPublicConfig } from "@/config/overlay-effects";
import { NAVIGATION_START_EVENT, startNavigationLoading } from "@/lib/navigation-loading";
import { PostFilterProvider } from "@/contexts/PostFilterContext";
import type { User } from "@/types/user";

function AppShellContent({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const locale = useLocale();
    const { bannerConfig } = useSiteSettings();
    const { isZenMode } = useZenReading();
    const cfg = bannerConfig || DEFAULT_BANNER_CONFIG;
    const isHomePage = pathname === "/";
    const isPostPage = pathname === "/post";
    const isPostRoute = isPostPage || pathname.startsWith("/post/");
    const isDocsRoute = pathname === "/docs" || pathname.startsWith("/docs/");
    const isProfilePage = pathname === "/profile" || pathname.startsWith("/profile/");
    const isPostEditorPage = pathname === "/admin/posts/new" || /^\/admin\/posts\/[^/]+\/edit\/?$/.test(pathname);
    const [navigationTarget, setNavigationTarget] = useState<string | null>(null);
    const [hasActiveModal, setHasActiveModal] = useState(false);
    const visitedPathsRef = useRef<Set<string>>(new Set([pathname]));

    useEffect(() => {
        if (typeof document === "undefined") return;
        let rafId = 0;
        const syncModalState = () => {
            rafId = 0;
            setHasActiveModal(Boolean(document.querySelector('[aria-modal="true"]')));
        };
        const scheduleCheck = () => {
            if (!rafId) rafId = requestAnimationFrame(syncModalState);
        };
        const hasModalNode = (nodes: NodeList) => {
            for (const node of nodes) {
                if (node instanceof Element && (node.hasAttribute("aria-modal") || node.querySelector('[aria-modal="true"]'))) {
                    return true;
                }
            }
            return false;
        };

        syncModalState();
        const observer = new MutationObserver((mutations) => {
            for (const mutation of mutations) {
                if (mutation.type === "attributes") {
                    scheduleCheck();
                    return;
                }
                if (mutation.type === "childList" && (hasModalNode(mutation.addedNodes) || hasModalNode(mutation.removedNodes))) {
                    scheduleCheck();
                    return;
                }
            }
        });
        observer.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ["aria-modal"],
        });
        return () => {
            observer.disconnect();
            if (rafId) cancelAnimationFrame(rafId);
        };
    }, []);

    useEffect(() => {
        visitedPathsRef.current.add(pathname);
        setNavigationTarget(null);
    }, [pathname]);

    useEffect(() => {
        const handleNavigationStart = (event: Event) => {
            const targetPath = (event as CustomEvent<string>).detail;
            // If this route was already loaded in the current session, switch directly from cache without showing loading skeleton
            if (visitedPathsRef.current.has(targetPath)) {
                return;
            }
            setNavigationTarget(targetPath);
        };

        window.addEventListener(NAVIGATION_START_EVENT, handleNavigationStart);
        return () => window.removeEventListener(NAVIGATION_START_EVENT, handleNavigationStart);
    }, []);

    useEffect(() => {
        if (!navigationTarget) return;
        const timeout = window.setTimeout(() => setNavigationTarget(null), 5_000);
        return () => window.clearTimeout(timeout);
    }, [navigationTarget]);

    function handleClickCapture(event: ReactMouseEvent<HTMLDivElement>) {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        if (!(event.target instanceof Element)) return;

        const link = event.target.closest<HTMLAnchorElement>("a[href]");
        if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
        const rawHref = link.getAttribute("href");
        if (!rawHref || rawHref.startsWith("#")) return;
        startNavigationLoading(link.href);
    }

    const sanitizedBannerHtml = useMemo(() => {
        const raw = typeof cfg.content === "object" ? (cfg.content[locale as "vi" | "en"] ?? cfg.content.vi) : cfg.content;
        return sanitizeBannerHtml(raw);
    }, [cfg.content, locale]);

    const safeBannerButtonLink = isSafeUrl(cfg.buttonLink, { allowRelative: true }) ? cfg.buttonLink : "#";

    return (
        <div
            className="relative flex min-h-screen flex-col md:h-screen md:overflow-hidden"
            onClickCapture={handleClickCapture}
        >
            {isHomePage && (
                <div className="pointer-events-none absolute inset-0 z-0">
                    <HomeBackground />
                </div>
            )}
            {isPostPage && (
                <PostBackground />
            )}

            {!isPostEditorPage && !isZenMode && (
                <div className={`relative z-20 transition-opacity duration-150 ${hasActiveModal ? "invisible pointer-events-none opacity-0" : ""}`}>
                    {cfg.enabled && (
                        <Banner
                            id="site-banner"
                            gradient={`linear-gradient(to right, ${cfg.color1}, ${cfg.color2}, ${cfg.color3})`}
                            height={cfg.height}
                            cooldownMinutes={cfg.cooldownMinutes}
                            content={
                                <div className="inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
                                    <span dangerouslySetInnerHTML={{ __html: sanitizedBannerHtml }} />
                                    {cfg.hasButton && (
                                        <a
                                            href={safeBannerButtonLink}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            style={{
                                                backgroundColor: `color-mix(in srgb, ${cfg.buttonBgColor} ${cfg.buttonOpacity ?? 100}%, transparent)`,
                                                borderColor: cfg.buttonBorderColor ?? cfg.buttonBgColor,
                                                borderWidth: "1.5px",
                                                color: cfg.buttonTextColor,
                                            }}
                                            className="rounded-[7px] border-[1.5px] px-3 py-0.5 text-xs transition-colors hover:opacity-85"
                                        >
                                            {typeof cfg.buttonText === "object" ? (cfg.buttonText[locale as "vi" | "en"] ?? cfg.buttonText.vi) : cfg.buttonText}
                                        </a>
                                    )}
                                </div>
                            }
                        />
                    )}
                </div>
            )}

            <div className="relative z-30 flex flex-1 flex-col md:min-h-0">
                {!isPostEditorPage && !isZenMode && (
                    <div
                        id="app-site-header"
                        className={`relative z-[100] transition-opacity duration-150 ${hasActiveModal ? "invisible pointer-events-none opacity-0" : ""}`}
                    >
                        <Header />
                        <NavigationPanel floating={true} />
                    </div>
                )}
                <PostFilterProvider>
                    {!isPostEditorPage && !hasActiveModal && !isZenMode && <MobileSearchBar />}
                    <div className="relative flex-1 md:min-h-0">
                        <main className={`md:h-full md:overflow-auto ${isHomePage || isPostPage || isProfilePage ? "bg-transparent" : "bg-background"}`}>
                            <div className="flex min-h-full flex-col pb-[env(safe-area-inset-bottom)]">
                                <div className={`min-h-0 flex-1 ${!isHomePage && !isPostRoute && !isDocsRoute && !isPostEditorPage ? "pt-3 sm:pt-4 md:pt-8 lg:pt-10" : ""}`}>
                                    {navigationTarget ? <PageLoadingShell /> : children}
                                </div>
                                {!isPostEditorPage && !isZenMode && <Footer />}
                            </div>
                        </main>
                    </div>
                </PostFilterProvider>
            </div>
        </div>
    );
}

export default function AppShell({
    children,
    initialAccentColor,
    initialBannerConfig,
    initialOverlayEffectsConfig,
    initialUser,
}: {
    children: React.ReactNode;
    initialAccentColor: string;
    initialBannerConfig?: BannerConfig;
    initialOverlayEffectsConfig?: OverlayEffectsPublicConfig;
    initialUser?: User | null;
}) {
    return (
        <ThemeProvider attribute="class" defaultTheme="dark" storageKey="helios-blog-theme" enableSystem={false} enableColorScheme={false}>
            <SiteSettingsProvider initialAccentColor={initialAccentColor} initialBannerConfig={initialBannerConfig}>
                <OverlayEffectsProvider initialConfig={initialOverlayEffectsConfig}>
                    <UserProvider initialUser={initialUser}>
                        <AdminCacheProvider>
                            <ZenReadingProvider>
                                <ToastProvider>
                                    <AppShellContent>{children}</AppShellContent>
                                    <OverlayEffectsLayer />
                                </ToastProvider>
                            </ZenReadingProvider>
                        </AdminCacheProvider>
                    </UserProvider>
                </OverlayEffectsProvider>
            </SiteSettingsProvider>
        </ThemeProvider>
    );
}
