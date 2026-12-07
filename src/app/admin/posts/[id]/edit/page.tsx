"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import PostEditorModal from "@/components/features/admin/forms/PostEditorModal";
import { useToast } from "@/components/ui/Toast";
import { useAdminCache } from "@/contexts/AdminCacheContext";
import { startNavigationLoading } from "@/lib/navigation-loading";

export default function EditPostPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = use(params);
    const t = useTranslations("admin");
    const router = useRouter();
    const { showToast } = useToast();
    const { posts: cachedPosts, refreshAdminData } = useAdminCache();
    const initialNumericId = !Number.isNaN(Number(id)) && Number(id) > 0 ? Number(id) : null;
    const cachedMatch = initialNumericId === null ? cachedPosts.find((p) => p.slug === id) : undefined;
    const [resolvedId, setResolvedId] = useState<number | null>(initialNumericId ?? cachedMatch?.id ?? null);
    const [isLoading, setIsLoading] = useState(() => initialNumericId === null && !cachedMatch);

    useEffect(() => {
        if (initialNumericId !== null) {
            setResolvedId(initialNumericId);
            setIsLoading(false);
            return;
        }
        if (cachedMatch) {
            setResolvedId(cachedMatch.id);
            setIsLoading(false);
            return;
        }

        let isMounted = true;
        fetch(`/api/admin/posts?q=${encodeURIComponent(id)}&pageSize=20`)
            .then((res) => res.json())
            .then((json) => {
                if (!isMounted) return;
                const matched = Array.isArray(json?.data?.items)
                    ? json.data.items.find((p: { id?: number; slug?: string }) => p.slug === id)
                    : null;
                if (matched?.id) {
                    setResolvedId(Number(matched.id));
                }
            })
            .catch(() => {})
            .finally(() => {
                if (isMounted) setIsLoading(false);
            });

        return () => {
            isMounted = false;
        };
    }, [id, initialNumericId, cachedMatch]);

    if (isLoading) {
        return (
            <div className="fixed inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-background">
                <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin" />
            </div>
        );
    }

    if (!resolvedId) {
        return (
            <div className="fixed inset-0 z-30 flex flex-col items-center justify-center gap-4 bg-background p-4 text-center">
                <p className="text-foreground/70">{t("postNotFoundForEdit")}</p>
                <button
                    type="button"
                    onClick={() => {
                        startNavigationLoading("/admin");
                        router.push("/admin");
                    }}
                    className="px-4 py-2 bg-accent text-accent-foreground rounded-lg cursor-pointer hover:opacity-90 transition-opacity text-sm font-medium"
                >
                    {t("backToAdmin")}
                </button>
            </div>
        );
    }

    return (
        <PostEditorModal
            mode="edit"
            postId={resolvedId}
            onShowToast={showToast}
            existingTitles={cachedPosts.filter((p) => p.id !== resolvedId).map((p) => p.title)}
            existingSlugs={cachedPosts.filter((p) => p.id !== resolvedId).map((p) => p.slug)}
            onSuccess={() => {
                void refreshAdminData();
                startNavigationLoading("/admin");
                router.push("/admin");
            }}
        />
    );
}
