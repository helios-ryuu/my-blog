"use client";

import { Check, Code2, Download, Eye, Layers, Minus, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import ToggleSwitch from "@/components/ui/ToggleSwitch";
import type { StoredOverlayEffectItem } from "@/config/overlay-effects";

interface LayerIndexLabels {
    title: string;
    decrease: string;
    increase: string;
    saveIndex: string;
}

function LayerIndexControl({
    savedZ,
    draftValue,
    disabled,
    isSaving,
    onDraftChange,
    onSave,
    onRevert,
    labels,
}: {
    savedZ: number;
    draftValue: string | undefined;
    disabled: boolean;
    isSaving: boolean;
    onDraftChange: (next: string) => void;
    onSave: (value: number) => void;
    onRevert: () => void;
    labels: LayerIndexLabels;
}) {
    const displayValue = draftValue !== undefined ? draftValue : String(savedZ);
    const parsedNum = /^\d+$/.test(displayValue) ? Number(displayValue) : null;
    const isValidPositive = parsedNum !== null && parsedNum >= 1 && parsedNum <= 100;
    const isDirty = isValidPositive && parsedNum !== savedZ;
    const stepBase = isValidPositive ? parsedNum : Math.min(100, Math.max(1, savedZ));

    return (
        <div className="flex items-center gap-1.5">
            {isDirty && (
                <Button
                    variant="save"
                    size="xs"
                    icon={<Check size={11} />}
                    isLoading={isSaving}
                    disabled={disabled}
                    onClick={() => onSave(parsedNum)}
                    className="px-2 py-0.5 text-[11px] h-6"
                >
                    {labels.saveIndex}
                </Button>
            )}
            <div
                className="inline-flex h-6 items-center rounded-md border border-(--border-color) bg-background/80 text-[10px] font-mono text-foreground/75"
                title={labels.title}
            >
                <span className="flex items-center gap-1 px-1.5 h-full border-r border-(--border-color)/70 text-foreground/50">
                    <Layers size={10} />
                    <span>Z</span>
                </span>
                <button
                    type="button"
                    disabled={disabled || stepBase <= 1}
                    onClick={() => onDraftChange(String(Math.max(1, stepBase - 1)))}
                    aria-label={labels.decrease}
                    className="px-1 h-full hover:bg-foreground/10 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                >
                    <Minus size={10} />
                </button>
                <input
                    type="text"
                    inputMode="numeric"
                    value={displayValue}
                    disabled={disabled}
                    aria-label={labels.title}
                    onChange={(e) => {
                        const raw = e.target.value.replace(/\D+/g, "").replace(/^0+/, "");
                        if (raw === "") {
                            onDraftChange("");
                            return;
                        }
                        const num = Number(raw);
                        onDraftChange(String(num > 100 ? 100 : num));
                    }}
                    onKeyDown={(e) => {
                        if (e.key === "Enter" && isDirty) {
                            e.preventDefault();
                            onSave(parsedNum);
                        } else if (e.key === "Escape") {
                            e.preventDefault();
                            onRevert();
                        }
                    }}
                    onBlur={() => {
                        if (!isValidPositive) onRevert();
                    }}
                    className="w-7 bg-transparent text-center font-semibold text-foreground outline-none focus:text-accent"
                />
                <button
                    type="button"
                    disabled={disabled || stepBase >= 100}
                    onClick={() => onDraftChange(String(Math.min(100, stepBase + 1)))}
                    aria-label={labels.increase}
                    className="px-1 h-full hover:bg-foreground/10 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                >
                    <Plus size={10} />
                </button>
            </div>
        </div>
    );
}

interface OverlayEffectItemProps {
    item: StoredOverlayEffectItem;
    zDraft: string | undefined;
    isUpdating: boolean;
    isSavingZ: boolean;
    layerLabels: LayerIndexLabels;
    onDraftZChange: (val: string) => void;
    onSaveZ: (val: number) => void;
    onRevertZ: () => void;
    onToggle: (nextEnabled: boolean) => void;
    onPreview: () => void;
    onEdit: () => void;
    onDownload: () => void;
    onDelete: () => void;
    onFilterLabel?: (key: string) => void;
}

export function OverlayEffectCardItem({
    item,
    zDraft,
    isUpdating,
    isSavingZ,
    layerLabels,
    onDraftZChange,
    onSaveZ,
    onRevertZ,
    onToggle,
    onPreview,
    onEdit,
    onDownload,
    onDelete,
    onFilterLabel,
}: OverlayEffectItemProps) {
    const t = useTranslations("admin");
    const { name, labels } = item.manifest.metadata;
    const labelEntries = Object.entries(labels);
    const zIndex = item.manifest.spec.zIndex;

    return (
        <div className="rounded-lg border border-(--border-color)/80 bg-background/60 p-3 flex flex-col justify-between gap-2.5">
            <div className="flex items-start justify-between gap-2.5">
                <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-semibold text-foreground truncate">
                            {name}
                        </span>
                        <span className="rounded bg-foreground/8 px-1.5 py-0.5 font-mono text-[10px] text-foreground/65">
                            {item.manifest.kind}
                        </span>
                    </div>

                    {labelEntries.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1 mt-1.5">
                            {labelEntries.map(([k, v]) => (
                                <button
                                    key={`${k}-${v}`}
                                    type="button"
                                    onClick={() => onFilterLabel?.(k)}
                                    className="inline-flex items-center rounded border border-(--border-color)/80 bg-foreground/[0.03] px-1.5 py-0.5 font-mono text-[10px] text-foreground/65 hover:border-accent/50 hover:text-foreground cursor-pointer transition-colors"
                                >
                                    {k}: {v}
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    <div className="hidden sm:flex">
                        <LayerIndexControl
                            savedZ={zIndex}
                            draftValue={zDraft}
                            disabled={isUpdating || isSavingZ}
                            isSaving={isSavingZ}
                            onDraftChange={onDraftZChange}
                            onSave={onSaveZ}
                            onRevert={onRevertZ}
                            labels={layerLabels}
                        />
                    </div>
                    <ToggleSwitch
                        checked={item.enabled}
                        disabled={isUpdating}
                        onChange={onToggle}
                        label={name}
                    />
                </div>
            </div>

            <div className="pt-2 border-t border-(--border-color)/60 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                <div className="flex flex-wrap items-center gap-1.5">
                    <Button variant="utility" size="xs" icon={<Eye size={12} />} onClick={onPreview}>
                        {t("overlayEffectsPreview")}
                    </Button>
                    <Button variant="secondary" size="xs" icon={<Code2 size={12} />} onClick={onEdit}>
                        {t("overlayEffectsEdit")}
                    </Button>
                    <Button
                        variant="cancel"
                        size="xs"
                        aria-label={t("overlayEffectsDownloadYaml")}
                        title={t("overlayEffectsDownloadYaml")}
                        onClick={onDownload}
                        className="px-2"
                    >
                        <Download size={13} />
                    </Button>
                </div>

                <div className="flex items-center justify-between gap-2 sm:ml-auto">
                    <div className="flex sm:hidden">
                        <LayerIndexControl
                            savedZ={zIndex}
                            draftValue={zDraft}
                            disabled={isUpdating || isSavingZ}
                            isSaving={isSavingZ}
                            onDraftChange={onDraftZChange}
                            onSave={onSaveZ}
                            onRevert={onRevertZ}
                            labels={layerLabels}
                        />
                    </div>
                    <Button
                        variant="cancel"
                        size="xs"
                        icon={<Trash2 size={12} />}
                        disabled={isUpdating}
                        className="ml-auto sm:ml-0 hover:border-red-500/60 hover:text-red-500"
                        aria-label={t("overlayEffectsDelete")}
                        onClick={onDelete}
                    >
                        {t("overlayEffectsDelete")}
                    </Button>
                </div>
            </div>
        </div>
    );
}

export function OverlayEffectCompactItem({
    item,
    zDraft,
    isUpdating,
    isSavingZ,
    layerLabels,
    onDraftZChange,
    onSaveZ,
    onRevertZ,
    onToggle,
    onPreview,
    onEdit,
    onDownload,
    onDelete,
}: Omit<OverlayEffectItemProps, "onFilterLabel">) {
    const t = useTranslations("admin");
    const { name } = item.manifest.metadata;
    const zIndex = item.manifest.spec.zIndex;

    return (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-lg border border-(--border-color)/80 bg-background/60 px-3 py-2">
            <div className="min-w-0 w-full sm:w-auto sm:flex-1 flex items-center gap-1.5">
                <span className="text-xs font-semibold text-foreground truncate">
                    {name}
                </span>
                <span className="rounded bg-foreground/8 px-1.5 py-0.5 font-mono text-[10px] text-foreground/65 shrink-0">
                    {item.manifest.kind}
                </span>
            </div>

            <div className="flex flex-wrap items-center justify-between sm:justify-end gap-1.5 w-full sm:w-auto shrink-0">
                <LayerIndexControl
                    savedZ={zIndex}
                    draftValue={zDraft}
                    disabled={isUpdating || isSavingZ}
                    isSaving={isSavingZ}
                    onDraftChange={onDraftZChange}
                    onSave={onSaveZ}
                    onRevert={onRevertZ}
                    labels={layerLabels}
                />
                <div className="flex items-center gap-1.5">
                    <button
                        type="button"
                        aria-label={t("overlayEffectsPreview")}
                        title={t("overlayEffectsPreview")}
                        onClick={onPreview}
                        className="inline-flex h-6 w-6 items-center justify-center rounded border border-blue-500/40 bg-blue-500/10 text-blue-600 dark:text-blue-400 hover:bg-blue-500/20 cursor-pointer transition-colors"
                    >
                        <Eye size={12} />
                    </button>
                    <button
                        type="button"
                        aria-label={t("overlayEffectsEdit")}
                        title={t("overlayEffectsEdit")}
                        onClick={onEdit}
                        className="inline-flex h-6 w-6 items-center justify-center rounded border border-accent/50 bg-accent/15 text-foreground hover:bg-accent/25 cursor-pointer transition-colors"
                    >
                        <Code2 size={12} />
                    </button>
                    <button
                        type="button"
                        aria-label={t("overlayEffectsDownloadYaml")}
                        title={t("overlayEffectsDownloadYaml")}
                        onClick={onDownload}
                        className="inline-flex h-6 w-6 items-center justify-center rounded border border-(--border-color) bg-foreground/5 text-foreground/75 hover:bg-foreground/10 cursor-pointer transition-colors"
                    >
                        <Download size={12} />
                    </button>
                    <button
                        type="button"
                        aria-label={t("overlayEffectsDelete")}
                        title={t("overlayEffectsDelete")}
                        disabled={isUpdating}
                        onClick={onDelete}
                        className="inline-flex h-6 w-6 items-center justify-center rounded border border-(--border-color) bg-foreground/5 text-foreground/70 hover:border-red-500/60 hover:text-red-500 cursor-pointer transition-colors disabled:opacity-40"
                    >
                        <Trash2 size={12} />
                    </button>
                    <ToggleSwitch
                        checked={item.enabled}
                        disabled={isUpdating}
                        onChange={onToggle}
                        label={name}
                    />
                </div>
            </div>
        </div>
    );
}
