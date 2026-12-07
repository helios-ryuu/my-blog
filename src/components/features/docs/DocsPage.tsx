"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import {
    BookOpen,
    ChevronLeft,
    ChevronRight,
    Clock,
    Download,
    List,
    Pencil,
    Search,
    X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import TableOfContents from "@/components/features/post/detail/TableOfContents";
import { downloadMdxTemplate } from "@/lib/mdx-frontmatter";
import { formatLocalizedDate } from "@/lib/format";
import { useUser } from "@/contexts/UserContext";
import type { DocItem } from "@/data/docs-content";
import type { TocItem } from "@/lib/toc";

export interface RenderedDocSection extends DocItem {
    headings: TocItem[];
    renderedContent: ReactNode;
}

interface DocsPageProps {
    sections: RenderedDocSection[];
}

export default function DocsPage({ sections }: DocsPageProps) {
    const t = useTranslations("docs");
    const tPost = useTranslations("post");
    const locale = useLocale();
    const { user } = useUser();
    const isAdmin = user?.role === "admin";
    const [activeSlug, setActiveSlug] = useState<string>(() => sections[0]?.slug ?? "");
    const [topicQuery, setTopicQuery] = useState("");
    const [isMobileTocOpen, setIsMobileTocOpen] = useState(false);

    // Sync initial ?topic=<slug> deep-link after hydration
    useEffect(() => {
        if (typeof window === "undefined") return;
        const param = new URLSearchParams(window.location.search).get("topic");
        if (param && sections.some((s) => s.slug === param)) {
            setActiveSlug(param);
        }
    }, [sections]);

    const filteredSections = useMemo(() => {
        const needle = topicQuery.trim().toLowerCase();
        if (!needle) return sections;
        return sections.filter(
            (s) =>
                s.title.toLowerCase().includes(needle)
                || s.slug.toLowerCase().includes(needle)
                || s.description.toLowerCase().includes(needle),
        );
    }, [sections, topicQuery]);

    const activeSection = sections.find((s) => s.slug === activeSlug) ?? sections[0];
    const activeIdx = activeSection ? sections.findIndex((s) => s.slug === activeSection.slug) : -1;
    const prevSection = activeIdx > 0 ? sections[activeIdx - 1] : null;
    const nextSection = activeIdx >= 0 && activeIdx < sections.length - 1 ? sections[activeIdx + 1] : null;

    function selectTopic(slug: string) {
        setActiveSlug(slug);
        setIsMobileTocOpen(false);
        if (typeof window !== "undefined") {
            const url = new URL(window.location.href);
            url.searchParams.set("topic", slug);
            window.history.replaceState(null, "", url.toString());
            const main = document.querySelector("main");
            if (main) main.scrollTo({ top: 0, behavior: "smooth" });
            else window.scrollTo({ top: 0, behavior: "smooth" });
        }
    }

    if (!activeSection) {
        return (
            <div className="mx-auto max-w-2xl px-4 py-20 text-center text-sm text-foreground/60">
                {t("emptyState")}
            </div>
        );
    }

    const editHref = `/admin?editDocs=${encodeURIComponent(activeSection.slug)}`;
    const isMdxTopic = /markdown|mdx/i.test(activeSection.slug) || /markdown|mdx/i.test(activeSection.title);

    return (
        <div className="flex flex-col w-full bg-background">
            {/* Mobile Topic Selector & TOC Bar */}
            <div className="lg:hidden border-b border-(--border-color) px-4 py-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                        <BookOpen size={15} className="text-accent shrink-0" />
                        <select
                            aria-label={t("topicsHeader")}
                            value={activeSection.slug}
                            onChange={(e) => selectTopic(e.target.value)}
                            className="h-8 min-w-0 flex-1 rounded-md border border-(--border-color) bg-background px-2.5 text-xs font-medium text-foreground focus-visible:border-accent"
                        >
                            {sections.map((sec, idx) => (
                                <option key={sec.id || sec.slug} value={sec.slug}>
                                    {idx + 1}. {sec.title}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                        {activeSection.headings.length > 0 && (
                            <button
                                type="button"
                                onClick={() => setIsMobileTocOpen((prev) => !prev)}
                                aria-expanded={isMobileTocOpen}
                                aria-label={tPost("onThisPage")}
                                className={`inline-flex h-8 w-8 items-center justify-center rounded-md border transition-colors cursor-pointer ${isMobileTocOpen
                                    ? "border-accent/45 bg-accent/10 text-accent"
                                    : "border-(--border-color) bg-background text-foreground/75"
                                    }`}
                            >
                                <List size={14} />
                            </button>
                        )}
                        {isAdmin && (
                            <Link
                                href={editHref}
                                className="inline-flex h-8 items-center gap-1 rounded-md border border-(--border-color) bg-background px-2.5 text-xs font-medium text-foreground/80 hover:border-accent hover:text-accent transition-colors"
                            >
                                <Pencil size={12} />
                                <span>{t("editShort")}</span>
                            </Link>
                        )}
                        {isMdxTopic && (
                            <button
                                type="button"
                                onClick={() => downloadMdxTemplate("post-template.mdx")}
                                title={t("downloadTemplate")}
                                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-accent/40 bg-accent/10 px-2.5 text-xs font-medium text-accent hover:bg-accent/20 transition-colors cursor-pointer shrink-0"
                            >
                                <Download size={13} />
                                <span className="hidden sm:inline">{t("downloadTemplate")}</span>
                            </button>
                        )}
                    </div>
                </div>

                {isMobileTocOpen && activeSection.headings.length > 0 && (
                    <nav aria-label={tPost("onThisPage")} className="rounded-lg border border-(--border-color) bg-foreground/[0.025] p-3 max-h-60 overflow-y-auto">
                        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-foreground/50">
                            {tPost("onThisPage")}
                        </p>
                        <ul className="space-y-1">
                            {activeSection.headings.map((heading) => (
                                <li key={heading.id} className={heading.level === 3 ? "pl-3" : ""}>
                                    <a
                                        href={`#${heading.id}`}
                                        onClick={(e) => {
                                            e.preventDefault();
                                            setIsMobileTocOpen(false);
                                            document.getElementById(heading.id)?.scrollIntoView({ behavior: "smooth" });
                                        }}
                                        className="block rounded px-2 py-1 text-xs text-foreground/75 hover:bg-foreground/5 hover:text-accent transition-colors"
                                    >
                                        {heading.text}
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </nav>
                )}
            </div>

            <div className="flex gap-2 px-4 md:px-0 max-w-dvw mx-auto w-full bg-background">
                {/* Left Sidebar: Documentation Navigation Hub */}
                <aside className="hidden lg:block w-72 flex-none border-r border-(--border-color) bg-background">
                    <div className="sticky top-0 h-[calc(100vh-4.5rem)] flex flex-col justify-between p-4 overflow-hidden">
                        <div className="flex flex-col min-h-0 flex-1 space-y-3.5">
                            <div className="pb-3 border-b border-(--border-color) shrink-0">
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 text-accent font-mono text-xs font-bold uppercase tracking-widest">
                                        <BookOpen size={14} />
                                        <span>{t("hubLabel")}</span>
                                    </div>
                                    <span className="rounded-full border border-(--border-color) bg-foreground/[0.04] px-2 py-0.5 text-[10px] font-mono text-foreground/55">
                                        {t("topicCount", { count: sections.length })}
                                    </span>
                                </div>
                                <p className="mt-1.5 text-xs text-foreground/60 leading-relaxed">
                                    {t("hubSubtitle")}
                                </p>
                            </div>

                            {sections.length > 3 && (
                                <div className="relative shrink-0">
                                    <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-foreground/45" />
                                    <input
                                        type="search"
                                        value={topicQuery}
                                        onChange={(e) => setTopicQuery(e.target.value)}
                                        placeholder={t("searchTopicsPlaceholder")}
                                        aria-label={t("searchTopicsPlaceholder")}
                                        className="h-8 w-full rounded-lg border border-(--border-color) bg-background pl-8 pr-7 text-xs text-foreground placeholder:text-foreground/40 focus:outline-none focus:border-accent"
                                    />
                                    {topicQuery && (
                                        <button
                                            type="button"
                                            onClick={() => setTopicQuery("")}
                                            aria-label={t("searchTopicsPlaceholder")}
                                            className="absolute right-2 top-1/2 -translate-y-1/2 text-foreground/45 hover:text-foreground cursor-pointer"
                                        >
                                            <X className="h-3.5 w-3.5" />
                                        </button>
                                    )}
                                </div>
                            )}

                            <nav aria-label={t("topicsHeader")} className="flex-1 min-h-0 overflow-y-auto space-y-1 pr-0.5">
                                <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-foreground/45">
                                    {t("topicsHeader")}
                                </p>
                                {filteredSections.length === 0 ? (
                                    <p className="px-2 py-3 text-xs text-foreground/50">
                                        {t("noMatchingTopics")}
                                    </p>
                                ) : (
                                    filteredSections.map((sec) => {
                                        const originalIndex = sections.findIndex((s) => s.slug === sec.slug);
                                        const isActive = sec.slug === activeSection.slug;
                                        return (
                                            <button
                                                key={sec.id || sec.slug}
                                                type="button"
                                                onClick={() => selectTopic(sec.slug)}
                                                className={`w-full flex items-center gap-2.5 rounded-[0.8rem] px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${isActive
                                                    ? "bg-accent/15 text-accent font-semibold border border-accent/30"
                                                    : "text-foreground/75 hover:bg-foreground/5 hover:text-foreground border border-transparent"
                                                    }`}
                                            >
                                                <span
                                                    className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[0.375rem] text-[11px] font-mono ${isActive
                                                        ? "bg-accent text-white"
                                                        : "bg-foreground/10 text-foreground/60"
                                                        }`}
                                                >
                                                    {originalIndex + 1}
                                                </span>
                                                <span className="truncate">{sec.title}</span>
                                            </button>
                                        );
                                    })
                                )}
                            </nav>
                        </div>

                        {isAdmin && (
                            <div className="pt-3 border-t border-(--border-color) shrink-0">
                                <Link
                                    href={editHref}
                                    className="w-full inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-(--border-color) bg-background px-3 text-xs font-medium text-foreground/75 hover:border-accent hover:text-accent transition-colors"
                                >
                                    <Pencil size={12} />
                                    <span>{t("editInAdmin")}</span>
                                </Link>
                            </div>
                        )}
                    </div>
                </aside>

                {/* Center: Main Documentation Article */}
                <article className="flex-1 min-w-0 mx-auto py-5 md:pt-14 md:pb-8 md:px-6 lg:px-7 max-w-5xl bg-background">
                    <header className="mb-8 pb-6 border-b border-(--border-color)">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-accent/30 bg-accent/10 px-2.5 py-0.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-accent truncate">
                                    {t("badgeLabel")} · /{activeSection.slug}
                                </span>
                                {activeSection.updatedAt && (
                                    <span className="inline-flex items-center gap-1 text-xs text-foreground/50">
                                        <Clock size={12} />
                                        {t("lastUpdated", {
                                            date: formatLocalizedDate(activeSection.updatedAt, locale),
                                        })}
                                    </span>
                                )}
                            </div>

                            {isMdxTopic && (
                                <button
                                    type="button"
                                    onClick={() => downloadMdxTemplate("post-template.mdx")}
                                    className="hidden lg:inline-flex h-7 items-center gap-1.5 rounded-md border border-accent/35 bg-accent/10 px-2.5 text-xs font-medium text-accent hover:bg-accent/20 transition-colors cursor-pointer"
                                >
                                    <Download size={12} />
                                    <span>{t("downloadTemplate")}</span>
                                </button>
                            )}
                        </div>

                        <h1 className="text-2xl sm:text-3xl font-bold text-foreground">
                            {activeSection.title}
                        </h1>
                        {activeSection.description && (
                            <p className="mt-2 text-sm text-foreground/70 leading-relaxed">
                                {activeSection.description}
                            </p>
                        )}
                    </header>

                    <div className="prose prose-lg max-w-none pb-10">
                        {activeSection.renderedContent}
                    </div>

                    {(prevSection || nextSection) && (
                        <nav
                            aria-label={t("topicsHeader")}
                            className="mt-4 pt-6 border-t border-(--border-color) grid grid-cols-1 sm:grid-cols-2 gap-3"
                        >
                            {prevSection ? (
                                <button
                                    type="button"
                                    onClick={() => selectTopic(prevSection.slug)}
                                    className="flex flex-col items-start rounded-xl border border-(--border-color) bg-foreground/[0.02] p-3.5 text-left hover:border-accent/45 hover:bg-foreground/[0.04] transition-colors cursor-pointer"
                                >
                                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-foreground/50">
                                        <ChevronLeft size={12} />
                                        {t("previousTopic")}
                                    </span>
                                    <span className="mt-1 text-sm font-semibold text-foreground line-clamp-1">
                                        {prevSection.title}
                                    </span>
                                </button>
                            ) : (
                                <div className="hidden sm:block" />
                            )}
                            {nextSection && (
                                <button
                                    type="button"
                                    onClick={() => selectTopic(nextSection.slug)}
                                    className="flex flex-col items-end rounded-xl border border-(--border-color) bg-foreground/[0.02] p-3.5 text-right hover:border-accent/45 hover:bg-foreground/[0.04] transition-colors cursor-pointer"
                                >
                                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-foreground/50">
                                        {t("nextTopic")}
                                        <ChevronRight size={12} />
                                    </span>
                                    <span className="mt-1 text-sm font-semibold text-foreground line-clamp-1">
                                        {nextSection.title}
                                    </span>
                                </button>
                            )}
                        </nav>
                    )}
                </article>

                {/* Right Sidebar: Table of Contents */}
                <aside className="hidden xl:block w-68 flex-none border-l border-(--border-color) bg-background">
                    <div className="sticky top-0 h-[calc(100vh-4.5rem)] overflow-hidden">
                        <TableOfContents headings={activeSection.headings} content={activeSection.content} />
                    </div>
                </aside>
            </div>
        </div>
    );
}
