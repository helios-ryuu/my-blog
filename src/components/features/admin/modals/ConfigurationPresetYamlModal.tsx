"use client";

import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, Plus, Save } from "lucide-react";
import { useTranslations } from "next-intl";
import YamlCodeModal from "@/components/features/admin/common/YamlCodeEditor";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { validateConfigurationPresetYaml } from "@/lib/presets-yaml";
import type { ConfigurationPresetsStore } from "@/config/presets";
import type { AppliedPresetResult } from "@/lib/site-settings";

interface ConfigurationPresetYamlModalProps {
    mode: "add" | "edit";
    itemId?: string;
    initialYaml: string;
    existingPresetNames: string[];
    existingOverlayNames: string[];
    onClose: () => void;
    onSaved: (payload: { store: ConfigurationPresetsStore; applied: AppliedPresetResult | null }) => void;
}

export default function ConfigurationPresetYamlModal({
    mode,
    itemId,
    initialYaml,
    existingPresetNames,
    existingOverlayNames,
    onClose,
    onSaved,
}: ConfigurationPresetYamlModalProps) {
    const t = useTranslations("admin");
    const tCommon = useTranslations("common");
    const { showToast } = useToast();

    const [draftYaml, setDraftYaml] = useState(initialYaml);
    const [isSaving, setIsSaving] = useState(false);
    const [serverError, setServerError] = useState<string | null>(null);
    const [showApplyChoice, setShowApplyChoice] = useState(false);

    useEscapeKey(() => setShowApplyChoice(false), showApplyChoice && !isSaving);

    const validation = useMemo(
        () =>
            validateConfigurationPresetYaml(draftYaml, {
                existingPresetNames,
                existingOverlayNames,
            }),
        [draftYaml, existingOverlayNames, existingPresetNames],
    );

    const isDirty = draftYaml !== initialYaml;
    const downloadFileBase = validation.ok && validation.manifest.metadata.name
        ? validation.manifest.metadata.name.toLowerCase().replace(/[^a-z0-9-_]+/g, "-")
        : "site-preset";

    async function persistPreset(applyAfterSave: boolean) {
        setIsSaving(true);
        setServerError(null);
        try {
            const isAdd = mode === "add";
            const res = await fetch("/api/admin/presets", {
                method: isAdd ? "POST" : "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(
                    isAdd
                        ? { yaml: draftYaml }
                        : { id: itemId, yaml: draftYaml, apply: applyAfterSave },
                ),
            });
            const json = await res.json();
            if (!res.ok || !json.success || !json.data?.store) {
                throw new Error(json.message || t("presetsSaveError"));
            }

            const applied = (json.data.applied ?? null) as AppliedPresetResult | null;
            onSaved({ store: json.data.store as ConfigurationPresetsStore, applied });

            if (applied) {
                if (applied.skippedEffects.length > 0) {
                    showToast(
                        "warning",
                        t("presetsAppliedWithSkipped", { effects: applied.skippedEffects.join(", ") }),
                    );
                } else {
                    showToast("success", t("presetsSavedAndApplied"));
                }
            } else {
                showToast("success", isAdd ? t("presetsAdded") : t("presetsSaved"));
            }

            setShowApplyChoice(false);
            onClose();
        } catch (err) {
            const message = err instanceof Error ? err.message : t("presetsSaveError");
            setServerError(message);
            showToast("error", message);
            setShowApplyChoice(false);
        } finally {
            setIsSaving(false);
        }
    }

    function handlePrimarySave() {
        if (mode === "edit") {
            setShowApplyChoice(true);
            return;
        }
        void persistPreset(false);
    }

    return (
        <YamlCodeModal
            mode={mode}
            title={t("presetsYamlModalTitle")}
            subtitle={t("presetsYamlModalHint")}
            value={draftYaml}
            initialValue={initialYaml}
            placeholder={"apiVersion: presets/v1\nkind: SitePreset\nmetadata:\n  name: my-preset\nspec:\n  siteSettings:\n    accentColor: \"#ff6b2b\""}
            onChange={(next) => {
                setDraftYaml(next);
                setServerError(null);
            }}
            validation={validation}
            serverError={serverError}
            isSaving={isSaving}
            saveDisabled={mode === "edit" && !isDirty && validation.ok}
            primaryLabel={mode === "add" ? t("presetsAddButton") : t("presetsSaveConfig")}
            primaryIcon={mode === "add" ? <Plus size={14} /> : <Save size={14} />}
            downloadFileName={downloadFileBase}
            fallbackErrorMessage={t("presetsSaveError")}
            extraModalOpen={showApplyChoice}
            onSave={handlePrimarySave}
            onClose={onClose}
        >
            {showApplyChoice && typeof document !== "undefined" && createPortal(
                <div
                    className="fixed inset-0 z-[126] flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
                    onClick={() => !isSaving && setShowApplyChoice(false)}
                >
                    <div
                        role="alertdialog"
                        aria-modal="true"
                        aria-label={t("presetsEditChoiceTitle")}
                        className="w-full max-w-md rounded-xl border border-(--border-color) bg-background shadow-2xl overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start gap-3 p-5">
                            <div className="rounded-lg bg-accent/15 p-2 text-accent shrink-0">
                                <CheckCircle2 size={18} />
                            </div>
                            <div className="min-w-0">
                                <h4 className="text-sm font-bold text-foreground">
                                    {t("presetsEditChoiceTitle")}
                                </h4>
                                <p className="text-xs text-foreground/65 mt-1 leading-relaxed">
                                    {t("presetsEditChoiceBody")}
                                </p>
                            </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-end gap-2 px-5 py-3.5 border-t border-(--border-color)/70">
                            <Button
                                variant="cancel"
                                size="xs"
                                disabled={isSaving}
                                onClick={() => setShowApplyChoice(false)}
                            >
                                {tCommon("cancel")}
                            </Button>
                            <Button
                                variant="secondary"
                                size="xs"
                                disabled={isSaving}
                                onClick={() => void persistPreset(false)}
                            >
                                {t("presetsSaveOnly")}
                            </Button>
                            <Button
                                variant="save"
                                size="xs"
                                isLoading={isSaving}
                                onClick={() => void persistPreset(true)}
                            >
                                {t("presetsSaveAndApply")}
                            </Button>
                        </div>
                    </div>
                </div>,
                document.body,
            )}
        </YamlCodeModal>
    );
}
