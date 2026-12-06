import { randomUUID } from "node:crypto";
import { unstable_cache, revalidateTag, revalidatePath } from "next/cache";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabasePublicClient, hasSupabasePublicConfig } from "@/lib/supabase/public";
import { ACCENT_COLOR_PATTERN, DEFAULT_ACCENT_COLOR, BannerConfig, DEFAULT_BANNER_CONFIG } from "@/config/site";
import { DEFAULT_DOCS_CONFIG, type DocsConfig, type DocItem } from "@/data/docs-content";
import {
    DEFAULT_OVERLAY_EFFECTS_STORE,
    DEFAULT_OVERLAY_GLOBAL_CONFIG,
    toPublicOverlayEffectsConfig,
    type OverlayEffectsPublicConfig,
    type OverlayEffectsStore,
    type StoredOverlayEffectItem,
} from "@/config/overlay-effects";
import { patchManifestZIndex, validateOverlayEffectManifestYaml } from "@/lib/overlay-effects-yaml";
import {
    DEFAULT_CONFIGURATION_PRESETS_STORE,
    type ConfigurationPresetsStore,
    type StoredConfigurationPreset,
} from "@/config/presets";
import { validateConfigurationPresetYaml } from "@/lib/presets-yaml";
import { HttpError } from "@/lib/api-helpers";
import { isSafeUrl, sanitizeBannerHtml } from "@/lib/sanitize-html";

function normalizeAccentColor(value: unknown): string {
    return typeof value === "string" && ACCENT_COLOR_PATTERN.test(value)
        ? value.toLowerCase()
        : DEFAULT_ACCENT_COLOR;
}

const getCachedAccentColor = unstable_cache(
    async () => {
        if (!hasSupabasePublicConfig()) {
            return DEFAULT_ACCENT_COLOR;
        }
        try {
            const supabase = createSupabasePublicClient();
            const { data, error } = await supabase
                .from("site_settings")
                .select("value")
                .eq("key", "accent_color")
                .maybeSingle();
            if (error) throw new Error(error.message);
            return normalizeAccentColor((data as { value?: unknown } | null)?.value);
        } catch (error) {
            console.error("Unable to load accent color:", error);
            return DEFAULT_ACCENT_COLOR;
        }
    },
    ["site-accent-color"],
    { revalidate: 3600, tags: ["site-settings"] },
);

export async function getAccentColor(): Promise<string> {
    return getCachedAccentColor();
}

const getCachedBannerConfig = unstable_cache(
    async (): Promise<BannerConfig> => {
        if (!hasSupabasePublicConfig()) return DEFAULT_BANNER_CONFIG;
        try {
            const supabase = createSupabasePublicClient();
            const { data, error } = await supabase
                .from("site_settings")
                .select("value")
                .eq("key", "banner_config")
                .maybeSingle();
            if (error) throw new Error(error.message);
            if (data?.value) {
                try {
                    const parsed = typeof data.value === "string" ? JSON.parse(data.value) : data.value;
                    return { ...DEFAULT_BANNER_CONFIG, ...parsed };
                } catch {
                    return DEFAULT_BANNER_CONFIG;
                }
            }
            return DEFAULT_BANNER_CONFIG;
        } catch (error) {
            console.error("Unable to load banner config:", error);
            return DEFAULT_BANNER_CONFIG;
        }
    },
    ["site-banner-config"],
    { revalidate: 3600, tags: ["site-settings"] },
);

export async function getBannerConfig(): Promise<BannerConfig> {
    return getCachedBannerConfig();
}

function validateHexColorField(value: unknown, fieldName: string): string {
    if (typeof value !== "string" || !ACCENT_COLOR_PATTERN.test(value.trim())) {
        throw new HttpError(400, `${fieldName} must be a six-digit hex color`);
    }
    return value.trim().toLowerCase();
}

function clampFiniteInt(value: unknown, fallback: number, min: number, max: number): number {
    if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
    return Math.min(max, Math.max(min, Math.round(value)));
}

