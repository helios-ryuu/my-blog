import { stringify } from "yaml";
import { ACCENT_COLOR_PATTERN, DEFAULT_ACCENT_COLOR, DEFAULT_BANNER_CONFIG, type BannerConfig } from "@/config/site";
import type { OverlayEffectsStore } from "@/config/overlay-effects";
import {
    PRESETS_API_VERSION,
    PRESETS_KIND,
    SITE_SETTINGS_API_VERSION,
    SITE_SETTINGS_KIND,
    type ConfigurationPresetManifest,
    type ConfigurationPresetMetadata,
    type PresetOverlayEffectRef,
    type PresetOverlayEffectsSpec,
    type SiteSettingsYamlManifest,
    type SiteSettingsYamlSpec,
    type StoredConfigurationPreset,
} from "@/config/presets";
import { isSafeUrl, sanitizeBannerHtml } from "@/lib/sanitize-html";
import {
    addError,
    addWarning,
    createValidationContext,
    isPlainRecord,
    parseYamlDocument,
    readBoolean,
    readHexColor,
    readNumber,
    readString,
    type YamlValidationContext,
    type YamlValidationError,
    type YamlValidationWarning,
} from "@/lib/yaml-validation";

const MAX_CONFIG_YAML_BYTES = 64 * 1024;

function normalizeBannerComparisonShape(banner: BannerConfig): BannerConfig {
    const content = typeof banner.content === "object" && banner.content !== null
        ? {
            vi: sanitizeBannerHtml(banner.content.vi ?? ""),
            en: sanitizeBannerHtml(banner.content.en ?? ""),
        }
        : { vi: sanitizeBannerHtml(String(banner.content ?? "")), en: "" };

    const buttonText = typeof banner.buttonText === "object" && banner.buttonText !== null
        ? {
            vi: String(banner.buttonText.vi ?? "").trim().slice(0, 80),
            en: String(banner.buttonText.en ?? "").trim().slice(0, 80),
        }
        : { vi: String(banner.buttonText ?? "").trim().slice(0, 80), en: "" };

    const buttonBgColor = (banner.buttonBgColor || DEFAULT_BANNER_CONFIG.buttonBgColor).trim().toLowerCase();

    return {
        enabled: Boolean(banner.enabled),
        content,
        color1: (banner.color1 || DEFAULT_BANNER_CONFIG.color1).trim().toLowerCase(),
        color2: (banner.color2 || DEFAULT_BANNER_CONFIG.color2).trim().toLowerCase(),
        color3: (banner.color3 || DEFAULT_BANNER_CONFIG.color3).trim().toLowerCase(),
        height: Math.min(120, Math.max(24, Math.round(banner.height ?? DEFAULT_BANNER_CONFIG.height))),
        cooldownMinutes: Math.min(10080, Math.max(0, Math.round(banner.cooldownMinutes ?? DEFAULT_BANNER_CONFIG.cooldownMinutes))),
        hasButton: Boolean(banner.hasButton),
        buttonText,
        buttonLink: (banner.buttonLink ?? DEFAULT_BANNER_CONFIG.buttonLink).trim(),
        buttonBgColor,
        buttonTextColor: (banner.buttonTextColor || DEFAULT_BANNER_CONFIG.buttonTextColor).trim().toLowerCase(),
        buttonBorderColor: (banner.buttonBorderColor || buttonBgColor).trim().toLowerCase(),
        buttonOpacity: Math.min(100, Math.max(0, Math.round(banner.buttonOpacity ?? DEFAULT_BANNER_CONFIG.buttonOpacity ?? 100))),
    };
}

function validateBilingualText(
    ctx: YamlValidationContext,
    obj: Record<string, unknown>,
    key: string,
    path: string,
    fallback: { vi: string; en: string },
    options: { maxLength?: number; sanitizeHtml?: boolean } = {},
): { vi: string; en: string } {
    if (!(key in obj) || obj[key] === undefined) return fallback;
    const raw = obj[key];
    if (!isPlainRecord(raw)) {
        addError(ctx, path, "Must be an object with vi and en strings");
        return fallback;
    }

    const readLang = (lang: "vi" | "en", langFallback: string) => {
        if (!(lang in raw) || raw[lang] === undefined) return langFallback;
        if (typeof raw[lang] !== "string") {
            addError(ctx, `${path}.${lang}`, "Must be a string");
            return langFallback;
        }
        let val = raw[lang];
        if (options.sanitizeHtml) {
            val = sanitizeBannerHtml(val);
        } else {
            val = val.trim();
        }
        if (options.maxLength && val.length > options.maxLength) {
            addError(ctx, `${path}.${lang}`, `Must be ${options.maxLength} characters or fewer`);
            return langFallback;
        }
        return val;
    };

    return {
        vi: readLang("vi", fallback.vi),
        en: readLang("en", fallback.en),
    };
}

