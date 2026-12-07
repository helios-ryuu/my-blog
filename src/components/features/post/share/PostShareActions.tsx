"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Edit3, Share2 } from "lucide-react";
import PostCardContextMenu from "../card/PostCardContextMenu";
import { usePostShareInteractions } from "@/hooks/usePostShareInteractions";
import { useUser } from "@/contexts/UserContext";
import { startNavigationLoading } from "@/lib/navigation-loading";
import type { PostMeta } from "@/types/post";
import { useTranslations } from "next-intl";

const ShareQRPopup = dynamic(() => import("./PostShareQRPopup"), { ssr: false });

interface PostShareActionsProps {
    post: PostMeta & { id?: number };
}

export default function PostShareActions({ post }: PostShareActionsProps) {
    const t = useTranslations("post");
    const { user } = useUser();
    const [postId, setPostId] = useState<number | null>(post?.id ?? null);

    useEffect(() => {
        if (post?.id) {
            setPostId(post.id);
            return;
        }
        fetch(`/api/posts/${post.slug}`)
            .then((res) => res.json())
            .then((json) => {
                if (json?.data?.id) {
                    setPostId(json.data.id);
                }
            })
            .catch(() => {});
    }, [post?.id, post?.slug]);

    const {
        contextMenu, showQRPopup, linkCopied, postUrl,
        handleContextMenu, handleCloseMenu, handleCopyLink,
        handleOpenQRPopup, handleCloseQRPopup, handleDownloadMarkdown,
    } = usePostShareInteractions(post.slug);

    const editHref = postId ? `/admin?editPost=${postId}` : `/admin/posts/${post.slug}/edit`;

    return (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
                type="button"
                onClick={handleContextMenu}
                aria-expanded={Boolean(contextMenu)}
                aria-haspopup="menu"
                className={`
                    flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-full transition-colors cursor-pointer
                    ${contextMenu
                        ? "text-foreground bg-accent/20 border border-accent-hover/60"
                        : "text-foreground/70 border border-background-hover/70 bg-background-hover/30 hover:text-foreground hover:bg-accent/25 hover:border-accent/50"
                    }
                `}
            >
                <Share2 className="w-4 h-4" />
                {t("shareThisPost")}
            </button>

            {user?.role === "admin" && (
                <Link
                    href={editHref}
                    onClick={() => startNavigationLoading(editHref)}
                    className="flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-full transition-colors cursor-pointer text-foreground/70 border border-background-hover/70 bg-background-hover/30 hover:text-foreground hover:bg-amber-500/15 hover:border-amber-500/40"
                >
                    <Edit3 className="w-4 h-4 text-amber-600 dark:text-yellow-400" />
                    {t("editThisPost")}
                </Link>
            )}

            {/* Context Menu */}
            {contextMenu && (
                <PostCardContextMenu
                    x={contextMenu.x}
                    y={contextMenu.y}
                    onClose={handleCloseMenu}
                    onShareQR={handleOpenQRPopup}
                    linkCopied={linkCopied}
                    onCopyLink={handleCopyLink}
                    onDownloadMarkdown={handleDownloadMarkdown}
                />
            )}

            {/* QR Popup */}
            {showQRPopup && (
                <ShareQRPopup
                    image={post.image}
                    title={post.title}
                    description={post.description}
                    date={post.date}
                    readingTime={post.readingTime}
                    level={post.level}
                    tags={post.tags}
                    category={post.category}
                    categoryName={post.categoryName}
                    categoryIcon={post.categoryIcon}
                    type={post.type}
                    seriesOrder={post.seriesOrder}
                    postUrl={postUrl}
                    onClose={handleCloseQRPopup}
                />
            )}
        </div>
    );
}
