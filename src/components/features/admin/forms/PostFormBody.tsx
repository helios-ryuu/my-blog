"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, FolderOpen, Loader2, Maximize2, Minimize2, SlidersHorizontal, Upload, X } from "lucide-react";
import { FormField, FormInput, FormTextarea, FormSelectDropdown } from "../common/FormFields";
import { TagSelector } from "../common/TagSelector";
import MediaPickerModal from "../modals/MediaPickerModal";
import type { AdminCategory, AdminSeries, AdminTag } from "@/types/admin";
import { CHAR_LIMITS, LEVELS } from "@/types/admin";
import type { PostFormData } from "@/hooks/usePostFormValidation";
import { handlePostFormChange, slugify } from "@/hooks/usePostFormValidation";
import {
    POST_LEVEL_LABEL_KEYS,
    type PostCategory,
    type PostLevel,
} from "@/types/database";
import { useTranslations } from "next-intl";
import SeriesSelector from "../common/SeriesSelector";

interface PostFormBodyProps {
    formData: PostFormData;
    setFormData: React.Dispatch<React.SetStateAction<PostFormData>>;
    tags: AdminTag[];
    categories: AdminCategory[];
    series: AdminSeries[];
    postId?: number;
    selectedTagIds: number[];
    onToggleTag: (tagId: number) => void;
    onAddNewTag?: () => void;
    onAddNewSeries?: () => void;
    onOverlayChange?: (open: boolean) => void;
    validationErrors: Record<string, string>;
    validationWarnings: Record<string, string>;
    autoSlug?: boolean;
    submitted?: boolean;
    mode?: "create" | "edit";
    initialPublished?: boolean;
}