function buildSanitizedBannerConfig(value: Partial<BannerConfig>, currentConfig: BannerConfig): BannerConfig {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw new HttpError(400, "Invalid banner configuration");
    }

    const rawContent = value.content;
    const contentVi = typeof rawContent === "object" && rawContent !== null && typeof rawContent.vi === "string"
        ? sanitizeBannerHtml(rawContent.vi)
        : sanitizeBannerHtml(currentConfig.content.vi);
    const contentEn = typeof rawContent === "object" && rawContent !== null && typeof rawContent.en === "string"
        ? sanitizeBannerHtml(rawContent.en)
        : sanitizeBannerHtml(currentConfig.content.en);

    const rawButtonText = value.buttonText;
    const buttonTextVi = typeof rawButtonText === "object" && rawButtonText !== null && typeof rawButtonText.vi === "string"
        ? rawButtonText.vi.trim().slice(0, 80)
        : currentConfig.buttonText.vi;
    const buttonTextEn = typeof rawButtonText === "object" && rawButtonText !== null && typeof rawButtonText.en === "string"
        ? rawButtonText.en.trim().slice(0, 80)
        : currentConfig.buttonText.en;

    const hasButton = typeof value.hasButton === "boolean" ? value.hasButton : currentConfig.hasButton;
    const buttonLink = typeof value.buttonLink === "string" ? value.buttonLink.trim() : currentConfig.buttonLink;
    if (hasButton && !isSafeUrl(buttonLink, { allowRelative: true })) {
        throw new HttpError(400, "Banner buttonLink must be a safe http/https URL or relative path");
    }

    return {
        enabled: typeof value.enabled === "boolean" ? value.enabled : currentConfig.enabled,
        content: { vi: contentVi, en: contentEn },
        color1: value.color1 !== undefined ? validateHexColorField(value.color1, "color1") : currentConfig.color1,
        color2: value.color2 !== undefined ? validateHexColorField(value.color2, "color2") : currentConfig.color2,
        color3: value.color3 !== undefined ? validateHexColorField(value.color3, "color3") : currentConfig.color3,
        height: clampFiniteInt(value.height, currentConfig.height, 24, 120),
        cooldownMinutes: clampFiniteInt(value.cooldownMinutes, currentConfig.cooldownMinutes, 0, 10080),
        hasButton,
        buttonText: { vi: buttonTextVi, en: buttonTextEn },
        buttonLink: isSafeUrl(buttonLink, { allowRelative: true }) ? buttonLink : currentConfig.buttonLink,
        buttonBgColor: value.buttonBgColor !== undefined ? validateHexColorField(value.buttonBgColor, "buttonBgColor") : currentConfig.buttonBgColor,
        buttonTextColor: value.buttonTextColor !== undefined ? validateHexColorField(value.buttonTextColor, "buttonTextColor") : currentConfig.buttonTextColor,
        buttonBorderColor: value.buttonBorderColor !== undefined ? validateHexColorField(value.buttonBorderColor, "buttonBorderColor") : currentConfig.buttonBorderColor,
        buttonOpacity: clampFiniteInt(value.buttonOpacity, currentConfig.buttonOpacity ?? 100, 0, 100),
    };
}

/**
 * Validates and persists accent_color and optional banner_config in one batched upsert.
 */
export async function updateSiteSettings(input: {
    accentColor: unknown;
    bannerConfig?: Partial<BannerConfig> | null;
}): Promise<{ accentColor: string; bannerConfig: BannerConfig }> {
    if (typeof input.accentColor !== "string" || !ACCENT_COLOR_PATTERN.test(input.accentColor)) {
        throw new HttpError(400, "Accent color must be a six-digit hex color");
    }

    const accentColor = input.accentColor.toLowerCase();
    const currentBannerConfig = await getBannerConfig();
    const hasBannerUpdate = input.bannerConfig != null;
    const nextBannerConfig = hasBannerUpdate
        ? buildSanitizedBannerConfig(input.bannerConfig!, currentBannerConfig)
        : currentBannerConfig;

    const updatedAt = new Date().toISOString();
    const rows: Array<{ key: string; value: unknown; is_public: boolean; updated_at: string }> = [
        {
            key: "accent_color",
            value: accentColor,
            is_public: true,
            updated_at: updatedAt,
        },
    ];
    if (hasBannerUpdate) {
        rows.push({
            key: "banner_config",
            value: nextBannerConfig,
            is_public: true,
            updated_at: updatedAt,
        });
    }

    const supabase = createSupabaseAdminClient();
    const { error } = await supabase.from("site_settings").upsert(rows);
    if (error) throw new Error(error.message);

    revalidateTag("site-settings", "max");
    revalidatePath("/", "layout");
    return { accentColor, bannerConfig: nextBannerConfig };
}

