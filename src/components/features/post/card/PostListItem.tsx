"use client";

import { useCallback } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import TagList from "@/components/ui/TagList";
import PostCardContextMenu from "./PostCardContextMenu";
import PostCategoryBadge from "./PostCategoryBadge";
import PostLevelBadge from "./PostLevelBadge";
import PostTypeBadge from "./PostTypeBadge";
import { usePostShareInteractions } from "@/hooks/usePostShareInteractions";
import { startNavigationLoading } from "@/lib/navigation-loading";
import type { PostItemProps } from "@/types/post";
import { useTranslations } from "next-intl";

const ShareQRPopup = dynamic(() => import("../share/PostShareQRPopup"), { ssr: false });

export default function PostListItem({
    slug,
    image,
    title,
    description,
    date,
    readingTime,
    level,
    tags,
    category,
    categoryName,
    categoryIcon,
    type,
    seriesOrder,
    onClick,
    className = ""
}: PostItemProps) {
    const t = useTranslations("post");
    const router = useRouter();
    const {
        contextMenu, showQRPopup, linkCopied, postUrl,
        handleContextMenu, handleTouchStart, handleTouchMove, handleTouchEnd,
        handleCloseMenu, handleCopyLink, handleOpenQRPopup, handleCloseQRPopup, handleDownloadMarkdown,
    } = usePostShareInteractions(slug);

    const handlePrefetch = useCallback(() => {
        router.prefetch(`/post/${slug}`);
    }, [router, slug]);

    const handleLinkClick = useCallback((e: React.MouseEvent<HTMLAnchorElement>) => {
        if (contextMenu) {
            e.preventDefault();
            return;
        }
        startNavigationLoading(`/post/${slug}`);
        if (onClick) {
            e.preventDefault();
            onClick();
        }
    }, [contextMenu, onClick, slug]);

    const handleDragStart = (e: React.DragEvent) => {
        const fullUrl = postUrl || (typeof window !== "undefined" ? `${window.location.origin}/post/${slug}` : `/post/${slug}`);
        e.dataTransfer.setData("text/plain", fullUrl);
        e.dataTransfer.setData("text/uri-list", fullUrl);
        e.dataTransfer.effectAllowed = "copyLink";
    };

    return (
        <>
            <article
                draggable={true}
                onDragStart={handleDragStart}
                onMouseEnter={handlePrefetch}
                onContextMenu={handleContextMenu}
                onTouchStart={(e) => {
                    handlePrefetch();
                    handleTouchStart(e);
                }}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
                className={`
                    relative grid grid-cols-[4fr_3fr_90px_90px_120px_120px_120px] gap-4 px-4 py-2
                    rounded-xl border border-(--border-color) bg-(--post-card)
                    hover:border-(--border-color-hover) hover:bg-(--post-card-hover)
                    cursor-pointer transition-colors items-center select-none
                    ${className}
                `}
            >
                <Link
                    href={`/post/${slug}`}
                    prefetch={true}
                    onClick={handleLinkClick}
                    className="text-sm font-medium truncate after:absolute after:inset-0 after:content-[''] hover:text-accent transition-colors"
                >
                    {title}
                </Link>
                <div className="relative z-10">
                    <TagList tags={tags || []} variant="compact" className="mt-0" />
                </div>
                <span className="text-xs text-(--foreground-dim)">{date}</span>
                <span className="text-xs text-(--foreground-dim)">{t("readingMinutes", { count: readingTime })}</span>
                <PostLevelBadge level={level} className="w-fit" />
                <span className="w-fit">
                    <PostTypeBadge type={type} order={seriesOrder} compact />
                </span>
                <span className="w-fit">
                    {category ? <PostCategoryBadge category={category} name={categoryName} icon={categoryIcon} /> : <span className="text-xs text-foreground/40">-</span>}
                </span>
            </article>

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
                    image={image}
                    title={title}
                    description={description}
                    date={date}
                    readingTime={readingTime}
                    level={level}
                    tags={tags}
                    category={category}
                    categoryName={categoryName}
                    categoryIcon={categoryIcon}
                    type={type}
                    seriesOrder={seriesOrder}
                    postUrl={postUrl}
                    onClose={handleCloseQRPopup}
                />
            )}
        </>
    );
}
