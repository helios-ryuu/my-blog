"use client";

import { useState } from "react";
import { Check, Plus, Search } from "lucide-react";
import { useTranslations } from "next-intl";

interface Tag {
    id: number;
    name: string;
    slug?: string;
}

interface TagSelectorProps {
    tags: Tag[];
    selectedTags: number[];
    maxTags?: number;
    onToggle: (tagId: number) => void;
    onAddNew?: () => void;
}

export function TagSelector({
    tags,
    selectedTags,
    maxTags = 3,
    onToggle,
    onAddNew,
}: TagSelectorProps) {
    const t = useTranslations("admin");
    const [query, setQuery] = useState("");
    const filtered = tags.filter((t) => t.name.toLowerCase().includes(query.toLowerCase()));

    return (
        <div>
            <div className="flex items-center justify-between gap-2 mb-1 min-h-[1.125rem]">
                <span className="block text-xs font-medium text-foreground/75">
                    {t("fieldTags")}{" "}
                    <span className="font-normal text-foreground/45 text-[11px] tabular-nums">
                        ({selectedTags.length}/{maxTags})
                    </span>
                </span>
                {onAddNew && (
                    <button
                        type="button"
                        onClick={onAddNew}
                        className="flex items-center gap-1 text-xs font-medium text-accent hover:text-accent/80 transition-colors cursor-pointer"
                    >
                        <Plus size={13} />
                        {t("addNewTag")}
                    </button>
                )}
            </div>

            {tags.length > 6 && (
                <div className="relative mb-1.5">
                    <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-foreground/40" />
                    <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder={t("searchTags")}
                        className="h-8 w-full pl-7 pr-2.5 text-xs rounded-lg border border-(--border-color) bg-background focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent/40"
                    />
                </div>
            )}

            <div className="flex flex-wrap items-center gap-1.5 p-2 rounded-lg border border-(--border-color) bg-foreground/[0.025] min-h-[38px]">
                {filtered.map((tag) => {
                    const isSelected = selectedTags.includes(tag.id);
                    const isDisabled = !isSelected && selectedTags.length >= maxTags;
                    return (
                        <button
                            key={tag.id}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => onToggle(tag.id)}
                            disabled={isDisabled}
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium transition-colors ${isSelected
                                ? "bg-accent text-white cursor-pointer"
                                : isDisabled
                                    ? "bg-foreground/10 text-foreground/30 cursor-not-allowed"
                                    : "bg-foreground/10 text-foreground/75 hover:bg-foreground/20 cursor-pointer"
                                }`}
                        >
                            {isSelected && <Check size={12} />}
                            {tag.name}
                        </button>
                    );
                })}
                {filtered.length === 0 && (
                    <span className="text-foreground/40 text-xs">
                        {tags.length === 0 ? t("noTagsAvailable") : t("noTagsMatch")}
                    </span>
                )}
            </div>
        </div>
    );
}
