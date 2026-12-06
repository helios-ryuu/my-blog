import type { BannerConfig } from "@/config/site";

export const SITE_SETTINGS_API_VERSION = "settings/v1" as const;
export const SITE_SETTINGS_KIND = "SiteSettings" as const;

export const PRESETS_API_VERSION = "presets/v1" as const;
export const PRESETS_KIND = "SitePreset" as const;

export interface SiteSettingsYamlSpec {
    accentColor: string;
    banner: BannerConfig;
}

export interface SiteSettingsYamlManifest {
    apiVersion: typeof SITE_SETTINGS_API_VERSION;
    kind: typeof SITE_SETTINGS_KIND;
    spec: SiteSettingsYamlSpec;
}

export interface PresetOverlayEffectRef {
    name: string;
    enabled: boolean;
    zIndex?: number;
}

export interface PresetOverlayEffectsSpec {
    enabled: boolean;
    effects: PresetOverlayEffectRef[];
}

export interface ConfigurationPresetMetadata {
    name: string;
    description?: string;
    labels: Record<string, string>;
}

export interface ConfigurationPresetManifest {
    apiVersion: typeof PRESETS_API_VERSION;
    kind: typeof PRESETS_KIND;
    metadata: ConfigurationPresetMetadata;
    spec: {
        siteSettings: SiteSettingsYamlSpec;
        overlayEffects: PresetOverlayEffectsSpec;
    };
}

export interface StoredConfigurationPreset {
    id: string;
    yaml: string;
    manifest: ConfigurationPresetManifest;
    createdAt: string;
    updatedAt: string;
}

export interface ConfigurationPresetsStore {
    version: 1;
    items: StoredConfigurationPreset[];
}

export const DEFAULT_CONFIGURATION_PRESETS_STORE: ConfigurationPresetsStore = {
    version: 1,
    items: [],
};
