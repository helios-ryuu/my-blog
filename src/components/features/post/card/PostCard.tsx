"use client";

import { useCallback } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { shouldBypassImageOptimization } from "@/lib/images";
import TagList from "@/components/ui/TagList";
import StatColumns from "./PostStatColumns";
import PostCardContextMenu from "./PostCardContextMenu";
import PostCategoryBadge from "./PostCategoryBadge";
import PostLevelBadge from "./PostLevelBadge";
import PostTypeBadge from "./PostTypeBadge";
import { usePostShareInteractions } from "@/hooks/usePostShareInteractions";
import { startNavigationLoading } from "@/lib/navigation-loading";
import type { PostItemProps } from "@/types/post";
import { useTranslations } from "next-intl";

const ShareQRPopup = dynamic(() => import("../share/PostShareQRPopup"), { ssr: false });

export default function PostCard({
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
                    relative flex flex-col w-full p-3
                    rounded-xl border border-(--border-color) bg-(--post-card)
                    cursor-pointer
                    hover:border-(--border-color-hover) hover:bg-(--post-card-hover)
                    active:border-accent
                    select-none
                    ${className}
                `}
            >
                {/* Top Section */}
                <div className="flex-none">
                    {/* Image */}
                    {image && (
                        <div className="relative w-full h-48 md:h-42 mb-4 rounded-xl overflow-hidden">
                            <Image src={image} alt={title} fill sizes="(max-width: 768px) 100vw, (max-width: 1280px) 33vw, 25vw" className="object-cover" unoptimized={shouldBypassImageOptimization(image)} />
                            <div className="absolute inset-0 bg-linear-to-t from-black/20 via-transparent to-transparent" />
                        </div>
                    )}

                    {/* Category */}
                    {category && (
                        <div className="mt-2 mb-2">
                            <PostCategoryBadge category={category} name={categoryName} icon={categoryIcon} />
                        </div>
                    )}

                    {/* Title (stretched link for keyboard/middle-click without nested <a>) */}
                    {title && (
                        <h2 className="font-semibold text-lg tracking-wide line-clamp-2 leading-tight">
                            <Link
                                href={`/post/${slug}`}
                                prefetch={true}
                                onClick={handleLinkClick}
                                className="after:absolute after:inset-0 after:content-[''] hover:text-accent transition-colors"
                            >
                                {title}
                            </Link>
                        </h2>
                    )}

                    {/* Description */}
                    {description && (
                        <p className="text-xs text-foreground/70 mt-1 line-clamp-5">{description}</p>
                    )}

                    {/* Tags */}
                    {tags && (
                        <div className="mt-4 mb-2 relative z-10">
                            <TagList
                                tags={tags}
                                variant="compact"
                                showLeadingHash
                            />
                        </div>
                    )}

                </div>

                {/* Spacer */}
                <div className="flex-1" />

                {/* Bottom Section */}
                <div className="flex-none">
                    <div className="w-full border-t border-(--border-color) mt-4 mb-2" />
                    <StatColumns stats={[
                        ...(date ? [{ label: t("date"), value: date }] : []),
                        { label: t("read"), value: t("readingMinutes", { count: readingTime }) },
                        { label: t("level"), value: <PostLevelBadge level={level} compact /> },
                    ]} />
                    {type === "series" && (
                        <PostTypeBadge type={type} order={seriesOrder} fullWidth tightPadding className="mt-2" />
                    )}
                </div>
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
