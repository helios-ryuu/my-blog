"use client";

import { useMemo, useState } from "react";
import { Save } from "lucide-react";
import { useTranslations } from "next-intl";
import YamlCodeModal from "@/components/features/admin/common/YamlCodeEditor";
import { useToast } from "@/components/ui/Toast";
import { validateSiteSettingsYaml } from "@/lib/presets-yaml";
import type { BannerConfig } from "@/config/site";

interface SiteSettingsYamlModalProps {
    mode: "add" | "edit";
    initialYaml: string;
    onClose: () => void;
    onSaved: (updated: { accentColor: string; bannerConfig: BannerConfig }) => void;
}

export default function SiteSettingsYamlModal({
    mode,
    initialYaml,
    onClose,
    onSaved,
}: SiteSettingsYamlModalProps) {
    const t = useTranslations("admin");
    const { showToast } = useToast();

    const [draftYaml, setDraftYaml] = useState(initialYaml);
    const [isSaving, setIsSaving] = useState(false);
    const [serverError, setServerError] = useState<string | null>(null);

    const validation = useMemo(() => validateSiteSettingsYaml(draftYaml), [draftYaml]);
    const isDirty = draftYaml !== initialYaml;

    async function handleSave() {
        if (!validation.ok) return;
        setIsSaving(true);
        setServerError(null);
        try {
            const response = await fetch("/api/admin/settings", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    accentColor: validation.spec.accentColor,
                    bannerConfig: validation.spec.banner,
                }),
            });
            const result = await response.json();
            if (!response.ok || !result.success) {
                throw new Error(result.message || t("settingsSaveError"));
            }
            onSaved({
                accentColor: result.data.accentColor,
                bannerConfig: result.data.bannerConfig,
            });
            showToast("success", t("bannerSaveSuccess"));
            onClose();
        } catch (err) {
            const message = err instanceof Error ? err.message : t("settingsSaveError");
            setServerError(message);
            showToast("error", message);
        } finally {
            setIsSaving(false);
        }
    }

    return (
        <YamlCodeModal
            mode={mode}
            title={t("siteSettingsYamlModalTitle")}
            subtitle={t("siteSettingsYamlModalHint")}
            value={draftYaml}
            initialValue={initialYaml}
            placeholder={"apiVersion: settings/v1\nkind: SiteSettings\nspec:\n  accentColor: \"#ff6b2b\"\n  banner:\n    enabled: false"}
            onChange={(next) => {
                setDraftYaml(next);
                setServerError(null);
            }}
            validation={validation}
            serverError={serverError}
            isSaving={isSaving}
            saveDisabled={mode === "edit" && !isDirty && validation.ok}
            primaryLabel={t("siteSettingsSaveYaml")}
            primaryIcon={<Save size={14} />}
            downloadFileName="site-settings"
            fallbackErrorMessage={t("settingsSaveError")}
            onSave={handleSave}
            onClose={onClose}
        />
    );
}