export function PostFormBody({
    formData,
    setFormData,
    tags,
    categories,
    series,
    postId,
    selectedTagIds,
    onToggleTag,
    onAddNewTag,
    onAddNewSeries,
    onOverlayChange,
    validationErrors,
    validationWarnings,
    autoSlug = false,
    submitted = false,
    mode = "create",
    initialPublished = false,
}: PostFormBodyProps) {
    const t = useTranslations("admin");
    const tPost = useTranslations("post");
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isPickerOpen, setIsPickerOpen] = useState(false);
    const [isContentExpanded, setIsContentExpanded] = useState(false);
    const [isSettingsOpen, setIsSettingsOpen] = useState(true);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadError, setUploadError] = useState<string | null>(null);
    const [touched, setTouched] = useState<Set<string>>(new Set());
    const [usedSeriesOrders, setUsedSeriesOrders] = useState<number[]>([]);
    const [isLoadingSeriesOrders, setIsLoadingSeriesOrders] = useState(false);

    useEffect(() => {
        onOverlayChange?.(isPickerOpen || isContentExpanded);
    }, [isContentExpanded, isPickerOpen, onOverlayChange]);

    useEffect(() => {
        if (!isContentExpanded) return;
        const handleEscape = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                event.stopPropagation();
                setIsContentExpanded(false);
            }
        };
        window.addEventListener("keydown", handleEscape, true);
        return () => window.removeEventListener("keydown", handleEscape, true);
    }, [isContentExpanded]);

    const loadSeriesOrders = useCallback(async (seriesId: number, fillNext = false) => {
        setIsLoadingSeriesOrders(true);
        try {
            const params = new URLSearchParams();
            if (postId) params.set("excludePostId", String(postId));
            const response = await fetch(`/api/admin/series/${seriesId}/posts?${params}`);
            const result = await response.json();
            if (!response.ok || !result.success) return;
            setUsedSeriesOrders(result.data.existingOrders ?? []);
            if (fillNext) {
                setFormData((previous) => ({ ...previous, series_order: result.data.nextOrder ?? 1 }));
            }
        } finally {
            setIsLoadingSeriesOrders(false);
        }
    }, [postId, setFormData]);

    useEffect(() => {
        if (formData.post_type === "series" && formData.series_id) {
            loadSeriesOrders(formData.series_id);
        } else {
            setUsedSeriesOrders([]);
        }
    }, [formData.post_type, formData.series_id, loadSeriesOrders]);

    const handleBlur = useCallback((field: string) => {
        setTouched((prev) => {
            if (prev.has(field)) return prev;
            const next = new Set(prev);
            next.add(field);
            return next;
        });
    }, []);

    const showError = (field: string) =>
        (submitted || touched.has(field)) ? validationErrors[field] : undefined;

    const showHasError = (field: string) =>
        !!(submitted || touched.has(field)) && !!validationErrors[field];

    const setImageUrl = (url: string) =>
        setFormData((prev) => ({ ...prev, image_url: url }));

    const handleFileChosen = async (file: File) => {
        setUploadError(null);
        setIsUploading(true);
        try {
            const fd = new FormData();
            fd.append("file", file);
            const res = await fetch("/api/admin/bucket", {
                method: "POST",
                body: fd,
            });
            const json = await res.json();
            if (!json.success) throw new Error(json.message || t("uploadError"));
            setImageUrl(json.data.publicUrl);
        } catch (e) {
            setUploadError(e instanceof Error ? e.message : t("uploadError"));
        } finally {
            setIsUploading(false);
            if (fileInputRef.current) fileInputRef.current.value = "";
        }
    };

    const hasMetadataError = Boolean(
        submitted
        && (
            validationErrors.category
            || validationErrors.level
            || validationErrors.reading_time
            || validationErrors.series_id
            || validationErrors.series_order
        ),
    );
    const settingsExpanded = isSettingsOpen || hasMetadataError;
    const selectedCategoryName = categories.find((c) => c.slug === formData.category)?.name || formData.category;
    const selectedSeriesName = series.find((s) => s.id === formData.series_id)?.name;

    return (
        <div className="space-y-3">
            {/* Block 1: Title, Slug & Description */}
            <div className="grid gap-2.5 grid-cols-1 @[520px]:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] items-start">
                <FormField
                    label={t("fieldTitle")}
                    required
                    error={showError("title")}
                    charCount={{ current: formData.title.length, max: CHAR_LIMITS.title }}
                >
                    <FormInput
                        name="title"
                        value={formData.title}
                        hasError={showHasError("title")}
                        onBlur={() => handleBlur("title")}
                        onChange={(e) => {
                            handlePostFormChange(e, setFormData);
                            if (autoSlug) {
                                setFormData((prev) => ({ ...prev, slug: slugify(e.target.value) }));
                            }
                        }}
                    />
                </FormField>

                <FormField label={t("fieldSlug")} required error={showError("slug")}>
                    <FormInput
                        name="slug"
                        value={formData.slug}
                        placeholder={t("slugFieldHint")}
                        className="font-mono text-xs"
                        hasError={showHasError("slug")}
                        onBlur={() => handleBlur("slug")}
                        onChange={(e) => handlePostFormChange(e, setFormData)}
                    />
                </FormField>
            </div>

            <FormField
                label={t("fieldDescription")}
                required
                error={showError("description")}
                charCount={{ current: formData.description.length, max: CHAR_LIMITS.description }}
            >
                <FormTextarea
                    name="description"
                    value={formData.description}
                    rows={2}
                    hasError={showHasError("description")}
                    onBlur={() => handleBlur("description")}
                    onChange={(e) => handlePostFormChange(e, setFormData)}
                />
            </FormField>

            {/* Block 2: Collapsible Post Settings Panel */}
            <div className="rounded-xl border border-(--border-color)/80 bg-foreground/[0.02] overflow-hidden">
                <button
                    type="button"
                    onClick={() => setIsSettingsOpen((prev) => !prev)}
                    aria-expanded={settingsExpanded}
                    aria-label={settingsExpanded ? t("collapseSettings") : t("expandSettings")}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left bg-foreground/[0.015] hover:bg-foreground/[0.03] transition-colors cursor-pointer"
                >
                    <div className="flex items-center gap-2 shrink-0">
                        <SlidersHorizontal size={13} className="text-accent shrink-0" />
                        <span className="text-xs font-semibold text-foreground/80">
                            {t("postSettingsSection")}
                        </span>
                    </div>
                    {!settingsExpanded && (
                        <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden text-[11px] text-foreground/55">
                            <span className="truncate">{selectedCategoryName}</span>
                            <span aria-hidden="true">·</span>
                            <span className="shrink-0">{tPost(POST_LEVEL_LABEL_KEYS[formData.level])}</span>
                            <span aria-hidden="true">·</span>
                            <span className="shrink-0 tabular-nums">{formData.reading_time} {t("readingTimeShortUnit")}</span>
                            {formData.post_type === "series" && selectedSeriesName && (
                                <>
                                    <span aria-hidden="true">·</span>
                                    <span className="truncate">
                                        {selectedSeriesName}{formData.series_order ? ` #${formData.series_order}` : ""}
                                    </span>
                                </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span className="shrink-0 tabular-nums">
                                {selectedTagIds.length} {t("fieldTags").toLowerCase()}
                            </span>
                        </div>
                    )}
                    {settingsExpanded ? (
                        <ChevronUp size={14} className="shrink-0 text-foreground/55" />
                    ) : (
                        <ChevronDown size={14} className="shrink-0 text-foreground/55" />
                    )}
                </button>

                {settingsExpanded && (
                    <div className="border-t border-(--border-color)/60 p-3 space-y-3">
                        {/* Row A: Category, Level & Reading Time */}
                        <div className="grid gap-2.5 grid-cols-1 @[460px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_7.5rem] items-start">
                            <FormField label={t("fieldCategory")} required>
                                <FormSelectDropdown
                                    name="category"
                                    value={formData.category}
                                    options={categories.map((category) => ({
                                        value: category.slug,
                                        label: category.icon ? `${category.icon} ${category.name}` : category.name,
                                    }))}
                                    onChange={(value) => setFormData((prev) => ({ ...prev, category: value as PostCategory }))}
                                />
                            </FormField>

                            <FormField label={t("fieldLevel")} required>
                                <FormSelectDropdown
                                    name="level"
                                    value={formData.level}
                                    options={LEVELS.map((level) => ({
                                        value: level,
                                        label: tPost(POST_LEVEL_LABEL_KEYS[level]),
                                    }))}
                                    onChange={(value) => setFormData((prev) => ({ ...prev, level: value as PostLevel }))}
                                />
                            </FormField>

                            <FormField label={t("fieldReadingTime")} required error={showError("reading_time")}>
                                <div className="relative">
                                    <FormInput
                                        name="reading_time"
                                        type="number"
                                        min={1}
                                        max={120}
                                        step={1}
                                        value={formData.reading_time}
                                        restrictToPositiveInteger
                                        title={t("readingTimeUnit")}
                                        className="pr-12 tabular-nums"
                                        hasError={showHasError("reading_time")}
                                        onBlur={() => handleBlur("reading_time")}
                                        onChange={(event) => setFormData((prev) => ({ ...prev, reading_time: Number(event.target.value) }))}
                                    />
                                    <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-foreground/45">
                                        {t("readingTimeShortUnit")}
                                    </span>
                                </div>
                            </FormField>
                        </div>

                        {/* Row B: Post Type + Series + Order */}
                        <div className={`grid gap-2.5 grid-cols-1 items-start ${formData.post_type === "series" ? "@[520px]:grid-cols-[auto_minmax(0,1fr)_6.25rem]" : ""}`}>
                            <FormField label={t("fieldPostType")} required>
                                <div className="inline-flex h-9 w-full @[520px]:w-auto items-center rounded-lg border border-(--border-color) bg-foreground/[0.04] p-0.5">
                                    {(["standalone", "series"] as const).map((type) => (
                                        <button
                                            type="button"
                                            key={type}
                                            onClick={() => setFormData((previous) => ({
                                                ...previous,
                                                post_type: type,
                                                series_id: type === "standalone" ? null : previous.series_id,
                                                series_order: type === "standalone" ? null : previous.series_order,
                                            }))}
                                            className={`h-full flex-1 @[520px]:flex-none @[520px]:min-w-[5.25rem] rounded-md px-2.5 text-xs font-medium transition-colors cursor-pointer ${formData.post_type === type ? "bg-accent text-white shadow-xs" : "text-foreground/65 hover:text-foreground"}`}
                                        >
                                            {type === "standalone" ? t("typeStandalone") : t("typeSeries")}
                                        </button>
                                    ))}
                                </div>
                            </FormField>

                            {formData.post_type === "series" && (
                                <>
                                    <FormField label={t("fieldSeries")} required error={showError("series_id")}>
                                        <SeriesSelector
                                            series={series}
                                            value={formData.series_id}
                                            onCreate={() => onAddNewSeries?.()}
                                            onChange={(selected) => {
                                                setFormData((previous) => ({ ...previous, series_id: selected?.id ?? null, series_order: null }));
                                                if (selected) loadSeriesOrders(selected.id, true);
                                            }}
                                        />
                                    </FormField>
                                    <FormField
                                        label={t("fieldSeriesOrder")}
                                        required
                                        error={showError("series_order") || (formData.series_order && usedSeriesOrders.includes(formData.series_order) ? t("seriesOrderInUse") : undefined)}
                                        helperText={isLoadingSeriesOrders
                                            ? t("loadingSeriesOrders")
                                            : usedSeriesOrders.length > 0
                                                ? t("usedSeriesOrders", { orders: usedSeriesOrders.join(", ") })
                                                : t("noUsedSeriesOrders")}
                                    >
                                        <FormInput
                                            name="series_order"
                                            type="number"
                                            min={1}
                                            step={1}
                                            value={formData.series_order ?? ""}
                                            restrictToPositiveInteger
                                            className="tabular-nums"
                                            hasError={showHasError("series_order") || Boolean(formData.series_order && usedSeriesOrders.includes(formData.series_order))}
                                            onBlur={() => handleBlur("series_order")}
                                            onChange={(event) => setFormData((previous) => ({ ...previous, series_order: event.target.value ? Number(event.target.value) : null }))}
                                        />
                                    </FormField>
                                </>
                            )}
                        </div>

                        {/* Row C: Cover Image */}
                        <FormField label={t("fieldImage")} warning={validationWarnings.image_url}>
                            <div className="flex flex-col @[460px]:flex-row items-stretch @[460px]:items-center gap-2">
                                <div className="relative flex-1 min-w-0">
                                    <FormInput
                                        name="image_url"
                                        value={formData.image_url}
                                        hasWarning={!!validationWarnings.image_url}
                                        placeholder={t("imagePlaceholder")}
                                        className={formData.image_url ? "pr-8" : ""}
                                        onChange={(e) => handlePostFormChange(e, setFormData)}
                                    />
                                    {formData.image_url && (
                                        <button
                                            type="button"
                                            onClick={() => setImageUrl("")}
                                            aria-label={t("clearImage")}
                                            className="absolute right-2 top-1/2 -translate-y-1/2 text-foreground/45 hover:text-foreground cursor-pointer"
                                        >
                                            <X size={14} />
                                        </button>
                                    )}
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => setIsPickerOpen(true)}
                                        className="flex h-9 flex-1 @[460px]:flex-none items-center justify-center gap-1.5 px-2.5 text-xs font-medium rounded-lg border border-(--border-color) bg-background hover:bg-foreground/5 transition-colors cursor-pointer whitespace-nowrap"
                                    >
                                        <FolderOpen size={13} />
                                        {t("pickFromBucket")}
                                    </button>
                                    <button
                                        type="button"
                                        disabled={isUploading}
                                        onClick={() => fileInputRef.current?.click()}
                                        className="flex h-9 flex-1 @[460px]:flex-none items-center justify-center gap-1.5 px-2.5 text-xs font-medium rounded-lg border border-(--border-color) bg-background hover:bg-foreground/5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        {isUploading ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
                                        {isUploading ? t("uploading") : t("upload")}
                                    </button>
                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        accept="image/*"
                                        className="hidden"
                                        onChange={(e) => {
                                            const f = e.target.files?.[0];
                                            if (f) handleFileChosen(f);
                                        }}
                                    />
                                </div>
                            </div>
                            {uploadError && (
                                <p className="mt-1 text-xs text-red-500">{uploadError}</p>
                            )}
                        </FormField>

                        {/* Row D: Tags */}
                        <TagSelector
                            tags={tags}
                            selectedTags={selectedTagIds}
                            maxTags={5}
                            onToggle={onToggleTag}
                            onAddNew={onAddNewTag}
                        />
                    </div>
                )}
            </div>

            {isPickerOpen && (
                <MediaPickerModal
                    onClose={() => setIsPickerOpen(false)}
                    onPick={(file) => setImageUrl(file.publicUrl)}
                />
            )}

            {/* Block 3: MDX Content & Publish Status */}
            <div className={isContentExpanded ? "absolute inset-0 z-20 flex flex-col bg-background p-4" : ""}>
                <FormField
                    label={t("fieldContent")}
                    required
                    error={showError("content")}
                    warning={validationWarnings.content}
                    charCount={{ current: formData.content.length, max: CHAR_LIMITS.content }}
                    className={isContentExpanded ? "flex flex-1 flex-col min-h-0" : ""}
                    labelRight={
                        <button
                            type="button"
                            onClick={() => setIsContentExpanded((prev) => !prev)}
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium transition-colors cursor-pointer ${
                                isContentExpanded
                                    ? "border-accent/50 bg-accent/15 text-accent hover:bg-accent/25"
                                    : "border-(--border-color) bg-foreground/5 text-foreground/75 hover:border-accent hover:text-accent"
                            }`}
                        >
                            {isContentExpanded ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
                            <span>{isContentExpanded ? t("collapseContent") : t("expandContent")}</span>
                        </button>
                    }
                >
                    <FormTextarea
                        name="content"
                        value={formData.content}
                        rows={isContentExpanded ? undefined : 18}
                        hasError={showHasError("content")}
                        hasWarning={!!validationWarnings.content}
                        className={`font-mono text-xs sm:text-sm leading-relaxed ${
                            isContentExpanded ? "flex-1 min-h-0 resize-none" : "min-h-[380px] resize-y"
                        }`}
                        onBlur={() => handleBlur("content")}
                        onChange={(e) => handlePostFormChange(e, setFormData)}
                    />
                </FormField>
            </div>

            {mode === "create" ? (
                <label className="flex items-start gap-2.5 rounded-xl border border-(--border-color)/70 bg-foreground/[0.02] px-3 py-2.5 text-sm text-foreground/80 cursor-pointer">
                    <input
                        type="checkbox"
                        name="published"
                        checked={formData.published}
                        onChange={(e) => handlePostFormChange(e, setFormData)}
                        className="accent-accent mt-0.5 shrink-0"
                    />
                    <div className="min-w-0">
                        <span className="font-medium">{t("publishImmediately")}</span>
                        <p className="text-xs text-foreground/55 mt-0.5 leading-relaxed">{t("publishImmediatelyHint")}</p>
                    </div>
                </label>
            ) : !initialPublished ? (
                <div className="flex items-start gap-2.5 rounded-xl border border-yellow-500/30 bg-yellow-500/8 px-3 py-2.5 text-xs text-foreground/80">
                    <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-yellow-500" aria-hidden="true" />
                    <div className="min-w-0">
                        <p className="font-semibold text-yellow-600 dark:text-yellow-400">
                            {t("editingDraftStatusTitle")}
                        </p>
                        <p className="mt-0.5 text-foreground/60 leading-relaxed">
                            {t("editingDraftStatusHint")}
                        </p>
                    </div>
                </div>
            ) : (
                <label className="flex items-start gap-2.5 rounded-xl border border-(--border-color)/70 bg-foreground/[0.02] px-3 py-2.5 text-sm text-foreground/80 cursor-pointer">
                    <input
                        type="checkbox"
                        name="published"
                        checked={formData.published}
                        onChange={(e) => handlePostFormChange(e, setFormData)}
                        className="accent-accent mt-0.5 shrink-0"
                    />
                    <div className="min-w-0">
                        <span className="font-medium">{t("keepPostPublished")}</span>
                        <p className="text-xs text-foreground/55 mt-0.5 leading-relaxed">{t("keepPostPublishedHint")}</p>
                    </div>
                </label>
            )}
        </div>
    );
}
