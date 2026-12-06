"use client";

import { useMemo, useState } from "react";
import { Plus, Save } from "lucide-react";
import { useTranslations } from "next-intl";
import YamlCodeModal from "@/components/features/admin/common/YamlCodeEditor";
import { useToast } from "@/components/ui/Toast";
import {
    patchManifestAssetUrl,
    validateOverlayEffectManifestYaml,
} from "@/lib/overlay-effects-yaml";
import type { OverlayEffectsStore } from "@/config/overlay-effects";

interface OverlayEffectsYamlModalProps {
    mode: "add" | "edit";
    itemId?: string;
    initialYaml: string;
    existingNames: string[];
    onClose: () => void;
    onSaved: (store: OverlayEffectsStore) => void;
}

export default function OverlayEffectsYamlModal({
    mode,
    itemId,
    initialYaml,
    existingNames,
    onClose,
    onSaved,
}: OverlayEffectsYamlModalProps) {
    const t = useTranslations("admin");
    const { showToast } = useToast();

    const [draftYaml, setDraftYaml] = useState(initialYaml);
    const [isSaving, setIsSaving] = useState(false);
    const [serverError, setServerError] = useState<string | null>(null);

    const validation = useMemo(
        () => validateOverlayEffectManifestYaml(draftYaml, { existingNames }),
        [draftYaml, existingNames],
    );

    const isDirty = draftYaml !== initialYaml;
    const downloadFileBase = validation.ok && validation.manifest.metadata.name
        ? validation.manifest.metadata.name.toLowerCase().replace(/[^a-z0-9-_]+/g, "-")
        : "overlay-effect";

    async function handleSave() {
        setIsSaving(true);
        setServerError(null);
        try {
            const isAdd = mode === "add";
            const res = await fetch("/api/admin/overlay-effects", {
                method: isAdd ? "POST" : "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(
                    isAdd
                        ? { yaml: draftYaml }
                        : { action: "update_item", id: itemId, yaml: draftYaml },
                ),
            });
            const json = await res.json();
            if (!json.success || !json.data?.store) {
                throw new Error(json.message || t("overlayEffectsSaveError"));
            }
            onSaved(json.data.store);
            showToast("success", isAdd ? t("overlayEffectsAdded") : t("overlayEffectsSaved"));
            onClose();
        } catch (err) {
            const message = err instanceof Error ? err.message : t("overlayEffectsSaveError");
            setServerError(message);
            showToast("error", message);
        } finally {
            setIsSaving(false);
        }
    }

    return (
        <YamlCodeModal
            mode={mode}
            title={t("overlayEffectsYamlModalTitle")}
            subtitle={t("overlayEffectsYamlModalHint")}
            value={draftYaml}
            initialValue={initialYaml}
            onChange={(next) => {
                setDraftYaml(next);
                setServerError(null);
            }}
            validation={validation}
            serverError={serverError}
            isSaving={isSaving}
            saveDisabled={mode === "edit" && !isDirty && validation.ok}
            primaryLabel={mode === "add" ? t("overlayEffectsAddEffect") : t("overlayEffectsSaveConfig")}
            primaryIcon={mode === "add" ? <Plus size={14} /> : <Save size={14} />}
            downloadFileName={downloadFileBase}
            fallbackErrorMessage={t("overlayEffectsSaveError")}
            enableBucketPicker
            onPickBucketAsset={(url, replaceUrl) => {
                setDraftYaml((prev) => patchManifestAssetUrl(prev, url, replaceUrl));
                setServerError(null);
            }}
            onSave={handleSave}
            onClose={onClose}
        />
    );
}
