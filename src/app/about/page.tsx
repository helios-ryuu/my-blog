import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, Clock, Compass, ExternalLink, FileText, HelpCircle, User } from "lucide-react";
import { getTranslations } from "next-intl/server";
import AboutTopicsExplorer from "@/components/features/about/AboutTopicsExplorer";
import PostLevelBadge from "@/components/features/post/card/PostLevelBadge";
import PageHeader from "@/components/layout/PageHeader";
import { SOCIAL_LINKS } from "@/config/site";
import { getCurrentUser } from "@/lib/auth/server";
import { getCachedCategories } from "@/lib/categories-db";
import { getAllPostsMeta } from "@/lib/posts";
import { POST_LEVELS } from "@/types/database";

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("about");
    return { title: t("metadataTitle"), description: t("metadataDescription") };
}

export default async function AboutPage() {
    const [t, tPost, categories, posts, user] = await Promise.all([
        getTranslations("about"),
        getTranslations("post"),
        getCachedCategories(),
        getAllPostsMeta(),
        getCurrentUser(),
    ]);
    const isAdmin = user?.role === "admin";

    const countsByCategory = new Map<string, number>();
    for (const post of posts) {
        if (post.category) {
            countsByCategory.set(post.category, (countsByCategory.get(post.category) ?? 0) + 1);
        }
    }

    const categoriesWithCounts = categories.map((category) => ({
        ...category,
        postCount: countsByCategory.get(category.slug) ?? 0,
    }));

    return (
        <div className="mx-auto max-w-5xl px-4 py-6 md:py-8 space-y-6">
            <div className="space-y-4">
                <PageHeader
                    title={t("title")}
                    description={t("subtitle")}
                    titleClassName="text-xl md:text-2xl"
                />

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-(--border-color)/80 bg-foreground/[0.02] px-4 py-2.5 text-xs">
                    <span className="font-mono text-foreground/65">
                        {t("statsSummary", { posts: posts.length, topics: categories.length })}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                        <Link
                            href="/post"
                            className="inline-flex items-center gap-1.5 rounded-full border border-(--border-color) bg-background/70 px-3 py-1 text-foreground/80 hover:border-accent/45 hover:text-accent transition-colors"
                        >
                            <FileText className="h-3.5 w-3.5" />
                            <span>{t("quickBrowsePosts")}</span>
                        </Link>
                        <Link
                            href="/profile"
                            className="inline-flex items-center gap-1.5 rounded-full border border-(--border-color) bg-background/70 px-3 py-1 text-foreground/80 hover:border-accent/45 hover:text-accent transition-colors"
                        >
                            <User className="h-3.5 w-3.5" />
                            <span>{t("quickViewProfile")}</span>
                        </Link>
                        {isAdmin && (
                            <Link
                                href="/docs"
                                className="inline-flex items-center gap-1.5 rounded-full border border-(--border-color) bg-background/70 px-3 py-1 text-foreground/80 hover:border-accent/45 hover:text-accent transition-colors"
                            >
                                <BookOpen className="h-3.5 w-3.5" />
                                <span>{t("quickOpenDocs")}</span>
                            </Link>
                        )}
                        <Link
                            href="/faq"
                            className="inline-flex items-center gap-1.5 rounded-full border border-(--border-color) bg-background/70 px-3 py-1 text-foreground/80 hover:border-accent/45 hover:text-accent transition-colors"
                        >
                            <HelpCircle className="h-3.5 w-3.5" />
                            <span>{t("quickOpenFaq")}</span>
                        </Link>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <section className="lg:col-span-7 flex flex-col justify-between rounded-xl border border-(--border-color) bg-foreground/[0.025] p-5 sm:p-6 space-y-5">
                    <div className="space-y-3">
                        <h2 className="text-sm font-bold uppercase tracking-widest text-accent">
                            {t("aboutTitle")}
                        </h2>
                        <div className="space-y-3 text-sm leading-7 text-foreground/78">
                            <p>{t("paragraphOne")}</p>
                            <p>{t("paragraphTwo")}</p>
                        </div>
                    </div>

                    <div className="pt-4 border-t border-(--border-color)/70 flex flex-wrap items-center justify-between gap-3">
                        <span className="text-xs font-semibold uppercase tracking-wider text-foreground/50">
                            {t("contactTitle")}
                        </span>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                            <a
                                href={SOCIAL_LINKS.github}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-md border border-(--border-color) bg-background/60 px-2.5 py-1 text-foreground/75 hover:border-accent/45 hover:text-accent transition-colors"
                            >
                                <span>GitHub</span>
                                <ExternalLink className="h-3 w-3 opacity-70" />
                            </a>
                            <a
                                href={SOCIAL_LINKS.instagram}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-md border border-(--border-color) bg-background/60 px-2.5 py-1 text-foreground/75 hover:border-accent/45 hover:text-accent transition-colors"
                            >
                                <span>Instagram</span>
                                <ExternalLink className="h-3 w-3 opacity-70" />
                            </a>
                            <a
                                href={SOCIAL_LINKS.facebook}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-md border border-(--border-color) bg-background/60 px-2.5 py-1 text-foreground/75 hover:border-accent/45 hover:text-accent transition-colors"
                            >
                                <span>Facebook</span>
                                <ExternalLink className="h-3 w-3 opacity-70" />
                            </a>
                        </div>
                    </div>
                </section>

                <section className="lg:col-span-5 flex flex-col justify-between rounded-xl border border-(--border-color) bg-foreground/[0.025] p-5 sm:p-6 space-y-5">
                    <div className="space-y-3">
                        <div className="flex items-center gap-2">
                            <Compass className="h-4 w-4 text-accent shrink-0" />
                            <h2 className="text-sm font-bold uppercase tracking-widest text-accent">
                                {t("readingGuideTitle")}
                            </h2>
                        </div>
                        <p className="text-sm leading-relaxed text-foreground/75">
                            {t("readingGuideDescription")}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                            {POST_LEVELS.map((level) => (
                                <PostLevelBadge key={level} level={level} />
                            ))}
                        </div>
                    </div>

                    <div className="rounded-lg border border-(--border-color)/70 bg-background/50 p-3.5 flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2 text-foreground/70">
                            <Clock className="h-4 w-4 text-accent shrink-0" />
                            <span>{t("readingTimeDescription")}</span>
                        </div>
                        <span className="shrink-0 font-semibold text-foreground">
                            {tPost("readingMinutes", { count: 5 })}
                        </span>
                    </div>
                </section>
            </div>

            <AboutTopicsExplorer categories={categoriesWithCounts} />
        </div>
    );
}
