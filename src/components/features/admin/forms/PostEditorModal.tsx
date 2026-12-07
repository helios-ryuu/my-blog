"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Eye, FileEdit, FilePlus2, Loader2, Send, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import TagForm from "./TagForm";
import SeriesForm from "./SeriesForm";
import { PostFormBody } from "./PostFormBody";
import ConfirmPopup from "../common/ConfirmPopup";
import { FormMessage } from "../common/FormFields";
import { PostPreviewPanel } from "../common/PostPreviewPanel";
import { Button } from "@/components/ui/Button";
import { usePostForm } from "@/hooks/usePostForm";
import { useResizablePanel } from "@/hooks/useResizablePanel";

interface PostEditorModalProps {
    mode: "create" | "edit";
    postId?: number;
    onClose?: () => void;
    onSuccess?: (post: { id: number; slug: string }) => void;
    onShowToast?: (type: "success" | "error" | "info" | "warning", message: string) => void;
    existingTitles?: string[];
    existingSlugs?: string[];
}

export default function PostEditorModal({
    mode,
    postId,
    onClose,
    onSuccess,
    onShowToast,
    existingTitles = [],
    existingSlugs = [],
}: PostEditorModalProps) {
    const t = useTranslations("admin");
    const tCommon = useTranslations("common");
    const router = useRouter();
    const isEdit = mode === "edit";
    const formDomId = isEdit ? "edit-post-modal-form" : "add-post-modal-form";

    const [mobileTab, setMobileTab] = useState<"edit" | "preview">("edit");
    const [showAddTag, setShowAddTag] = useState(false);
    const [showAddSeries, setShowAddSeries] = useState(false);
    const [hasChildOverlay, setHasChildOverlay] = useState(false);
    const [confirmAction, setConfirmAction] = useState<"publish" | "unpublish" | null>(null);
    const { ratio, containerRef, handleMouseDown } = useResizablePanel(0.5, 0.25);

    const form = usePostForm({
        mode,
        postId,
        existingTitles,
        existingSlugs,
        onShowToast,
        onSuccess,
    });

    const {
        formData,
        setFormData,
        initialPublished,
        tags,
        setTags,
        categories,
        series,
        setSeries,
        selectedTagIds,
        setSelectedTagIds,
        toggleTag,
        validation,
        submitted,
        mdxSource,
        isRendering,
        isLoading,
        isFetching,
        error,
        validateBeforeSubmit,
        submit,
    } = form;

    const isEditingDraft = isEdit && !initialPublished;
    const isEditingPublished = isEdit && initialPublished;

    const handleClose = useCallback(() => {
        if (onClose) {
            onClose();
        } else {
            router.push("/admin");
        }
    }, [onClose, router]);

    useEffect(() => {
        function onKeyDown(e: KeyboardEvent) {
            if (e.key === "Escape" && !showAddTag && !showAddSeries && !hasChildOverlay && !confirmAction && !isLoading) {
                handleClose();
            }
        }
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [confirmAction, handleClose, hasChildOverlay, isLoading, showAddSeries, showAddTag]);

    const handlePrimarySubmit = useCallback(() => {
        if (!validateBeforeSubmit()) return;
        if (isEditingDraft) {
            void submit(false);
            return;
        }
        if (!isEdit && formData.published) {
            setConfirmAction("publish");
            return;
        }
        if (isEditingPublished && !formData.published) {
            setConfirmAction("unpublish");
            return;
        }
        void submit();
    }, [formData.published, isEdit, isEditingDraft, isEditingPublished, submit, validateBeforeSubmit]);

    const handleSaveAndPublishClick = useCallback(() => {
        if (!validateBeforeSubmit()) return;
        setConfirmAction("publish");
    }, [validateBeforeSubmit]);

    const dialogLabel = isEdit ? t("editPostTitle") : t("addNewPost");

    return (
        <div className="fixed inset-0 z-[105] flex items-center justify-center bg-black/75 p-2 backdrop-blur-sm sm:p-4">
            <div
                role="dialog"
                aria-modal="true"
                aria-label={dialogLabel}
                className="flex h-[calc(100dvh-16px)] sm:h-[calc(100dvh-32px)] w-full max-w-[1760px] flex-col overflow-hidden rounded-xl border border-(--border-color) bg-background shadow-2xl"
            >
                {/* Top Header Bar */}
                <div className="shrink-0 border-b border-(--border-color) bg-foreground/[0.02] px-3.5 py-2.5 sm:px-4 sm:py-3 space-y-2 lg:space-y-0">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/15 text-accent">
                                {isEdit ? <FileEdit size={17} /> : <FilePlus2 size={17} />}
                            </div>
                            <div className="min-w-0 flex flex-col sm:flex-row sm:items-center sm:gap-2.5">
                                <h2 className="text-sm sm:text-base font-semibold text-foreground truncate">
                                    {dialogLabel}
                                </h2>
                                {(formData.slug || (isEdit && postId)) && (
                                    <>
                                        <div className="hidden sm:block h-4 w-px shrink-0 bg-(--border-color)" />
                                        <span className="hidden sm:inline-flex h-7 items-center rounded-md border border-(--border-color) bg-background px-2.5 text-xs font-mono text-foreground/65 truncate max-w-[260px] xl:max-w-[360px]">
                                            {formData.slug ? `/post/${formData.slug}` : `#${postId}`}
                                        </span>
                                        <span className="sm:hidden text-[11px] font-mono text-foreground/55 truncate">
                                            {formData.slug ? `/post/${formData.slug}` : `#${postId}`}
                                        </span>
                                    </>
                                )}
                            </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                            <div className="hidden lg:flex items-center gap-2">
                                <Button type="button" variant="cancel" size="sm" onClick={handleClose}>
                                    {tCommon("cancel")}
                                </Button>
                                <Button
                                    type="submit"
                                    form={formDomId}
                                    variant={isEditingDraft ? "utility" : "primary"}
                                    size="sm"
                                    isLoading={isLoading}
                                    loadingText={isEdit ? t("savingChanges") : t("creatingPost")}
                                    disabled={isFetching || (submitted && validation.hasValidationErrors)}
                                    icon={isLoading ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                                >
                                    {isEdit ? t("saveChanges") : t("createPostBtn")}
                                </Button>
                                {isEditingDraft && (
                                    <Button
                                        type="button"
                                        variant="primary"
                                        size="sm"
                                        disabled={isFetching || isLoading || (submitted && validation.hasValidationErrors)}
                                        onClick={handleSaveAndPublishClick}
                                        icon={<Send size={13} />}
                                    >
                                        {t("saveAndPublishBtn")}
                                    </Button>
                                )}
                            </div>
                            <button
                                type="button"
                                onClick={handleClose}
                                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-foreground/60 hover:bg-foreground/10 hover:text-foreground cursor-pointer"
                                aria-label={tCommon("close")}
                            >
                                <X size={16} />
                            </button>
                        </div>
                    </div>

                    {/* Mobile / Tablet Secondary Toolbar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-(--border-color)/60 lg:hidden">
                        <div className="flex items-center rounded-lg border border-(--border-color) bg-foreground/5 p-0.5 shrink-0">
                            <button
                                type="button"
                                onClick={() => setMobileTab("edit")}
                                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                                    mobileTab === "edit"
                                        ? "bg-accent text-white"
                                        : "text-foreground/60 hover:text-foreground"
                                }`}
                            >
                                <FileEdit size={12} />
                                <span>{t("editorTab")}</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setMobileTab("preview")}
                                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                                    mobileTab === "preview"
                                        ? "bg-accent text-white"
                                        : "text-foreground/60 hover:text-foreground"
                                }`}
                            >
                                <Eye size={12} />
                                <span>{t("previewTitle")}</span>
                            </button>
                        </div>

                        <div className="flex flex-wrap items-center justify-end gap-1.5 ml-auto">
                            <Button
                                type="submit"
                                form={formDomId}
                                variant={isEditingDraft ? "utility" : "primary"}
                                size="xs"
                                isLoading={isLoading}
                                loadingText={isEdit ? t("savingChanges") : t("creatingPost")}
                                disabled={isFetching || (submitted && validation.hasValidationErrors)}
                                icon={isLoading ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                            >
                                {isEdit ? t("saveChanges") : t("createPostBtn")}
                            </Button>
                            {isEditingDraft && (
                                <Button
                                    type="button"
                                    variant="primary"
                                    size="xs"
                                    disabled={isFetching || isLoading || (submitted && validation.hasValidationErrors)}
                                    onClick={handleSaveAndPublishClick}
                                    icon={<Send size={12} />}
                                >
                                    {t("saveAndPublishBtn")}
                                </Button>
                            )}
                        </div>
                    </div>
                </div>

                {/* Main Split-View Body */}
                {isFetching ? (
                    <div className="flex flex-1 flex-col items-center justify-center gap-3 bg-background">
                        <Loader2 className="w-8 h-8 animate-spin text-accent" />
                        <p className="text-sm text-foreground/60">{t("loadingPost")}</p>
                    </div>
                ) : (
                    <div ref={containerRef} className="flex min-h-0 flex-1 overflow-hidden">
                        <form
                            id={formDomId}
                            onSubmit={(e) => {
                                e.preventDefault();
                                handlePrimarySubmit();
                            }}
                            style={{ "--pane-width": `${ratio * 100}%` } as React.CSSProperties}
                            className={`relative h-full flex-col lg:border-r border-(--border-color) ${
                                mobileTab === "edit" ? "flex w-full" : "hidden"
                            } lg:flex lg:w-[var(--pane-width)]`}
                        >
                            <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3 @container">
                                <PostFormBody
                                    formData={formData}
                                    setFormData={setFormData}
                                    tags={tags}
                                    categories={categories}
                                    series={series}
                                    postId={postId}
                                    selectedTagIds={selectedTagIds}
                                    onToggleTag={toggleTag}
                                    onAddNewTag={() => setShowAddTag(true)}
                                    onAddNewSeries={() => setShowAddSeries(true)}
                                    onOverlayChange={setHasChildOverlay}
                                    validationErrors={validation.validationErrors}
                                    validationWarnings={validation.validationWarnings}
                                    submitted={submitted}
                                    autoSlug={!isEdit}
                                    mode={mode}
                                    initialPublished={initialPublished}
                                />
                                {error && <FormMessage type="error" message={error} />}
                            </div>
                        </form>

                        {/* Resizable Divider */}
                        <div
                            role="separator"
                            aria-orientation="vertical"
                            onMouseDown={handleMouseDown}
                            className="hidden lg:block w-1.5 cursor-col-resize bg-(--border-color)/50 hover:bg-accent/50 active:bg-accent transition-colors shrink-0"
                        />

                        <PostPreviewPanel
                            className={`${mobileTab === "preview" ? "flex w-full" : "hidden"} lg:flex lg:flex-1`}
                            onBackToEdit={() => setMobileTab("edit")}
                            title={formData.title}
                            description={formData.description}
                            imageUrl={formData.image_url}
                            category={formData.category}
                            categoryInfo={categories.find((category) => category.slug === formData.category)}
                            level={formData.level}
                            readingTime={formData.reading_time}
                            type={formData.post_type}
                            series={series.find((item) => item.id === formData.series_id)}
                            seriesOrder={formData.series_order}
                            selectedTags={selectedTagIds}
                            tags={tags}
                            mdxSource={mdxSource}
                            isRendering={isRendering}
                        />
                    </div>
                )}
            </div>

            {showAddTag && (
                <TagForm
                    mode="create"
                    onSuccess={(tag) => {
                        setTags((prev) => [...prev, tag]);
                        setSelectedTagIds((prev) => [...prev, tag.id]);
                    }}
                    onClose={() => setShowAddTag(false)}
                />
            )}

            {showAddSeries && (
                <SeriesForm
                    onSuccess={(created) => {
                        setSeries((previous) => [...previous, { ...created, post_count: 0 }]);
                        setFormData((previous) => ({ ...previous, post_type: "series", series_id: created.id, series_order: 1 }));
                    }}
                    onClose={() => setShowAddSeries(false)}
                />
            )}

            {confirmAction && (
                <ConfirmPopup
                    variant={confirmAction === "publish" ? "publish" : "warning"}
                    title={confirmAction === "publish" ? t("confirmPublishTitle") : t("confirmUnpublishTitle")}
                    message={
                        confirmAction === "publish"
                            ? t("confirmPublishMessage", { title: formData.title.trim() || t("previewUntitled") })
                            : t("confirmUnpublishMessage", { title: formData.title.trim() || t("previewUntitled") })
                    }
                    confirmText={confirmAction === "publish" ? t("confirmPublishBtn") : t("confirmUnpublishBtn")}
                    onConfirm={async () => {
                        const target = confirmAction === "publish";
                        const ok = await submit(target);
                        if (ok) {
                            setConfirmAction(null);
                        }
                    }}
                    onCancel={() => setConfirmAction(null)}
                >
                    {formData.slug && (
                        <div className="rounded-md border border-(--border-color) bg-foreground/[0.03] px-3 py-2 text-xs font-mono text-foreground/65 truncate">
                            /post/{formData.slug}
                        </div>
                    )}
                </ConfirmPopup>
            )}
        </div>
    );
}