function normalizeDocsConfig(raw: unknown): DocsConfig {
    if (!raw) return DEFAULT_DOCS_CONFIG;
    try {
        const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
        if (parsed && typeof parsed === "object" && Array.isArray((parsed as { items?: unknown }).items)) {
            const validItems = (parsed as { items: unknown[] }).items
                .filter((item): item is DocItem => Boolean(
                    item &&
                    typeof item === "object" &&
                    typeof (item as DocItem).slug === "string" &&
                    typeof (item as DocItem).title === "string" &&
                    typeof (item as DocItem).content === "string",
                ))
                .map((item) => ({
                    id: item.id || item.slug,
                    slug: item.slug.trim(),
                    title: item.title.trim(),
                    description: typeof item.description === "string" ? item.description.trim() : "",
                    content: item.content,
                    updatedAt: item.updatedAt || new Date().toISOString(),
                }));
            const rawDismissed = (parsed as { dismissedDefaultSlugs?: unknown }).dismissedDefaultSlugs;
            const dismissedDefaultSlugs = Array.isArray(rawDismissed)
                ? rawDismissed.filter((s): s is string => typeof s === "string")
                : [];
            const dismissedSet = new Set(dismissedDefaultSlugs);
            const presentSlugs = new Set(validItems.map((i) => i.slug));
            const mergedDefaults = DEFAULT_DOCS_CONFIG.items.filter(
                (def) => !presentSlugs.has(def.slug) && !dismissedSet.has(def.slug),
            );
            const upgradedItems = validItems.map((item) => {
                if (item.slug === "overlay-effects" && item.updatedAt <= "2026-12-05T00:00:00.000Z") {
                    const latestDefault = DEFAULT_DOCS_CONFIG.items.find((d) => d.slug === "overlay-effects");
                    if (latestDefault) return latestDefault;
                }
                return item;
            });
            const combined = [...upgradedItems, ...mergedDefaults];
            if (combined.length > 0) {
                return dismissedDefaultSlugs.length > 0
                    ? { items: combined, dismissedDefaultSlugs }
                    : { items: combined };
            }
        }
    } catch {
        // Fallback to default docs config
    }
    return DEFAULT_DOCS_CONFIG;
}

const getCachedDocsConfig = unstable_cache(
    async (): Promise<DocsConfig> => {
        if (!hasSupabasePublicConfig()) return DEFAULT_DOCS_CONFIG;
        try {
            const supabase = createSupabasePublicClient();
            const { data, error } = await supabase
                .from("site_settings")
                .select("value")
                .eq("key", "docs_config")
                .maybeSingle();
            if (error) throw new Error(error.message);
            if (data?.value) {
                return normalizeDocsConfig(data.value);
            }
            return DEFAULT_DOCS_CONFIG;
        } catch (error) {
            console.error("Unable to load docs config:", error);
            return DEFAULT_DOCS_CONFIG;
        }
    },
    ["site-docs-config"],
    { revalidate: 3600, tags: ["site-settings", "site-docs"] },
);

export async function getDocsConfig(): Promise<DocsConfig> {
    return getCachedDocsConfig();
}