function validateSiteSettingsSpecRecord(
    ctx: YamlValidationContext,
    rawSpec: unknown,
    pathPrefix: string,
): SiteSettingsYamlSpec {
    const defaultResult: SiteSettingsYamlSpec = {
        accentColor: DEFAULT_ACCENT_COLOR,
        banner: normalizeBannerComparisonShape(DEFAULT_BANNER_CONFIG),
    };

    if (!isPlainRecord(rawSpec)) {
        addError(ctx, pathPrefix, `${pathPrefix} object is required`);
        return defaultResult;
    }

    const accentColor = readHexColor(
        ctx,
        rawSpec,
        "accentColor",
        `${pathPrefix}.accentColor`,
        ACCENT_COLOR_PATTERN,
        DEFAULT_ACCENT_COLOR,
    );

    const rawBanner = rawSpec.banner;
    if (rawBanner !== undefined && !isPlainRecord(rawBanner)) {
        addError(ctx, `${pathPrefix}.banner`, "Must be an object");
        return { accentColor, banner: defaultResult.banner };
    }

    const b = isPlainRecord(rawBanner) ? rawBanner : {};
    const bannerPath = `${pathPrefix}.banner`;

    const enabled = readBoolean(ctx, b, "enabled", `${bannerPath}.enabled`, DEFAULT_BANNER_CONFIG.enabled);
    const content = validateBilingualText(
        ctx,
        b,
        "content",
        `${bannerPath}.content`,
        DEFAULT_BANNER_CONFIG.content,
        { sanitizeHtml: true },
    );
    const color1 = readHexColor(ctx, b, "color1", `${bannerPath}.color1`, ACCENT_COLOR_PATTERN, DEFAULT_BANNER_CONFIG.color1);
    const color2 = readHexColor(ctx, b, "color2", `${bannerPath}.color2`, ACCENT_COLOR_PATTERN, DEFAULT_BANNER_CONFIG.color2);
    const color3 = readHexColor(ctx, b, "color3", `${bannerPath}.color3`, ACCENT_COLOR_PATTERN, DEFAULT_BANNER_CONFIG.color3);
    const height = readNumber(ctx, b, "height", `${bannerPath}.height`, 24, 120, DEFAULT_BANNER_CONFIG.height, true);
    const cooldownMinutes = readNumber(ctx, b, "cooldownMinutes", `${bannerPath}.cooldownMinutes`, 0, 10080, DEFAULT_BANNER_CONFIG.cooldownMinutes, true);
    const hasButton = readBoolean(ctx, b, "hasButton", `${bannerPath}.hasButton`, DEFAULT_BANNER_CONFIG.hasButton);
    const buttonText = validateBilingualText(
        ctx,
        b,
        "buttonText",
        `${bannerPath}.buttonText`,
        DEFAULT_BANNER_CONFIG.buttonText,
        { maxLength: 80 },
    );

    const rawButtonLink = typeof b.buttonLink === "string"
        ? b.buttonLink.trim()
        : b.buttonLink === undefined
            ? DEFAULT_BANNER_CONFIG.buttonLink
            : null;

    let buttonLink = DEFAULT_BANNER_CONFIG.buttonLink;
    if (rawButtonLink === null) {
        addError(ctx, `${bannerPath}.buttonLink`, "Must be a string URL");
    } else if (hasButton && !isSafeUrl(rawButtonLink, { allowRelative: true })) {
        addError(ctx, `${bannerPath}.buttonLink`, "Must be a safe http/https URL or relative path starting with /");
    } else if (rawButtonLink && !isSafeUrl(rawButtonLink, { allowRelative: true })) {
        addWarning(ctx, `${bannerPath}.buttonLink`, "Unsafe buttonLink ignored while hasButton is false");
    } else {
        buttonLink = rawButtonLink;
    }

    const buttonBgColor = readHexColor(ctx, b, "buttonBgColor", `${bannerPath}.buttonBgColor`, ACCENT_COLOR_PATTERN, DEFAULT_BANNER_CONFIG.buttonBgColor);
    const buttonTextColor = readHexColor(ctx, b, "buttonTextColor", `${bannerPath}.buttonTextColor`, ACCENT_COLOR_PATTERN, DEFAULT_BANNER_CONFIG.buttonTextColor);
    const buttonBorderColor = b.buttonBorderColor !== undefined
        ? readHexColor(ctx, b, "buttonBorderColor", `${bannerPath}.buttonBorderColor`, ACCENT_COLOR_PATTERN, buttonBgColor)
        : buttonBgColor;
    const buttonOpacity = readNumber(ctx, b, "buttonOpacity", `${bannerPath}.buttonOpacity`, 0, 100, DEFAULT_BANNER_CONFIG.buttonOpacity ?? 100, true);

    return {
        accentColor,
        banner: {
            enabled,
            content,
            color1,
            color2,
            color3,
            height,
            cooldownMinutes,
            hasButton,
            buttonText,
            buttonLink,
            buttonBgColor,
            buttonTextColor,
            buttonBorderColor,
            buttonOpacity,
        },
    };
}

