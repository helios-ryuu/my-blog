"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import BucketManager from "../tabs/BucketManager";
import type { MediaEntry } from "@/lib/storage";

interface MediaPickerModalProps {
    onClose: () => void;
    onPick: (file: MediaEntry) => void;
    zIndexClass?: string;
    initialPrefix?: string;
}

export default function MediaPickerModal({
    onClose,
    onPick,
    zIndexClass = "z-[120]",
    initialPrefix,
}: MediaPickerModalProps) {
    const t = useTranslations("admin");
    const tCommon = useTranslations("common");

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                event.stopPropagation();
                onClose();
            }
        };
        window.addEventListener("keydown", handleKeyDown, true);
        return () => window.removeEventListener("keydown", handleKeyDown, true);
    }, [onClose]);

    if (typeof document === "undefined") return null;

    return createPortal(
        <div
            className={`fixed inset-0 ${zIndexClass} flex items-center justify-center bg-black/65 backdrop-blur-sm p-4 sm:p-6`}
            onClick={onClose}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label={t("pickImageModalTitle")}
                className="bg-background border border-(--border-color) rounded-lg w-full max-w-5xl h-[80vh] max-h-[90vh] flex flex-col overflow-hidden shadow-xl"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex shrink-0 items-center justify-between px-6 py-4 border-b border-(--border-color)">
                    <h2 className="text-lg font-semibold">{t("pickImageModalTitle")}</h2>
                    <button
                        type="button"
                        aria-label={tCommon("close")}
                        onClick={onClose}
                        className="p-1.5 rounded hover:bg-foreground/10 cursor-pointer text-foreground/60 hover:text-foreground transition-colors"
                    >
                        <X size={18} />
                    </button>
                </div>
                <div className="flex-1 min-h-0 overflow-y-auto p-4">
                    <BucketManager
                        mode="picker"
                        initialPrefix={initialPrefix}
                        onPick={(file) => {
                            onPick(file);
                            onClose();
                        }}
                    />
                </div>
            </div>
        </div>,
        document.body,
    );
}
