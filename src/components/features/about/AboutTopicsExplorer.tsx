"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronDown, ChevronUp, FolderKanban, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import type { DbCategory } from "@/types/database";

interface AboutTopicItem extends DbCategory {
    postCount: number;
}

interface AboutTopicsExplorerProps {
    categories: AboutTopicItem[];
}

const DEFAULT_VISIBLE_TOPICS = 6;

export default function AboutTopicsExplorer({ categories }: AboutTopicsExplorerProps) {
    const t = useTranslations("about");
    const [query, setQuery] = useState("");
    const [onlyWithPosts, setOnlyWithPosts] = useState(false);
    const [showAll, setShowAll] = useState(false);

    const populatedCount = useMemo(
        () => categories.filter((c) => c.postCount > 0).length,
        [categories],
    );

    const sortedCategories = useMemo(() => {
        return [...categories].sort((a, b) => {
            if (a.postCount > 0 && b.postCount === 0) return -1;
            if (a.postCount === 0 && b.postCount > 0) return 1;
            if (a.display_order !== b.display_order) return a.display_order - b.display_order;
            return a.id - b.id;
        });
    }, [categories]);

    const filteredCategories = useMemo(() => {
        const needle = query.trim().toLowerCase();
        return sortedCategories.filter((cat) => {
            if (onlyWithPosts && cat.postCount === 0) return false;
            if (!needle) return true;
            return (
                cat.name.toLowerCase().includes(needle)
                || cat.slug.toLowerCase().includes(needle)
                || cat.description.toLowerCase().includes(needle)
                || (cat.examples && cat.examples.toLowerCase().includes(needle))
            );
        });
    }, [onlyWithPosts, query, sortedCategories]);

    const isFiltering = query.trim().length > 0 || onlyWithPosts;
    const canCollapse = !isFiltering && filteredCategories.length > DEFAULT_VISIBLE_TOPICS;
    const visibleCategories = canCollapse && !showAll
        ? filteredCategories.slice(0, DEFAULT_VISIBLE_TOPICS)
        : filteredCategories;

    return (
        <section className="rounded-xl border border-(--border-color) bg-foreground/[0.025] p-5 sm:p-6 space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between pb-4 border-b border-(--border-color)/70">
                <div className="min-w-0">
                    <div className="flex items-center gap-2">
                        <FolderKanban className="h-4 w-4 text-accent shrink-0" />
                        <h2 className="text-sm font-bold uppercase tracking-widest text-accent">
                            {t("topicsTitle")}
                        </h2>
                        <span className="rounded-full border border-accent/30 bg-accent/10 px-2 py-0.5 text-[11px] font-mono font-medium text-accent">
                            {categories.length}
                        </span>
                    </div>
                    <p className="mt-1.5 text-xs text-foreground/60 leading-relaxed">
                        {t("topicsDescription")}
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {populatedCount > 0 && populatedCount < categories.length && (
                        <div className="inline-flex rounded-lg border border-(--border-color) bg-background/60 p-0.5 text-xs">
                            <button
                                type="button"
                                onClick={() => setOnlyWithPosts(false)}
                                className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                                    !onlyWithPosts
                                        ? "bg-accent/15 text-accent font-semibold"
                                        : "text-foreground/60 hover:text-foreground"
                                }`}
                            >
                                {t("filterAllTopics", { count: categories.length })}
                            </button>
                            <button
                                type="button"
                                onClick={() => setOnlyWithPosts(true)}
                                className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                                    onlyWithPosts
                                        ? "bg-accent/15 text-accent font-semibold"
                                        : "text-foreground/60 hover:text-foreground"
                                }`}
                            >
                                {t("filterWithPosts", { count: populatedCount })}
                            </button>
                        </div>
                    )}

                    <div className="relative w-full sm:w-56">
                        <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-foreground/45" />
                        <input
                            type="search"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder={t("searchTopicsPlaceholder")}
                            aria-label={t("searchTopicsPlaceholder")}
                            className="h-8 w-full rounded-lg border border-(--border-color) bg-background/70 pl-8 pr-7 text-xs text-foreground placeholder:text-foreground/40 focus:outline-none focus:border-accent"
                        />
                        {query && (
                            <button
                                type="button"
                                onClick={() => setQuery("")}
                                aria-label={t("resetSearch")}
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-foreground/45 hover:text-foreground cursor-pointer"
                            >
                                <X className="h-3.5 w-3.5" />
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {visibleCategories.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
                    <p className="text-xs text-foreground/55">{t("noMatchingTopics")}</p>
                    <button
                        type="button"
                        onClick={() => {
                            setQuery("");
                            setOnlyWithPosts(false);
                        }}
                        className="rounded-md border border-(--border-color) bg-background px-3 py-1 text-xs font-medium text-foreground/75 hover:border-accent hover:text-accent transition-colors cursor-pointer"
                    >
                        {t("resetSearch")}
                    </button>
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {visibleCategories.map((category) => (
                        <Link
                            key={category.id}
                            href={`/category/${category.slug}`}
                            className="group flex flex-col justify-between rounded-xl border border-(--border-color)/80 bg-background/60 p-4 transition-all hover:border-accent/45 hover:bg-background-hover/50"
                        >
                            <div>
                                <div className="flex items-start justify-between gap-2">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                        {category.icon && (
                                            <span aria-hidden="true" className="text-base leading-none shrink-0">
                                                {category.icon}
                                            </span>
                                        )}
                                        <span className="font-semibold text-sm text-foreground group-hover:text-accent transition-colors truncate">
                                            {category.name}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                        <span
                                            className={`rounded-full border px-2 py-0.5 text-[10px] font-mono ${
                                                category.postCount > 0
                                                    ? "border-accent/30 bg-accent/10 text-accent"
                                                    : "border-(--border-color) bg-foreground/5 text-foreground/45"
                                            }`}
                                        >
                                            {t("topicPostCount", { count: category.postCount })}
                                        </span>
                                        <ArrowUpRight className="h-3.5 w-3.5 text-foreground/30 group-hover:text-accent transition-colors" />
                                    </div>
                                </div>
                                <p className="mt-2 text-xs leading-relaxed text-foreground/68 line-clamp-2">
                                    {category.description}
                                </p>
                            </div>

                            {category.examples && (
                                <p className="mt-3 pt-2.5 border-t border-(--border-color)/50 text-[11px] font-mono text-foreground/45 truncate">
                                    {category.examples}
                                </p>
                            )}
                        </Link>
                    ))}
                </div>
            )}

            {canCollapse && (
                <div className="flex justify-center pt-1">
                    <button
                        type="button"
                        onClick={() => setShowAll((prev) => !prev)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-(--border-color) bg-background/70 px-4 py-1.5 text-xs font-medium text-foreground/75 hover:border-accent/50 hover:text-accent transition-colors cursor-pointer"
                    >
                        {showAll ? (
                            <>
                                <ChevronUp className="h-3.5 w-3.5" />
                                <span>{t("showFewerTopics")}</span>
                            </>
                        ) : (
                            <>
                                <ChevronDown className="h-3.5 w-3.5" />
                                <span>{t("showAllTopics", { count: filteredCategories.length })}</span>
                            </>
                        )}
                    </button>
                </div>
            )}
        </section>
    );
}