export type ValidateSiteSettingsYamlResult =
    | { ok: true; manifest: SiteSettingsYamlManifest; spec: SiteSettingsYamlSpec; yaml: string; warnings: YamlValidationWarning[] }
    | { ok: false; errors: YamlValidationError[]; warnings: YamlValidationWarning[] };

export function validateSiteSettingsYaml(rawYaml: string): ValidateSiteSettingsYamlResult {
    const docResult = parseYamlDocument(rawYaml, MAX_CONFIG_YAML_BYTES);
    if (!docResult.ok) {
        return { ok: false, errors: docResult.errors, warnings: [] };
    }

    const parsed = docResult.root;
    const ctx = createValidationContext();

    if (parsed.apiVersion !== SITE_SETTINGS_API_VERSION) {
        addError(ctx, "apiVersion", `apiVersion must be "${SITE_SETTINGS_API_VERSION}"`);
    }
    if (parsed.kind !== SITE_SETTINGS_KIND) {
        addError(ctx, "kind", `kind must be "${SITE_SETTINGS_KIND}"`);
    }

    const spec = validateSiteSettingsSpecRecord(ctx, parsed.spec, "spec");
    if (ctx.errors.length > 0) {
        return { ok: false, errors: ctx.errors, warnings: ctx.warnings };
    }

    return {
        ok: true,
        manifest: {
            apiVersion: SITE_SETTINGS_API_VERSION,
            kind: SITE_SETTINGS_KIND,
            spec,
        },
        spec,
        yaml: rawYaml,
        warnings: ctx.warnings,
    };
}

export function serializeSiteSettingsYaml(spec: SiteSettingsYamlSpec): string {
    const manifest: SiteSettingsYamlManifest = {
        apiVersion: SITE_SETTINGS_API_VERSION,
        kind: SITE_SETTINGS_KIND,
        spec: {
            accentColor: spec.accentColor.toLowerCase(),
            banner: normalizeBannerComparisonShape(spec.banner),
        },
    };
    return stringify(manifest, { indent: 2, lineWidth: 120 });
}

function validatePresetMetadata(
    ctx: YamlValidationContext,
    rawMetadata: unknown,
    existingPresetNames: readonly string[],
): ConfigurationPresetMetadata {
    if (!isPlainRecord(rawMetadata)) {
        addError(ctx, "metadata", "metadata object is required");
        return { name: "", labels: {} };
    }

    const name = readString(ctx, rawMetadata, "name", "metadata.name", "", { maxLength: 80 });
    if (name) {
        const lower = name.toLowerCase();
        if (existingPresetNames.some((existing) => existing.trim().toLowerCase() === lower)) {
            addError(ctx, "metadata.name", `Preset name "${name}" already exists`);
        }
    }

    let description: string | undefined;
    if (rawMetadata.description !== undefined) {
        description = readString(ctx, rawMetadata, "description", "metadata.description", "", {
            maxLength: 240,
            allowEmpty: true,
        });
        if (!description) description = undefined;
    }

    const labels: Record<string, string> = {};
    if (rawMetadata.labels !== undefined) {
        if (!isPlainRecord(rawMetadata.labels)) {
            addError(ctx, "metadata.labels", "metadata.labels must be a key-value map");
        } else {
            const entries = Object.entries(rawMetadata.labels).slice(0, 20);
            for (const [rawKey, rawVal] of entries) {
                const key = rawKey.trim();
                if (!key || key.length > 40) {
                    addError(ctx, `metadata.labels.${rawKey}`, "Label key must be 1 to 40 characters");
                    continue;
                }
                if (typeof rawVal !== "string" && typeof rawVal !== "number" && typeof rawVal !== "boolean") {
                    addError(ctx, `metadata.labels.${key}`, "Label value must be a string, number, or boolean");
                    continue;
                }
                const strVal = String(rawVal).trim();
                if (!strVal || strVal.length > 60) {
                    addError(ctx, `metadata.labels.${key}`, "Label value must be 1 to 60 characters");
                    continue;
                }
                labels[key] = strVal;
            }
        }
    }

    return { name, ...(description ? { description } : {}), labels };
}

