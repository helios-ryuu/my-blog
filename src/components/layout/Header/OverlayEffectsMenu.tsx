"use client";

import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Check, RotateCcw, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { useOverlayEffects } from "@/contexts/OverlayEffectsContext";
import { useMounted } from "@/hooks";

export default function OverlayEffectsMenu() {
    const mounted = useMounted();
    const t = useTranslations("overlayEffects");
    const {
        config,
        prefersReducedMotion,
        adminEnabledItems,
        effectiveMasterEnabled,
        activeItems,
        hasVisitorOverrides,
        isItemEnabledForVisitor,
        setVisitorMaster,
        toggleVisitorItem,
        resetVisitorPrefs,
    } = useOverlayEffects();

    if (!mounted || !config.enabled || !config.global.visitorControls || adminEnabledItems.length === 0) {
        return null;
    }

    const isRunning = activeItems.length > 0;

    return (
        <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
                <button
                    type="button"
                    aria-label={t("menuTitle")}
                    title={t("menuTitle")}
                    className={`flex-none inline-flex items-center justify-center h-8 w-8 rounded-md cursor-pointer hover:bg-background-hover transition-colors ${
                        isRunning ? "text-accent" : "text-(--foreground-dim) hover:text-foreground"
                    }`}
                >
                    <Sparkles
                        className="h-4 w-4"
                        strokeWidth={2.25}
                        fill={isRunning ? "currentColor" : "none"}
                    />
                </button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
                <DropdownMenu.Content
                    align="end"
                    sideOffset={6}
                    className="z-[120] min-w-[220px] rounded-md border border-(--border-color) bg-background shadow-lg p-1.5"
                >
                    <DropdownMenu.Label className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-foreground/50">
                        {t("menuTitle")}
                    </DropdownMenu.Label>

                    <DropdownMenu.Item
                        onSelect={(event) => {
                            event.preventDefault();
                            setVisitorMaster(!effectiveMasterEnabled);
                        }}
                        className="flex items-center justify-between gap-3 px-2.5 py-1.5 text-xs font-medium rounded cursor-pointer outline-none text-foreground hover:bg-foreground/5 data-[highlighted]:bg-foreground/5"
                    >
                        <span>{effectiveMasterEnabled ? t("allEffectsOn") : t("allEffectsOff")}</span>
                        <span
                            className={`inline-flex h-4 w-7 shrink-0 items-center rounded-full border transition-colors ${
                                effectiveMasterEnabled
                                    ? "border-accent bg-accent"
                                    : "border-(--border-color) bg-foreground/15"
                            }`}
                        >
                            <span
                                className={`inline-block h-2.5 w-2.5 rounded-full bg-white transition-transform ${
                                    effectiveMasterEnabled ? "translate-x-[13px]" : "translate-x-[2px]"
                                }`}
                            />
                        </span>
                    </DropdownMenu.Item>

                    {prefersReducedMotion && !effectiveMasterEnabled && (
                        <div className="px-2.5 py-1 text-[11px] leading-snug text-foreground/50">
                            {t("reducedMotionHint")}
                        </div>
                    )}

                    <DropdownMenu.Separator className="my-1 h-px bg-(--border-color)/70" />

                    {adminEnabledItems.map((item) => {
                        const enabled = isItemEnabledForVisitor(item.id);
                        return (
                            <DropdownMenu.Item
                                key={item.id}
                                onSelect={(event) => {
                                    event.preventDefault();
                                    toggleVisitorItem(item.id);
                                }}
                                className={`flex items-center justify-between gap-2 px-2.5 py-1.5 text-sm rounded cursor-pointer outline-none data-[highlighted]:bg-foreground/5 ${
                                    enabled
                                        ? "text-accent"
                                        : "text-foreground/70 hover:bg-foreground/5 hover:text-foreground"
                                }`}
                            >
                                <span className="truncate text-xs">{item.manifest.metadata.name}</span>
                                {enabled && <Check size={14} className="shrink-0" />}
                            </DropdownMenu.Item>
                        );
                    })}

                    {hasVisitorOverrides && (
                        <>
                            <DropdownMenu.Separator className="my-1 h-px bg-(--border-color)/70" />
                            <DropdownMenu.Item
                                onSelect={() => resetVisitorPrefs()}
                                className="flex items-center gap-2 px-2.5 py-1.5 text-xs rounded cursor-pointer outline-none text-foreground/65 hover:text-foreground hover:bg-foreground/5 data-[highlighted]:bg-foreground/5"
                            >
                                <RotateCcw size={12} />
                                <span>{t("resetDefaults")}</span>
                            </DropdownMenu.Item>
                        </>
                    )}
                </DropdownMenu.Content>
            </DropdownMenu.Portal>
        </DropdownMenu.Root>
    );
}
