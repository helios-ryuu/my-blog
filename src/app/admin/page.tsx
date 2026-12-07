"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useToast } from "@/components/ui/Toast";
import { useAdminCache, formatLoadedTime } from "@/contexts/AdminCacheContext";
import ManagementTab from "@/components/features/admin/tabs/ManagementTab";
import DeletePreviewPopup from "@/components/features/admin/common/DeletePreviewPopup";
import OverlayEffectsSection from "@/components/features/admin/sections/OverlayEffectsSection";
import ConfigurationPresetsSection from "@/components/features/admin/sections/ConfigurationPresetsSection";
import SiteSettingsSection from "@/components/features/admin/sections/SiteSettingsSection";
import SeriesForm from "@/components/features/admin/forms/SeriesForm";
import TagForm from "@/components/features/admin/forms/TagForm";
import type { AdminSeries, AdminTag, DeleteConfirmData } from "@/types/admin";

const PostEditorModal = dynamic(() => import("@/components/features/admin/forms/PostEditorModal"), { ssr: false });
const UploadPostModal = dynamic(() => import("@/components/features/admin/modals/UploadPostModal"), { ssr: false });
const DocsEditorModal = dynamic(() => import("@/components/features/admin/modals/DocsEditorModal"), { ssr: false });

export default function AdminPage() {
    const router = useRouter();
    const { showToast } = useToast();
    const t = useTranslations("admin");
    const tDelete = useTranslations("deletePopup");

    const {
        posts,
        tags,
        categories,
        docsConfig,
        setDocsConfig,
        hasLoadedAdmin,
        isAdminLoading,
        adminLoadedAt,
        ensureAdminLoaded,
        refreshAdminData,
    } = useAdminCache();

    const [showAddPost, setShowAddPost] = useState(false);
    const [showAddTag, setShowAddTag] = useState(false);
    const [editTag, setEditTag] = useState<AdminTag | null>(null);
    const [showAddSeries, setShowAddSeries] = useState(false);
    const [editSeries, setEditSeries] = useState<AdminSeries | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<DeleteConfirmData | null>(null);
    const [showUploadPost, setShowUploadPost] = useState(false);
    const [docsEditorTargetSlug, setDocsEditorTargetSlug] = useState<string | null>(null);
    const [editPostId, setEditPostId] = useState<number | null>(null);

    const handleRefresh = useCallback(() => {
        router.refresh();
        void refreshAdminData((msg) => showToast("error", msg || t("loadError")));
    }, [refreshAdminData, router, showToast, t]);

    useEffect(() => {
        void ensureAdminLoaded((msg) => showToast("error", msg || t("loadError")));
    }, [ensureAdminLoaded, showToast, t]);

    useEffect(() => {
        if (typeof window !== "undefined") {
            const params = new URLSearchParams(window.location.search);
            const editDocsSlug = params.get("editDocs");
            if (editDocsSlug !== null) {
                setDocsEditorTargetSlug(editDocsSlug);
                window.history.replaceState(null, "", "/admin");
            }
            const editPostParam = params.get("editPost");
            if (editPostParam !== null) {
                const parsedId = Number(editPostParam);
                if (!Number.isNaN(parsedId) && parsedId > 0) {
                    setEditPostId(parsedId);
                }
                window.history.replaceState(null, "", "/admin");
            }
        }
    }, []);

    async function confirmDelete() {
        if (!deleteTarget) return;
        const url = deleteTarget.type === "post"
            ? `/api/admin/posts/${deleteTarget.id}`
            : deleteTarget.type === "tag"
                ? `/api/admin/tags/${deleteTarget.id}`
                : `/api/admin/series/${deleteTarget.id}`;
        try {
            const res = await fetch(url, { method: "DELETE" });
            const json = await res.json();
            if (!json.success) throw new Error(json.message || t("deleteError"));
            const typeLabel = deleteTarget.type === "post"
                ? tDelete("typePost")
                : deleteTarget.type === "tag"
                    ? tDelete("typeTag")
                    : tDelete("typeSeries");
            showToast("success", t("deleteSuccess", { type: typeLabel }));
            setDeleteTarget(null);
            handleRefresh();
        } catch (err) {
            showToast("error", err instanceof Error ? err.message : t("deleteError"));
        }
    }

    return (
        <div className="max-w-[1880px] w-full mx-auto px-4 md:px-6 xl:px-6 py-6 md:py-8 space-y-6">
            <div>
                <h1 className="text-xl font-bold uppercase tracking-wider text-foreground">{t("title")}</h1>
                <p className="text-xs text-foreground/60 mt-1">{t("subtitle")}</p>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 xl:gap-6 items-stretch">
                <div className="xl:col-span-8 flex flex-col gap-6 min-w-0">
                    <ManagementTab
                        posts={posts}
                        tags={tags}
                        categories={categories}
                        docsConfig={docsConfig}
                        isLoading={isAdminLoading}
                        loadedTime={formatLoadedTime(adminLoadedAt)}
                        onRefresh={handleRefresh}
                        onAddPost={() => setShowAddPost(true)}
                        onOpenUploadPost={() => setShowUploadPost(true)}
                        onOpenDocsEditor={(slug) => setDocsEditorTargetSlug(slug ?? "")}
                        onAddTag={() => setShowAddTag(true)}
                        onAddSeries={() => setShowAddSeries(true)}
                        onEditPost={(id) => setEditPostId(id)}
                        onEditTag={(tag) => setEditTag(tag)}
                        onEditSeries={(series) => setEditSeries(series)}
                        onDeleteConfirm={(data) => setDeleteTarget(data)}
                        onShowToast={showToast}
                    />
                    <OverlayEffectsSection />
                </div>

                <div className="xl:col-span-4 flex flex-col gap-6 min-w-0">
                    <SiteSettingsSection />
                    <ConfigurationPresetsSection />
                </div>
            </div>

            {showUploadPost && (
                <UploadPostModal
                    posts={posts}
                    categories={categories}
                    tags={tags}
                    onClose={() => setShowUploadPost(false)}
                    onSuccess={() => handleRefresh()}
                    onEditPost={(id) => setEditPostId(id)}
                    onShowToast={showToast}
                />
            )}

            {showAddPost && (
                <PostEditorModal
                    mode="create"
                    onClose={() => setShowAddPost(false)}
                    onSuccess={() => {
                        setShowAddPost(false);
                        handleRefresh();
                    }}
                    onShowToast={showToast}
                    existingTitles={posts.map((p) => p.title)}
                    existingSlugs={posts.map((p) => p.slug)}
                />
            )}

            {editPostId !== null && (
                <PostEditorModal
                    mode="edit"
                    postId={editPostId}
                    onClose={() => setEditPostId(null)}
                    onSuccess={() => {
                        setEditPostId(null);
                        handleRefresh();
                    }}
                    onShowToast={showToast}
                    existingTitles={posts.filter((p) => p.id !== editPostId).map((p) => p.title)}
                    existingSlugs={posts.filter((p) => p.id !== editPostId).map((p) => p.slug)}
                />
            )}

            {docsEditorTargetSlug !== null && hasLoadedAdmin && (
                <DocsEditorModal
                    initialConfig={docsConfig}
                    initialActiveSlug={docsEditorTargetSlug || undefined}
                    onClose={() => setDocsEditorTargetSlug(null)}
                    onSaved={(updated) => setDocsConfig(updated)}
                    onShowToast={showToast}
                />
            )}

            {showAddTag && (
                <TagForm
                    mode="create"
                    onSuccess={() => handleRefresh()}
                    onClose={() => setShowAddTag(false)}
                />
            )}

            {editTag && (
                <TagForm
                    mode="edit"
                    tag={editTag}
                    onSuccess={() => handleRefresh()}
                    onClose={() => setEditTag(null)}
                />
            )}

            {showAddSeries && (
                <SeriesForm onSuccess={() => handleRefresh()} onClose={() => setShowAddSeries(false)} />
            )}

            {editSeries && (
                <SeriesForm series={editSeries} onSuccess={() => handleRefresh()} onClose={() => setEditSeries(null)} />
            )}

            {deleteTarget && (
                <DeletePreviewPopup
                    data={deleteTarget}
                    onCancel={() => setDeleteTarget(null)}
                    onConfirmDelete={confirmDelete}
                />
            )}
        </div>
    );
}
