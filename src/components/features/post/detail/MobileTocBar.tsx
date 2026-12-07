"use client";

import { useState, useRef, useCallback, useMemo, useEffect } from "react";
import { Menu, X, Slash, ChevronLeft } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { extractTocHeadings, type TocItem } from "@/lib/toc";

interface MobileTocBarProps {
    title: string;
    headings?: TocItem[];
    content?: string;
}

export default function MobileTocBar({ title, headings: precomputedHeadings, content = "" }: MobileTocBarProps) {
    const t = useTranslations("post");
    const [isOpen, setIsOpen] = useState(false);
    const [activeId, setActiveId] = useState<string>("");
    const isClickNavigating = useRef(false);

    const headings = useMemo(
        () => precomputedHeadings ?? extractTocHeadings(content),
        [precomputedHeadings, content],
    );

    useEffect(() => {
        const observer = new IntersectionObserver(
            (entries) => {
                if (isClickNavigating.current) return;

                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        setActiveId(entry.target.id);
                    }
                });
            },
            { rootMargin: "-100px 0% -80% 0%" }
        );

        headings.forEach(({ id }) => {
            const element = document.getElementById(id);
            if (element) observer.observe(element);
        });

        return () => observer.disconnect();
    }, [headings]);

    const handleTocClick = useCallback((e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
        e.preventDefault();
        setActiveId(id);
        setIsOpen(false);
        isClickNavigating.current = true;

        const element = document.getElementById(id);
        if (element) {
            element.scrollIntoView({ behavior: "smooth" });
        }

        setTimeout(() => {
            isClickNavigating.current = false;
        }, 800);
    }, []);

    // Title will be truncated by CSS on mobile only

    useEffect(() => {
        if (!isOpen) return;
        const handleEscape = (e: KeyboardEvent) => {
            if (e.key === "Escape") setIsOpen(false);
        };
        window.addEventListener("keydown", handleEscape);
        return () => window.removeEventListener("keydown", handleEscape);
    }, [isOpen]);

    return (
        <div className="relative z-40 border-b border-(--border-color) bg-background">
            {/* Bar */}
            <div className="flex h-10 items-center md:px-2 px-3 gap-2">
                {/* TOC Button - Mobile only when headings exist */}
                {headings.length > 0 && (
                    <button
                        type="button"
                        onClick={() => setIsOpen((prev) => !prev)}
                        onTouchStart={(e) => e.stopPropagation()}
                        aria-label={t("onThisPage")}
                        aria-expanded={isOpen}
                        className="relative z-50 flex h-8 w-8 items-center justify-center rounded hover:bg-background-hover shrink-0 cursor-pointer"
                    >
                        {isOpen ? <X strokeWidth={2.5} className="w-4 h-4" /> : <Menu strokeWidth={2.5} className="w-4 h-4 text-(--foreground-dim)" />}
                    </button>
                )}

                {/* Breadcrumb - All screens */}
                <div className="flex min-w-0 flex-1 items-center gap-1.5 text-sm md:text-xs overflow-hidden leading-none text-foreground/50">
                    <Link
                        href="/post"
                        className="flex items-center justify-center rounded-sm w-7 h-7 hover:bg-foreground/10 hover:text-foreground transition-colors shrink-0"
                        title={t("backToPosts")}
                        aria-label={t("backToPosts")}
                    >
                        <ChevronLeft className="w-4 h-4" strokeWidth={3} />
                    </Link>
                    <Link href="/post" className="hover:text-foreground shrink-0 leading-none">
                        {t("postLabel")}
                    </Link>
                    <Slash className="w-3.5 h-3.5 text-foreground/30 shrink-0" />
                    <span className="text-foreground truncate md:whitespace-normal md:overflow-visible font-medium leading-none">{title}</span>
                </div>
            </div>

            {/* Dropdown TOC */}
            {isOpen && headings.length > 0 && (
                <>
                    {/* Backdrop overlay */}
                    <div
                        className="fixed inset-0 z-40"
                        onClick={() => setIsOpen(false)}
                        onTouchStart={() => setIsOpen(false)}
                    />

                    {/* TOC Panel */}
                    <div className="absolute left-0 right-0 top-full bg-background border-b border-(--border-color) z-50 max-h-[60vh] overflow-y-auto shadow-lg">
                        <nav aria-label={t("onThisPage")} className="p-4">
                            <h2 className="text-sm font-semibold text-foreground/70 mb-3 uppercase tracking-wider">
                                {t("onThisPage")}
                            </h2>
                            <ul className="space-y-1">
                                {headings.map(({ id, text, level }) => (
                                    <li key={id}>
                                        <a
                                            href={`#${id}`}
                                            onClick={(e) => handleTocClick(e, id)}
                                            className={`
                                                block text-sm py-1 px-3 rounded-md
                                                ${level === 3 ? "ml-6" : ""}
                                                ${activeId === id
                                                    ? "bg-accent/20 text-accent"
                                                    : "text-foreground/70 hover:bg-foreground/5"
                                                }
                                            `}
                                        >
                                            {text}
                                        </a>
                                    </li>
                                ))}
                            </ul>
                        </nav>
                    </div>
                </>
            )}
        </div>
    );
}