function validatePresetOverlayEffects(
    ctx: YamlValidationContext,
    rawOverlay: unknown,
    existingOverlayNames?: readonly string[],
): PresetOverlayEffectsSpec {
    if (rawOverlay === undefined) {
        return { enabled: false, effects: [] };
    }
    if (!isPlainRecord(rawOverlay)) {
        addError(ctx, "spec.overlayEffects", "spec.overlayEffects must be an object");
        return { enabled: false, effects: [] };
    }

    const enabled = readBoolean(ctx, rawOverlay, "enabled", "spec.overlayEffects.enabled", false);
    const effects: PresetOverlayEffectRef[] = [];

    if (rawOverlay.effects !== undefined) {
        if (!Array.isArray(rawOverlay.effects)) {
            addError(ctx, "spec.overlayEffects.effects", "Must be an array of { name, enabled, zIndex? }");
            return { enabled, effects: [] };
        }
        if (rawOverlay.effects.length > 100) {
            addError(ctx, "spec.overlayEffects.effects", "Supports at most 100 effect entries");
            return { enabled, effects: [] };
        }

        const seenNames = new Set<string>();
        const knownSet = existingOverlayNames
            ? new Set(existingOverlayNames.map((n) => n.trim().toLowerCase()))
            : null;

        for (let i = 0; i < rawOverlay.effects.length; i++) {
            const rawEntry = rawOverlay.effects[i];
            const itemPath = `spec.overlayEffects.effects[${i}]`;
            if (!isPlainRecord(rawEntry)) {
                addError(ctx, itemPath, "Must be an object with { name, enabled, zIndex? }");
                continue;
            }
            const name = readString(ctx, rawEntry, "name", `${itemPath}.name`, "", { maxLength: 80 });
            if (!name) continue;

            const lower = name.toLowerCase();
            if (seenNames.has(lower)) {
                addError(ctx, `${itemPath}.name`, `Duplicate effect name "${name}" in preset`);
                continue;
            }
            seenNames.add(lower);

            const itemEnabled = readBoolean(ctx, rawEntry, "enabled", `${itemPath}.enabled`, true);
            const zIndex = rawEntry.zIndex !== undefined
                ? readNumber(ctx, rawEntry, "zIndex", `${itemPath}.zIndex`, 0, 100, 10, true)
                : undefined;

            if (knownSet && !knownSet.has(lower)) {
                addWarning(
                    ctx,
                    `${itemPath}.name`,
                    `Overlay effect "${name}" was not found locally and will be skipped when applying`,
                );
            }

            effects.push({
                name,
                enabled: itemEnabled,
                ...(zIndex !== undefined ? { zIndex } : {}),
            });
        }
    }

    return { enabled, effects };
}

export type ValidateConfigurationPresetYamlResult =
    | { ok: true; manifest: ConfigurationPresetManifest; yaml: string; warnings: YamlValidationWarning[] }
    | { ok: false; errors: YamlValidationError[]; warnings: YamlValidationWarning[] };

