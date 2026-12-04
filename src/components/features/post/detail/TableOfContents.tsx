"use client";

import { useEffect, useState, useRef, useCallback, useMemo } from "react";
import { useTranslations } from "next-intl";
import { extractTocHeadings, type TocItem } from "@/lib/toc";

interface TableOfContentsProps {
    headings?: TocItem[];
    content?: string;
}

export default function TableOfContents({ headings: precomputedHeadings, content = "" }: TableOfContentsProps) {
    const t = useTranslations("post");
    const [activeId, setActiveId] = useState<string>("");
    const isClickNavigating = useRef(false);

    const headings = useMemo(
        () => precomputedHeadings ?? extractTocHeadings(content),
        [precomputedHeadings, content],
    );

    useEffect(() => {
        const observer = new IntersectionObserver(
            (entries) => {
                // Only update from scroll if not currently navigating via click
                if (isClickNavigating.current) return;

                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        setActiveId(entry.target.id);
                    }
                });
            },
            { rootMargin: "-100px 0% -80% 0%" }
        );

        // Observe all headings
        headings.forEach(({ id }) => {
            const element = document.getElementById(id);
            if (element) observer.observe(element);
        });

        return () => observer.disconnect();
    }, [headings]);

    const containerRef = useRef<HTMLDivElement>(null);
    const navRef = useRef<HTMLElement>(null);
    const navTimerRef = useRef<NodeJS.Timeout | null>(null);
    const activeIdRef = useRef<string>(activeId);

    useEffect(() => {
        activeIdRef.current = activeId;
    }, [activeId]);

    // Keep active TOC item in view within the TOC sidebar without scrolling main/ancestor containers
    useEffect(() => {
        if (!activeId || !navRef.current) return;
        const nav = navRef.current;
        const activeLink = nav.querySelector<HTMLAnchorElement>(`a[href="#${activeId}"]`);
        if (!activeLink) return;

        const navRect = nav.getBoundingClientRect();
        const linkRect = activeLink.getBoundingClientRect();

        // Check if link is outside the visible area of the nav element
        if (linkRect.top < navRect.top + 8) {
            nav.scrollTop -= (navRect.top + 8 - linkRect.top);
        } else if (linkRect.bottom > navRect.bottom - 8) {
            nav.scrollTop += (linkRect.bottom - (navRect.bottom - 8));
        }
    }, [activeId]);

    const navigateToHeading = useCallback((targetId: string) => {
        setActiveId(targetId);
        activeIdRef.current = targetId;
        isClickNavigating.current = true;

        if (navTimerRef.current) clearTimeout(navTimerRef.current);

        const element = document.getElementById(targetId);
        if (element) {
            element.scrollIntoView({ behavior: "smooth", block: "start" });
        }

        navTimerRef.current = setTimeout(() => {
            isClickNavigating.current = false;
        }, 200);
    }, []);

    const handleClick = useCallback((e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
        e.preventDefault();
        navigateToHeading(id);
    }, [navigateToHeading]);

    useEffect(() => {
        return () => {
            if (navTimerRef.current) clearTimeout(navTimerRef.current);
        };
    }, []);

    if (headings.length === 0) return null;

    return (
        <div ref={containerRef} className="flex flex-col h-full select-none">
            <h2 className="px-4 text-xs font-semibold text-foreground/70 uppercase tracking-wider border-b border-(--border-color) py-2 whitespace-nowrap overflow-hidden">
                {t("onThisPage")}
            </h2>
            <nav ref={navRef} aria-label={t("onThisPage")} className="pl-4 overflow-y-auto flex-1">
                <ul className="space-y-1 mr-2 mb-10 mt-2">
                    {headings.map(({ id, text, level }) => (
                        <li key={id}>
                            <a
                                href={`#${id}`}
                                onClick={(e) => handleClick(e, id)}
                                className={`
                                    block text-xs border-l-2 transition-colors py-0.5
                                    ${level === 3 ? "pl-7" : "pl-2"}
                                    ${activeId === id
                                        ? "border-accent text-accent"
                                        : "border-transparent text-foreground/50 hover:text-foreground hover:border-foreground/30"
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
    );
}
