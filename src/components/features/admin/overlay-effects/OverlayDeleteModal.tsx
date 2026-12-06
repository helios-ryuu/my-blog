"use client";

import { createPortal } from "react-dom";
import { AlertTriangle } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";

interface OverlayDeleteModalProps {
    isOpen: boolean;
    title: string;
    body: string;
    confirmLabel: string;
    isDeleting: boolean;
    onCancel: () => void;
    onConfirm: () => void;
}

/**
 * Shared balanced confirmation dialog for deleting Overlay Effects or Presets.
 */
export default function OverlayDeleteModal({
    isOpen,
    title,
    body,
    confirmLabel,
    isDeleting,
    onCancel,
    onConfirm,
}: OverlayDeleteModalProps) {
    const tCommon = useTranslations("common");

    if (!isOpen || typeof document === "undefined") return null;

    return createPortal(
        <div
            className="fixed inset-0 z-[120] flex items-center justify-center bg-black/65 backdrop-blur-xs p-4"
            onClick={() => !isDeleting && onCancel()}
        >
            <div
                role="alertdialog"
                aria-modal="true"
                aria-label={title}
                className="w-full max-w-md rounded-xl border border-(--border-color) bg-background shadow-2xl overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-start gap-3 p-5">
                    <div className="rounded-lg bg-red-500/15 p-2 text-red-500 shrink-0">
                        <AlertTriangle size={18} />
                    </div>
                    <div className="min-w-0">
                        <h4 className="text-sm font-bold text-foreground">{title}</h4>
                        <p className="text-xs text-foreground/65 mt-1 leading-relaxed">{body}</p>
                    </div>
                </div>
                <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-(--border-color)/70">
                    <Button variant="cancel" size="xs" disabled={isDeleting} onClick={onCancel}>
                        {tCommon("cancel")}
                    </Button>
                    <Button variant="danger" size="xs" isLoading={isDeleting} onClick={onConfirm}>
                        {confirmLabel}
                    </Button>
                </div>
            </div>
        </div>,
        document.body,
    );
}