export function validateConfigurationPresetYaml(
    rawYaml: string,
    options: { existingPresetNames?: readonly string[]; existingOverlayNames?: readonly string[] } = {},
): ValidateConfigurationPresetYamlResult {
    const docResult = parseYamlDocument(rawYaml, MAX_CONFIG_YAML_BYTES);
    if (!docResult.ok) {
        return { ok: false, errors: docResult.errors, warnings: [] };
    }

    const parsed = docResult.root;
    const ctx = createValidationContext();

    if (parsed.apiVersion !== PRESETS_API_VERSION) {
        addError(ctx, "apiVersion", `apiVersion must be "${PRESETS_API_VERSION}"`);
    }
    if (parsed.kind !== PRESETS_KIND) {
        addError(ctx, "kind", `kind must be "${PRESETS_KIND}"`);
    }

    const metadata = validatePresetMetadata(ctx, parsed.metadata, options.existingPresetNames ?? []);

    if (!isPlainRecord(parsed.spec)) {
        addError(ctx, "spec", "spec object is required");
        return { ok: false, errors: ctx.errors, warnings: ctx.warnings };
    }

    const siteSettings = validateSiteSettingsSpecRecord(ctx, parsed.spec.siteSettings, "spec.siteSettings");
    const overlayEffects = validatePresetOverlayEffects(
        ctx,
        parsed.spec.overlayEffects,
        options.existingOverlayNames,
    );

    if (ctx.errors.length > 0) {
        return { ok: false, errors: ctx.errors, warnings: ctx.warnings };
    }

    return {
        ok: true,
        manifest: {
            apiVersion: PRESETS_API_VERSION,
            kind: PRESETS_KIND,
            metadata,
            spec: {
                siteSettings,
                overlayEffects,
            },
        },
        yaml: rawYaml,
        warnings: ctx.warnings,
    };
}

function serializeConfigurationPresetYaml(manifest: ConfigurationPresetManifest): string {
    return stringify(manifest, { indent: 2, lineWidth: 120 });
}

export function buildPresetYamlFromCurrentState(
    name: string,
    current: {
        accentColor: string;
        bannerConfig: BannerConfig;
        overlayStore: OverlayEffectsStore;
    },
    description?: string,
): string {
    const manifest: ConfigurationPresetManifest = {
        apiVersion: PRESETS_API_VERSION,
        kind: PRESETS_KIND,
        metadata: {
            name: name.trim() || "my-preset",
            ...(description?.trim() ? { description: description.trim() } : {}),
            labels: {},
        },
        spec: {
            siteSettings: {
                accentColor: current.accentColor.toLowerCase(),
                banner: normalizeBannerComparisonShape(current.bannerConfig),
            },
            overlayEffects: {
                enabled: current.overlayStore.enabled,
                effects: current.overlayStore.items.map((item) => ({
                    name: item.manifest.metadata.name,
                    enabled: item.enabled,
                    zIndex: item.manifest.spec.zIndex,
                })),
            },
        },
    };
    return serializeConfigurationPresetYaml(manifest);
}

/**
 * Checks whether a saved preset matches the live Site Settings & Overlay Effects state.
 * Any subsequent manual modification immediately clears the "Current" match.
 */
export function isPresetCurrentlyActive(
    preset: StoredConfigurationPreset,
    current: {
        accentColor: string;
        bannerConfig: BannerConfig;
        overlayStore: OverlayEffectsStore;
    },
): boolean {
    const targetSettings = preset.manifest.spec.siteSettings;
    if (targetSettings.accentColor.toLowerCase() !== current.accentColor.trim().toLowerCase()) {
        return false;
    }

    const leftBanner = normalizeBannerComparisonShape(targetSettings.banner);
    const rightBanner = normalizeBannerComparisonShape(current.bannerConfig);
    if (JSON.stringify(leftBanner) !== JSON.stringify(rightBanner)) {
        return false;
    }

    const targetOverlay = preset.manifest.spec.overlayEffects;
    if (Boolean(targetOverlay.enabled) !== Boolean(current.overlayStore.enabled)) {
        return false;
    }

    const liveByName = new Map(
        current.overlayStore.items.map((item) => [item.manifest.metadata.name.trim().toLowerCase(), item]),
    );
    const referencedNames = new Set<string>();

    for (const ref of targetOverlay.effects) {
        const lower = ref.name.trim().toLowerCase();
        referencedNames.add(lower);
        const liveItem = liveByName.get(lower);

        if (!liveItem) {
            if (ref.enabled) return false;
            continue;
        }
        if (Boolean(liveItem.enabled) !== Boolean(ref.enabled)) {
            return false;
        }
        if (ref.zIndex !== undefined && liveItem.manifest.spec.zIndex !== ref.zIndex) {
            return false;
        }
    }

    for (const item of current.overlayStore.items) {
        const lower = item.manifest.metadata.name.trim().toLowerCase();
        if (!referencedNames.has(lower) && item.enabled) {
            return false;
        }
    }

    return true;
}
