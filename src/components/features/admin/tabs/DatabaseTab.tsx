"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { RefreshCw, Table, Network } from "lucide-react";
import { useTranslations } from "next-intl";
import DataTable from "../common/DataTable";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { useAdminCache, formatLoadedTime } from "@/contexts/AdminCacheContext";

const DatabaseErDiagram = dynamic(() => import("../database/DatabaseErDiagram"), { ssr: false });

export default function DatabaseTab() {
    const { showToast } = useToast();
    const t = useTranslations("admin");
    const tCommon = useTranslations("common");
    const {
        databaseData: data,
        isDatabaseLoading,
        hasLoadedDatabase,
        databaseLoadedAt,
        ensureDatabaseLoaded,
        refreshDatabaseData,
    } = useAdminCache();
    const [viewMode, setViewMode] = useState<"table" | "diagram">("table");

    const isLoading = !hasLoadedDatabase && isDatabaseLoading;
    const loadedTime = formatLoadedTime(databaseLoadedAt);
    const refreshLabel = loadedTime
        ? `${tCommon("refresh")} • ${loadedTime}`
        : tCommon("refresh");

    const handleRefresh = useCallback(() => {
        void refreshDatabaseData((msg) => showToast("error", msg || t("loadError")));
    }, [refreshDatabaseData, showToast, t]);

    useEffect(() => {
        void ensureDatabaseLoaded((msg) => showToast("error", msg || t("loadError")));
    }, [ensureDatabaseLoaded, showToast, t]);

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                    <h1 className="text-lg font-semibold text-foreground">{t("database")}</h1>
                    <div className="flex items-center rounded-lg border border-(--border-color) bg-foreground/5 p-0.5 text-xs">
                        <button
                            type="button"
                            onClick={() => setViewMode("table")}
                            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                                viewMode === "table"
                                    ? "bg-background text-foreground font-semibold shadow-xs"
                                    : "text-foreground/60 hover:text-foreground"
                            }`}
                        >
                            <Table size={13} />
                            <span>{t("dbViewTable")}</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode("diagram")}
                            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                                viewMode === "diagram"
                                    ? "bg-background text-foreground font-semibold shadow-xs"
                                    : "text-foreground/60 hover:text-foreground"
                            }`}
                        >
                            <Network size={13} />
                            <span>{t("dbViewDiagram")}</span>
                        </button>
                    </div>
                </div>
                <Button
                    variant="utility"
                    size="sm"
                    onClick={handleRefresh}
                    disabled={isDatabaseLoading}
                    isLoading={isDatabaseLoading}
                    loadingText={tCommon("loading")}
                    icon={<RefreshCw size={14} />}
                >
                    {refreshLabel}
                </Button>
            </div>

            {viewMode === "diagram" ? (
                <DatabaseErDiagram
                    counts={{
                        post: data.post.length,
                        category: data.category.length,
                        series: data.series.length,
                        tag: data.tag.length,
                        post_tags: data.post_tags.length,
                        site_settings: data.site_settings.length
                    }}
                />
            ) : (
                <div className="space-y-3">

            <DataTable
                title="post"
                isLoading={isLoading}
                data={data.post}
                columns={[
                    { key: "id", label: "ID" },
                    { key: "title", label: t("dbTitle") },
                    { key: "slug", label: "Slug" },
                    { key: "category", label: t("dbCategory") },
                    { key: "level", label: t("dbLevel") },
                    { key: "reading_time", label: t("dbReadingTime") },
                    { key: "series_id", label: t("dbSeriesId") },
                    { key: "series_order", label: t("dbSeriesOrder") },
                    { key: "published", label: t("dbPublished") },
                    { key: "published_at", label: t("dbPublishedAt") },
                    { key: "created_at", label: t("dbCreatedAt") },
                ]}
            />

            <DataTable
                title="category"
                isLoading={isLoading}
                data={data.category}
                columns={[
                    { key: "id", label: "ID" },
                    { key: "icon", label: t("categoryIcon") },
                    { key: "name", label: t("dbName") },
                    { key: "slug", label: "Slug" },
                    { key: "description", label: t("fieldDescription") },
                    { key: "examples", label: t("categoryExamples") },
                    { key: "display_order", label: t("categoryOrder") },
                    { key: "updated_at", label: t("dbUpdatedAt") },
                ]}
            />

            <DataTable
                title="series"
                isLoading={isLoading}
                data={data.series}
                columns={[
                    { key: "id", label: "ID" },
                    { key: "name", label: t("dbName") },
                    { key: "slug", label: "Slug" },
                    { key: "description", label: t("fieldDescription") },
                    { key: "created_at", label: t("dbCreatedAt") },
                    { key: "updated_at", label: t("dbUpdatedAt") },
                ]}
            />

            <DataTable
                title="tag"
                isLoading={isLoading}
                data={data.tag}
                columns={[
                    { key: "id", label: "ID" },
                    { key: "name", label: t("dbName") },
                    { key: "slug", label: "Slug" },
                    { key: "created_at", label: t("dbCreatedAt") },
                ]}
            />

            <DataTable
                title="post_tags"
                isLoading={isLoading}
                data={data.post_tags}
                columns={[
                    { key: "post_id", label: t("dbPostId") },
                    { key: "tag_id", label: t("dbTagId") },
                ]}
            />

            <DataTable
                title="site_settings"
                isLoading={isLoading}
                data={data.site_settings}
                columns={[
                    { key: "key", label: t("dbKey") },
                    { key: "value", label: t("dbValue") },
                    { key: "is_public", label: t("dbPublic") },
                    { key: "updated_at", label: t("dbUpdatedAt") },
                ]}
            />
                </div>
            )}
        </div>
    );
}