export async function updateDocsConfig(input: unknown): Promise<DocsConfig> {
    if (!input || typeof input !== "object" || !Array.isArray((input as { items?: unknown }).items)) {
        throw new HttpError(400, "Invalid documentation configuration");
    }
    const rawItems = (input as { items: unknown[] }).items;
    if (rawItems.length === 0) {
        throw new HttpError(400, "Documentation must contain at least one section");
    }

    const seenSlugs = new Set<string>();
    const items: DocItem[] = rawItems.map((raw, index) => {
        if (!raw || typeof raw !== "object") {
            throw new HttpError(400, `Invalid documentation item at index ${index}`);
        }
        const item = raw as Partial<DocItem>;
        const title = typeof item.title === "string" ? item.title.trim() : "";
        const slug = typeof item.slug === "string" ? item.slug.trim() : "";
        const description = typeof item.description === "string" ? item.description.trim() : "";
        const content = typeof item.content === "string" ? item.content : "";

        if (!title) throw new HttpError(400, "Documentation title is required");
        if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
            throw new HttpError(400, `Invalid documentation slug: ${slug || "(empty)"}`);
        }
        if (seenSlugs.has(slug)) {
            throw new HttpError(400, `Duplicate documentation slug: ${slug}`);
        }
        seenSlugs.add(slug);
        if (!content.trim()) throw new HttpError(400, `Documentation content is required for "${title}"`);

        return {
            id: item.id || slug,
            slug,
            title,
            description,
            content,
            updatedAt: new Date().toISOString(),
        };
    });

    const dismissedDefaultSlugs = DEFAULT_DOCS_CONFIG.items
        .map((def) => def.slug)
        .filter((slug) => !seenSlugs.has(slug));
    const newConfig: DocsConfig = dismissedDefaultSlugs.length > 0
        ? { items, dismissedDefaultSlugs }
        : { items };
    const supabase = createSupabaseAdminClient();
    const { error } = await supabase.from("site_settings").upsert({
        key: "docs_config",
        value: newConfig,
        is_public: true,
        updated_at: new Date().toISOString(),
    });

    if (error) throw new Error(error.message);
    revalidateTag("site-settings", "max");
    revalidateTag("site-docs", "max");
    revalidatePath("/docs");
    return newConfig;
}

function normalizeOverlayEffectsStore(raw: unknown): OverlayEffectsStore {
    if (!raw) return DEFAULT_OVERLAY_EFFECTS_STORE;

    try {
        const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
            return DEFAULT_OVERLAY_EFFECTS_STORE;
        }
        const record = parsed as Partial<OverlayEffectsStore>;
        if (record.version !== 2 || !Array.isArray(record.items)) {
            return DEFAULT_OVERLAY_EFFECTS_STORE;
        }

        const seenIds = new Set<string>();
        const seenNames: string[] = [];
        const items: StoredOverlayEffectItem[] = [];

        for (const rawItem of record.items) {
            if (!rawItem || typeof rawItem !== "object" || typeof rawItem.id !== "string" || typeof rawItem.yaml !== "string") {
                continue;
            }
            const id = rawItem.id.trim();
            if (!id || seenIds.has(id)) continue;

            const validated = validateOverlayEffectManifestYaml(rawItem.yaml, { existingNames: seenNames });
            if (!validated.ok) continue;

            seenIds.add(id);
            seenNames.push(validated.manifest.metadata.name);
            items.push({
                id,
                enabled: typeof rawItem.enabled === "boolean" ? rawItem.enabled : true,
                yaml: validated.yaml,
                manifest: validated.manifest,
                updatedAt: typeof rawItem.updatedAt === "string" ? rawItem.updatedAt : new Date().toISOString(),
            });
        }

        return {
            version: 2,
            enabled: typeof record.enabled === "boolean" ? record.enabled : false,
            mediaRevision: typeof record.mediaRevision === "number" && Number.isFinite(record.mediaRevision)
                ? record.mediaRevision
                : 0,
            global: {
                respectReducedMotion: typeof record.global?.respectReducedMotion === "boolean"
                    ? record.global.respectReducedMotion
                    : DEFAULT_OVERLAY_GLOBAL_CONFIG.respectReducedMotion,
                pauseWhenHidden: typeof record.global?.pauseWhenHidden === "boolean"
                    ? record.global.pauseWhenHidden
                    : DEFAULT_OVERLAY_GLOBAL_CONFIG.pauseWhenHidden,
                visitorControls: typeof record.global?.visitorControls === "boolean"
                    ? record.global.visitorControls
                    : DEFAULT_OVERLAY_GLOBAL_CONFIG.visitorControls,
                maxDpr: typeof record.global?.maxDpr === "number" && Number.isFinite(record.global.maxDpr)
                    ? record.global.maxDpr
                    : DEFAULT_OVERLAY_GLOBAL_CONFIG.maxDpr,
                mobileBreakpointPx: typeof record.global?.mobileBreakpointPx === "number" && Number.isFinite(record.global.mobileBreakpointPx)
                    ? record.global.mobileBreakpointPx
                    : DEFAULT_OVERLAY_GLOBAL_CONFIG.mobileBreakpointPx,
            },
            items,
        };
    } catch {
        return DEFAULT_OVERLAY_EFFECTS_STORE;
    }
}

