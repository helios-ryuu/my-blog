"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { FormField, FormInput, FormMessage } from "../common/FormFields";
import { Button } from "@/components/ui/Button";
import { slugify } from "@/lib/slug";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import type { AdminTag } from "@/types/admin";

interface TagFormProps {
    mode: "create" | "edit";
    tag?: AdminTag;
    onSuccess: (tag: { id: number; name: string; slug: string }) => void;
    onClose: () => void;
}

export default function TagForm({ mode, tag, onSuccess, onClose }: TagFormProps) {
    const t = useTranslations("admin");
    const tCommon = useTranslations("common");
    const isEdit = mode === "edit" && Boolean(tag);
    const [name, setName] = useState(tag?.name ?? "");
    const [slug, setSlug] = useState(tag?.slug ?? "");
    const [slugEditedManually, setSlugEditedManually] = useState(Boolean(isEdit && tag?.slug));
    const [error, setError] = useState("");
    const [isLoading, setIsLoading] = useState(false);

    useEscapeKey(onClose, !isLoading);

    const dialogTitle = isEdit ? t("editTagTitle") : t("addTagTitle");

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        if (!name.trim()) return setError(t("tagNameRequired"));
        const finalSlug = slug.trim() || slugify(name);
        if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(finalSlug)) {
            return setError(t("tagSlugInvalid"));
        }

        setIsLoading(true);
        setError("");
        try {
            const url = isEdit ? `/api/admin/tags/${tag!.id}` : "/api/admin/tags";
            const method = isEdit ? "PATCH" : "POST";
            const res = await fetch(url, {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: name.trim(), slug: finalSlug }),
            });
            const json = await res.json();
            if (!json.success) {
                throw new Error(json.message || (isEdit ? t("updateTagError") : t("createTagError")));
            }
            onSuccess(json.data ?? { id: tag?.id ?? 0, name: name.trim(), slug: finalSlug });
            onClose();
        } catch (err) {
            setError(err instanceof Error ? err.message : t("unknownError"));
        } finally {
            setIsLoading(false);
        }
    }

    return (
        <div
            className="fixed inset-0 z-[120] flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
            onClick={() => !isLoading && onClose()}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label={dialogTitle}
                className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-lg border border-(--border-color) bg-background p-6 shadow-xl"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-lg font-semibold">{dialogTitle}</h2>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isLoading}
                        aria-label={tCommon("close")}
                        className="text-foreground/60 hover:text-foreground disabled:opacity-50 transition-colors cursor-pointer"
                    >
                        <X size={18} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <FormField label={t("tagName")} required>
                        <FormInput
                            name="name"
                            value={name}
                            onChange={(e) => {
                                const nextName = e.target.value;
                                setName(nextName);
                                if (!isEdit && !slugEditedManually) {
                                    setSlug(slugify(nextName));
                                }
                            }}
                            autoFocus
                        />
                    </FormField>

                    <FormField label={t("fieldSlug")} hint={!isEdit ? t("tagSlugHint") : undefined}>
                        <FormInput
                            name="slug"
                            value={slug}
                            onChange={(e) => {
                                const val = e.target.value;
                                setSlug(val);
                                setSlugEditedManually(val.trim().length > 0);
                            }}
                            placeholder={t("tagSlugPlaceholder")}
                        />
                    </FormField>

                    {error && <FormMessage type="error" message={error} />}

                    <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="cancel" onClick={onClose}>{tCommon("cancel")}</Button>
                        <Button
                            type="submit"
                            variant="primary"
                            isLoading={isLoading}
                            loadingText={isEdit ? t("updatingTag") : t("creatingTag")}
                        >
                            {isEdit ? t("updateTagButton") : t("createTagButton")}
                        </Button>
                    </div>
                </form>
            </div>
        </div>
    );
}
