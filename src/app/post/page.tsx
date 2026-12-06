import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getAllPostsMeta, getAllTags } from "@/lib/posts";
import { PostListClient } from "@/components/features/post";
import { unstable_cache } from "next/cache";
import { getCachedCategories } from "@/lib/categories-db";
import PageHeader from "@/components/layout/PageHeader";

const getCachedPostsData = unstable_cache(
    async () => {
        const [posts, allTags, allCategories] = await Promise.all([
            getAllPostsMeta(),
            getAllTags(),
            getCachedCategories(),
        ]);
        return { posts, allTags, allCategories };
    },
    ["post-list"],
    { revalidate: 60, tags: ["posts", "categories", "tags"] }
);

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("post");
    return {
        title: t("postLabel"),
    };
}

export default async function PostPage() {
    const [{ posts, allTags, allCategories }, t] = await Promise.all([
        getCachedPostsData(),
        getTranslations("post"),
    ]);

    return (
        <div className="relative min-h-screen w-full max-w-[1640px] mx-auto px-4 sm:px-8 pb-6 md:px-20 lg:px-24 xl:px-28">
            <div className="relative z-10 mx-auto">
                <PageHeader
                    title={t("postLabel")}
                    className="mt-4 md:mt-10 mb-3"
                    titleClassName="text-xl md:text-2xl"
                />

                <Suspense fallback={<div className="text-sm text-foreground/60">{t("loading")}</div>}>
                    <PostListClient
                        posts={posts}
                        allTags={allTags}
                        allCategories={allCategories}
                    />
                </Suspense>
            </div>
        </div>
    );
}