const getCachedOverlayEffectsStore = unstable_cache(
    async (): Promise<OverlayEffectsStore> => {
        if (!hasSupabasePublicConfig()) return DEFAULT_OVERLAY_EFFECTS_STORE;
        try {
            const supabase = createSupabasePublicClient();
            const { data, error } = await supabase
                .from("site_settings")
                .select("value")
                .eq("key", "overlay_effects_config")
                .maybeSingle();
            if (error) throw new Error(error.message);
            if (data?.value) {
                return normalizeOverlayEffectsStore(data.value);
            }
            return DEFAULT_OVERLAY_EFFECTS_STORE;
        } catch (error) {
            console.error("Unable to load overlay effects store:", error);
            return DEFAULT_OVERLAY_EFFECTS_STORE;
        }
    },
    ["site-overlay-effects-store"],
    { revalidate: 3600, tags: ["site-settings"] },
);

export async function getOverlayEffectsStore(): Promise<OverlayEffectsStore> {
    return getCachedOverlayEffectsStore();
}

export async function getOverlayEffectsPublicConfig(): Promise<OverlayEffectsPublicConfig> {
    const store = await getCachedOverlayEffectsStore();
    return toPublicOverlayEffectsConfig(store);
}

async function persistOverlayEffectsStore(store: OverlayEffectsStore): Promise<OverlayEffectsStore> {
    const supabase = createSupabaseAdminClient();
    const { error } = await supabase.from("site_settings").upsert({
        key: "overlay_effects_config",
        value: store,
        is_public: true,
        updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
    revalidateTag("site-settings", "max");
    revalidatePath("/", "layout");
    return store;
}

export async function addOverlayEffectItem(rawYaml: unknown): Promise<{ store: OverlayEffectsStore; item: StoredOverlayEffectItem }> {
    if (typeof rawYaml !== "string") {
        throw new HttpError(400, "Overlay effect YAML must be a string");
    }

    const current = await getOverlayEffectsStore();
    const existingNames = current.items.map((item) => item.manifest.metadata.name);
    const validated = validateOverlayEffectManifestYaml(rawYaml, { existingNames });
    if (!validated.ok) {
        const first = validated.errors[0];
        const loc = first?.line ? ` (line ${first.line}${first.col ? `, col ${first.col}` : ""})` : "";
        throw new HttpError(400, `${first?.path || "yaml"}: ${first?.message || "Invalid YAML"}${loc}`);
    }

    const item: StoredOverlayEffectItem = {
        id: randomUUID(),
        enabled: true,
        yaml: validated.yaml,
        manifest: validated.manifest,
        updatedAt: new Date().toISOString(),
    };

    const nextStore: OverlayEffectsStore = {
        ...current,
        items: [...current.items, item],
    };

    await persistOverlayEffectsStore(nextStore);
    return { store: nextStore, item };
}

export async function updateOverlayEffectItem(id: string, rawYaml: unknown): Promise<{ store: OverlayEffectsStore; item: StoredOverlayEffectItem }> {
    if (typeof rawYaml !== "string") {
        throw new HttpError(400, "Overlay effect YAML must be a string");
    }

    const current = await getOverlayEffectsStore();
    const targetIdx = current.items.findIndex((item) => item.id === id);
    if (targetIdx === -1) {
        throw new HttpError(404, "Overlay effect not found");
    }

    const otherNames = current.items
        .filter((item) => item.id !== id)
        .map((item) => item.manifest.metadata.name);

    const validated = validateOverlayEffectManifestYaml(rawYaml, { existingNames: otherNames });
    if (!validated.ok) {
        const first = validated.errors[0];
        const loc = first?.line ? ` (line ${first.line}${first.col ? `, col ${first.col}` : ""})` : "";
        throw new HttpError(400, `${first?.path || "yaml"}: ${first?.message || "Invalid YAML"}${loc}`);
    }

    const existing = current.items[targetIdx];
    const updatedItem: StoredOverlayEffectItem = {
        ...existing,
        yaml: validated.yaml,
        manifest: validated.manifest,
        updatedAt: new Date().toISOString(),
    };

    const nextItems = [...current.items];
    nextItems[targetIdx] = updatedItem;

    const nextStore: OverlayEffectsStore = {
        ...current,
        items: nextItems,
    };

    await persistOverlayEffectsStore(nextStore);
    return { store: nextStore, item: updatedItem };
}

export async function toggleOverlayEffectsMaster(enabled: boolean): Promise<OverlayEffectsStore> {
    const current = await getOverlayEffectsStore();
    return persistOverlayEffectsStore({ ...current, enabled });
}

export async function toggleOverlayEffectItem(id: string, enabled: boolean): Promise<OverlayEffectsStore> {
    const current = await getOverlayEffectsStore();
    const idx = current.items.findIndex((item) => item.id === id);
    if (idx === -1) {
        throw new HttpError(404, "Overlay effect not found");
    }
    const nextItems = [...current.items];
    nextItems[idx] = { ...nextItems[idx], enabled };
    return persistOverlayEffectsStore({ ...current, items: nextItems });
}

export async function deleteOverlayEffectItem(id: string): Promise<OverlayEffectsStore> {
    const current = await getOverlayEffectsStore();
    const nextItems = current.items.filter((item) => item.id !== id);
    if (nextItems.length === current.items.length) {
        throw new HttpError(404, "Overlay effect not found");
    }
    return persistOverlayEffectsStore({ ...current, items: nextItems });
}

export async function updateOverlayEffectZIndex(id: string, zIndex: number): Promise<OverlayEffectsStore> {
    if (typeof zIndex !== "number" || !Number.isInteger(zIndex) || zIndex < 0 || zIndex > 100) {
        throw new HttpError(400, "zIndex must be an integer between 0 and 100");
    }
    const current = await getOverlayEffectsStore();
    const idx = current.items.findIndex((item) => item.id === id);
    if (idx === -1) {
        throw new HttpError(404, "Overlay effect not found");
    }
    const existing = current.items[idx];
    const patchedYaml = patchManifestZIndex(existing.yaml, zIndex);
    const otherNames = current.items
        .filter((item) => item.id !== id)
        .map((item) => item.manifest.metadata.name);
    const validated = validateOverlayEffectManifestYaml(patchedYaml, { existingNames: otherNames });
    if (!validated.ok) {
        const first = validated.errors[0];
        throw new HttpError(400, first?.message || "Invalid overlay effect zIndex");
    }

    const nextItems = [...current.items];
    nextItems[idx] = {
        ...existing,
        yaml: validated.yaml,
        manifest: validated.manifest,
        updatedAt: new Date().toISOString(),
    };
    return persistOverlayEffectsStore({ ...current, items: nextItems });
}

export async function bumpOverlayEffectsMediaRevision(): Promise<void> {
    const current = await getOverlayEffectsStore();
    if (current.items.length === 0) return;
    await persistOverlayEffectsStore({
        ...current,
        mediaRevision: Date.now(),
    });
}

function normalizePresetsStore(raw: unknown): ConfigurationPresetsStore {
    if (!raw || typeof raw !== "object") return DEFAULT_CONFIGURATION_PRESETS_STORE;
    try {
        const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
        if (!parsed || typeof parsed !== "object") return DEFAULT_CONFIGURATION_PRESETS_STORE;
        const record = parsed as { items?: unknown };
        const items: StoredConfigurationPreset[] = [];
        const seenNames = new Set<string>();

        if (Array.isArray(record.items)) {
            for (const entry of record.items) {
                if (!entry || typeof entry !== "object") continue;
                const rec = entry as { id?: unknown; yaml?: unknown; createdAt?: unknown; updatedAt?: unknown };
                if (typeof rec.yaml !== "string") continue;
                const validated = validateConfigurationPresetYaml(rec.yaml, {
                    existingPresetNames: Array.from(seenNames),
                });
                if (!validated.ok) continue;
                seenNames.add(validated.manifest.metadata.name);
                const nowIso = new Date().toISOString();
                items.push({
                    id: typeof rec.id === "string" && rec.id.trim() ? rec.id : randomUUID(),
                    yaml: validated.yaml,
                    manifest: validated.manifest,
                    createdAt: typeof rec.createdAt === "string" && rec.createdAt.trim() ? rec.createdAt : nowIso,
                    updatedAt: typeof rec.updatedAt === "string" && rec.updatedAt.trim() ? rec.updatedAt : nowIso,
                });
            }
        }
        return { version: 1, items };
    } catch {
        return DEFAULT_CONFIGURATION_PRESETS_STORE;
    }
}

export async function getConfigurationPresetsStore(): Promise<ConfigurationPresetsStore> {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase
        .from("site_settings")
        .select("value")
        .eq("key", "configuration_presets")
        .maybeSingle();
    if (error) throw new Error(error.message);
    return data?.value ? normalizePresetsStore(data.value) : DEFAULT_CONFIGURATION_PRESETS_STORE;
}

async function persistConfigurationPresetsStore(store: ConfigurationPresetsStore): Promise<ConfigurationPresetsStore> {
    const supabase = createSupabaseAdminClient();
    const { error } = await supabase.from("site_settings").upsert({
        key: "configuration_presets",
        value: store,
        is_public: false,
        updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
    return store;
}

export async function addConfigurationPreset(
    rawYaml: unknown,
): Promise<{ store: ConfigurationPresetsStore; item: StoredConfigurationPreset }> {
    if (typeof rawYaml !== "string") {
        throw new HttpError(400, "Preset YAML must be a string");
    }

    const [current, overlayStore] = await Promise.all([
        getConfigurationPresetsStore(),
        getOverlayEffectsStore(),
    ]);
    const existingPresetNames = current.items.map((item) => item.manifest.metadata.name);
    const existingOverlayNames = overlayStore.items.map((item) => item.manifest.metadata.name);

    const validated = validateConfigurationPresetYaml(rawYaml, {
        existingPresetNames,
        existingOverlayNames,
    });
    if (!validated.ok) {
        const first = validated.errors[0];
        const loc = first?.line ? ` (line ${first.line}${first.col ? `, col ${first.col}` : ""})` : "";
        throw new HttpError(400, `${first?.path || "yaml"}: ${first?.message || "Invalid YAML"}${loc}`);
    }

    const now = new Date().toISOString();
    const item: StoredConfigurationPreset = {
        id: randomUUID(),
        yaml: validated.yaml,
        manifest: validated.manifest,
        createdAt: now,
        updatedAt: now,
    };

    const nextStore: ConfigurationPresetsStore = {
        version: 1,
        items: [...current.items, item],
    };
    await persistConfigurationPresetsStore(nextStore);
    return { store: nextStore, item };
}

export async function updateConfigurationPreset(
    id: string,
    rawYaml: unknown,
): Promise<{ store: ConfigurationPresetsStore; item: StoredConfigurationPreset }> {
    if (typeof rawYaml !== "string") {
        throw new HttpError(400, "Preset YAML must be a string");
    }

    const [current, overlayStore] = await Promise.all([
        getConfigurationPresetsStore(),
        getOverlayEffectsStore(),
    ]);
    const idx = current.items.findIndex((item) => item.id === id);
    if (idx === -1) {
        throw new HttpError(404, "Configuration preset not found");
    }

    const otherPresetNames = current.items
        .filter((item) => item.id !== id)
        .map((item) => item.manifest.metadata.name);
    const existingOverlayNames = overlayStore.items.map((item) => item.manifest.metadata.name);

    const validated = validateConfigurationPresetYaml(rawYaml, {
        existingPresetNames: otherPresetNames,
        existingOverlayNames,
    });
    if (!validated.ok) {
        const first = validated.errors[0];
        const loc = first?.line ? ` (line ${first.line}${first.col ? `, col ${first.col}` : ""})` : "";
        throw new HttpError(400, `${first?.path || "yaml"}: ${first?.message || "Invalid YAML"}${loc}`);
    }

    const existing = current.items[idx];
    const updatedItem: StoredConfigurationPreset = {
        ...existing,
        yaml: validated.yaml,
        manifest: validated.manifest,
        updatedAt: new Date().toISOString(),
    };
    const nextItems = [...current.items];
    nextItems[idx] = updatedItem;

    const nextStore: ConfigurationPresetsStore = {
        version: 1,
        items: nextItems,
    };
    await persistConfigurationPresetsStore(nextStore);
    return { store: nextStore, item: updatedItem };
}

export async function deleteConfigurationPreset(id: string): Promise<ConfigurationPresetsStore> {
    const current = await getConfigurationPresetsStore();
    const nextItems = current.items.filter((item) => item.id !== id);
    if (nextItems.length === current.items.length) {
        throw new HttpError(404, "Configuration preset not found");
    }
    return persistConfigurationPresetsStore({ version: 1, items: nextItems });
}

export interface AppliedPresetResult {
    accentColor: string;
    bannerConfig: BannerConfig;
    overlayStore: OverlayEffectsStore;
    skippedEffects: string[];
}

export async function applyConfigurationPreset(id: string): Promise<AppliedPresetResult> {
    const [presetsStore, currentBanner, currentOverlayStore] = await Promise.all([
        getConfigurationPresetsStore(),
        getBannerConfig(),
        getOverlayEffectsStore(),
    ]);
    const targetPreset = presetsStore.items.find((item) => item.id === id);
    if (!targetPreset) {
        throw new HttpError(404, "Configuration preset not found");
    }

    const { siteSettings, overlayEffects } = targetPreset.manifest.spec;
    const accentColor = siteSettings.accentColor.toLowerCase();
    const bannerConfig = buildSanitizedBannerConfig(siteSettings.banner, currentBanner);

    const refByName = new Map(
        overlayEffects.effects.map((ref) => [ref.name.trim().toLowerCase(), ref]),
    );
    const seenMatchedNames = new Set<string>();
    const nowIso = new Date().toISOString();

    const nextOverlayItems: StoredOverlayEffectItem[] = currentOverlayStore.items.map((item) => {
        const lowerName = item.manifest.metadata.name.trim().toLowerCase();
        const matchedRef = refByName.get(lowerName);
        if (!matchedRef) {
            return item.enabled ? { ...item, enabled: false } : item;
        }
        seenMatchedNames.add(lowerName);

        let nextItem: StoredOverlayEffectItem = { ...item, enabled: matchedRef.enabled };
        if (matchedRef.zIndex !== undefined && matchedRef.zIndex !== item.manifest.spec.zIndex) {
            const patchedYaml = patchManifestZIndex(item.yaml, matchedRef.zIndex);
            const otherNames = currentOverlayStore.items
                .filter((other) => other.id !== item.id)
                .map((other) => other.manifest.metadata.name);
            const revalidated = validateOverlayEffectManifestYaml(patchedYaml, { existingNames: otherNames });
            if (revalidated.ok) {
                nextItem = {
                    ...nextItem,
                    yaml: revalidated.yaml,
                    manifest: revalidated.manifest,
                    updatedAt: nowIso,
                };
            }
        }
        return nextItem;
    });

    const skippedEffects = overlayEffects.effects
        .filter((ref) => !seenMatchedNames.has(ref.name.trim().toLowerCase()))
        .map((ref) => ref.name);

    const nextOverlayStore: OverlayEffectsStore = {
        ...currentOverlayStore,
        enabled: overlayEffects.enabled,
        items: nextOverlayItems,
    };

    const updatedAt = nowIso;
    const supabase = createSupabaseAdminClient();
    const { error } = await supabase.from("site_settings").upsert([
        { key: "accent_color", value: accentColor, is_public: true, updated_at: updatedAt },
        { key: "banner_config", value: bannerConfig, is_public: true, updated_at: updatedAt },
        { key: "overlay_effects_config", value: nextOverlayStore, is_public: true, updated_at: updatedAt },
    ]);
    if (error) throw new Error(error.message);

    revalidateTag("site-settings", "max");
    revalidatePath("/", "layout");

    return {
        accentColor,
        bannerConfig,
        overlayStore: nextOverlayStore,
        skippedEffects,
    };
}

