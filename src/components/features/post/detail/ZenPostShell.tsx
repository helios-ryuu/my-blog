"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { List, Minimize2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useZenReading } from "@/contexts/ZenReadingContext";
import type { TocItem } from "@/lib/toc";

interface ZenPostShellProps {
    headings: TocItem[];
    mobileToc: ReactNode;
    desktopToc: ReactNode;
    article: ReactNode;
    desktopRelated: ReactNode;
}

/**
 * Wraps post detail columns to seamlessly enter/exit desktop Zen Reading Mode
 * without losing SSR rendering of MDX article content.
 */
export default function ZenPostShell({
    headings,
    mobileToc,
    desktopToc,
    article,
    desktopRelated,
}: ZenPostShellProps) {
    const t = useTranslations("zen");
    const { isZenMode, exitZenMode } = useZenReading();
    const [progress, setProgress] = useState(0);
    const [isTocOpen, setIsTocOpen] = useState(false);
    const pillRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!isZenMode) {
            setIsTocOpen(false);
            setProgress(0);
            return;
        }

        const scrollEl = document.querySelector("main");
        const computeProgress = () => {
            if (scrollEl && scrollEl.scrollHeight > scrollEl.clientHeight + 2) {
                const max = Math.max(1, scrollEl.scrollHeight - scrollEl.clientHeight);
                setProgress(Math.min(100, Math.max(0, Math.round((scrollEl.scrollTop / max) * 100))));
            } else {
                const docMax = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
                setProgress(Math.min(100, Math.max(0, Math.round((window.scrollY / docMax) * 100))));
            }
        };

        computeProgress();
        scrollEl?.addEventListener("scroll", computeProgress, { passive: true });
        window.addEventListener("scroll", computeProgress, { passive: true });
        window.addEventListener("resize", computeProgress);
        return () => {
            scrollEl?.removeEventListener("scroll", computeProgress);
            window.removeEventListener("scroll", computeProgress);
            window.removeEventListener("resize", computeProgress);
        };
    }, [isZenMode]);

    useEffect(() => {
        if (!isTocOpen) return;
        const handleOutside = (event: MouseEvent) => {
            if (pillRef.current && !pillRef.current.contains(event.target as Node)) {
                setIsTocOpen(false);
            }
        };
        document.addEventListener("mousedown", handleOutside);
        return () => document.removeEventListener("mousedown", handleOutside);
    }, [isTocOpen]);

    function handleJumpHeading(id: string) {
        const el = document.getElementById(id);
        if (el) {
            el.scrollIntoView({ behavior: "smooth", block: "start" });
        }
        setIsTocOpen(false);
    }

    return (
        <div className="flex flex-col bg-background">
            {isZenMode && (
                <div
                    role="progressbar"
                    aria-label={t("progressLabel")}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={progress}
                    className="fixed top-0 left-0 right-0 z-[140] h-[2.5px] bg-foreground/10 pointer-events-none"
                >
                    <div
                        className="h-full bg-accent transition-[width] duration-100 ease-out"
                        style={{ width: `${progress}%` }}
                    />
                </div>
            )}

            {!isZenMode && (
                <div className="shrink-0 z-40 md:hidden">
                    {mobileToc}
                </div>
            )}

            <div className="flex gap-2 px-4 md:px-0 max-w-dvw mx-auto w-full">
                {!isZenMode && (
                    <aside className="hidden md:block w-68 flex-none border-r border-(--border-color)">
                        <div className="sticky top-0 h-[calc(100vh-6rem)] overflow-hidden">
                            {desktopToc}
                        </div>
                    </aside>
                )}

                <article
                    className={
                        isZenMode
                            ? "flex-1 min-w-0 mx-auto w-full max-w-[1100px] py-8 md:py-12 px-4 sm:px-6 lg:px-8"
                            : "flex-1 min-w-0 mx-auto py-6 md:py-4 sm:px-8 lg:px-12 xl:px-16 2xl:px-20"
                    }
                >
                    {article}
                </article>

                {!isZenMode && (
                    <aside className="hidden xl:block w-72 flex-none pt-6 pb-10 pr-4">
                        <div className="sticky top-0 max-h-[calc(100vh-6rem)] overflow-y-auto">
                            {desktopRelated}
                        </div>
                    </aside>
                )}
            </div>

            {isZenMode && (
                <div
                    ref={pillRef}
                    className="hidden md:flex fixed bottom-5 right-6 z-[95] flex-col items-end gap-2"
                >
                    {isTocOpen && headings.length > 0 && (
                        <div className="w-72 max-h-80 overflow-y-auto rounded-xl border border-(--border-color) bg-background/95 backdrop-blur-md shadow-2xl p-2">
                            <div className="flex items-center justify-between px-2 py-1.5 mb-1 border-b border-(--border-color)/70">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-foreground/60">
                                    {t("quickToc")}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setIsTocOpen(false)}
                                    aria-label={t("closeToc")}
                                    className="p-0.5 rounded hover:bg-foreground/10 text-foreground/55 hover:text-foreground cursor-pointer"
                                >
                                    <X size={13} />
                                </button>
                            </div>
                            <nav className="space-y-0.5">
                                {headings.map((h) => (
                                    <button
                                        key={h.id}
                                        type="button"
                                        onClick={() => handleJumpHeading(h.id)}
                                        className={`w-full text-left rounded-md px-2 py-1.5 text-xs transition-colors hover:bg-accent/15 hover:text-accent cursor-pointer truncate ${
                                            h.level === 3 ? "pl-5 text-foreground/65" : "font-medium text-foreground/85"
                                        }`}
                                        title={h.text}
                                    >
                                        {h.text}
                                    </button>
                                ))}
                            </nav>
                        </div>
                    )}

                    <div className="inline-flex items-center gap-1 rounded-full border border-(--border-color) bg-background/90 backdrop-blur-md px-2 py-1.5 shadow-xl text-xs">
                        {headings.length > 0 && (
                            <button
                                type="button"
                                onClick={() => setIsTocOpen((prev) => !prev)}
                                aria-expanded={isTocOpen}
                                title={t("quickToc")}
                                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                                    isTocOpen
                                        ? "bg-accent/15 text-accent"
                                        : "text-foreground/75 hover:bg-foreground/10 hover:text-foreground"
                                }`}
                            >
                                <List size={13} />
                                <span>{t("quickToc")}</span>
                            </button>
                        )}
                        <span className="px-2 font-mono text-[11px] text-foreground/55 tabular-nums">
                            {progress}%
                        </span>
                        <button
                            type="button"
                            onClick={exitZenMode}
                            title={t("exitHint")}
                            className="inline-flex items-center gap-1.5 rounded-full bg-accent/15 px-3 py-1 font-medium text-accent hover:bg-accent hover:text-white transition-colors cursor-pointer"
                        >
                            <Minimize2 size={13} />
                            <span>{t("exitButton")}</span>
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
