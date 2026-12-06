"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { AdminCategory, AdminPost, AdminTag } from "@/types/admin";
import type { DocsConfig } from "@/data/docs-content";
import type { OverlayEffectsStore } from "@/config/overlay-effects";
import type { ConfigurationPresetsStore } from "@/config/presets";
import { useUser } from "@/contexts/UserContext";

const EMPTY_DOCS_CONFIG: DocsConfig = { items: [] };

interface BucketEntryItem {
    name: string;
    path: string;
    publicUrl: string;
    size: number;
    mimetype: string;
    createdAt: string | null;
    updatedAt: string | null;
}

interface BucketFolderItem {
    name: string;
    path: string;
    size?: number;
    fileCount?: number;
}

export interface DatabaseTableData {
    post: Record<string, unknown>[];
    category: Record<string, unknown>[];
    series: Record<string, unknown>[];
    tag: Record<string, unknown>[];
    post_tags: Record<string, unknown>[];
    site_settings: Record<string, unknown>[];
}

const EMPTY_DB_DATA: DatabaseTableData = {
    post: [],
    category: [],
    series: [],
    tag: [],
    post_tags: [],
    site_settings: [],
};

export function formatLoadedTime(date: Date | null): string | null {
    if (!date) return null;
    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");
    const seconds = String(date.getSeconds()).padStart(2, "0");
    return `${hours}:${minutes}:${seconds}`;
}

interface BucketPrefixCacheEntry {
    folders: BucketFolderItem[];
    files: BucketEntryItem[];
}

interface AdminCacheContextValue {
    // Admin Workspace (/admin)
    posts: AdminPost[];
    tags: AdminTag[];
    categories: AdminCategory[];
    docsConfig: DocsConfig;
    setDocsConfig: (config: DocsConfig) => void;
    isAdminLoading: boolean;
    hasLoadedAdmin: boolean;
    adminLoadedAt: Date | null;
    ensureAdminLoaded: (onError?: (msg: string) => void) => Promise<void>;
    refreshAdminData: (onError?: (msg: string) => void) => Promise<void>;

    // Storage Bucket (/admin/bucket)
    getBucketPrefixCache: (prefix: string) => BucketPrefixCacheEntry | undefined;
    totalBucketStats: { totalSize: number; totalFiles: number } | null;
    isBucketLoading: boolean;
    bucketLoadedAt: Date | null;
    loadBucketPrefix: (
        prefix: string,
        opts?: { force?: boolean; onError?: (msg: string) => void },
    ) => Promise<BucketPrefixCacheEntry | null>;
    invalidateBucketCache: () => void;

    // Database Viewer (/admin/database)
    databaseData: DatabaseTableData;
    isDatabaseLoading: boolean;
    hasLoadedDatabase: boolean;
    databaseLoadedAt: Date | null;
    ensureDatabaseLoaded: (onError?: (msg: string) => void) => Promise<void>;
    refreshDatabaseData: (onError?: (msg: string) => void) => Promise<void>;

    // Overlay Effects (/admin)
    overlayEffectsStore: OverlayEffectsStore | null;
    setOverlayEffectsStore: (store: OverlayEffectsStore) => void;
    isOverlayEffectsLoading: boolean;
    hasLoadedOverlayEffects: boolean;
    ensureOverlayEffectsLoaded: () => Promise<OverlayEffectsStore | null>;

    // Configuration Presets (/admin)
    presetsStore: ConfigurationPresetsStore | null;
    setPresetsStore: (store: ConfigurationPresetsStore) => void;
    isPresetsLoading: boolean;
    hasLoadedPresets: boolean;
    ensurePresetsLoaded: () => Promise<ConfigurationPresetsStore | null>;
}

const AdminCacheContext = createContext<AdminCacheContextValue | null>(null);

export function AdminCacheProvider({ children }: { children: ReactNode }) {
    const { user } = useUser();

    // 1. Admin Workspace state
    const [posts, setPosts] = useState<AdminPost[]>([]);
    const [tags, setTags] = useState<AdminTag[]>([]);
    const [categories, setCategories] = useState<AdminCategory[]>([]);
    const [docsConfig, setDocsConfig] = useState<DocsConfig>(EMPTY_DOCS_CONFIG);
    const [isAdminLoading, setIsAdminLoading] = useState(false);
    const [hasLoadedAdmin, setHasLoadedAdmin] = useState(false);
    const [adminLoadedAt, setAdminLoadedAt] = useState<Date | null>(null);
    const adminInFlightRef = useRef(false);

    const refreshAdminData = useCallback(async (onError?: (msg: string) => void) => {
        if (adminInFlightRef.current) return;
        adminInFlightRef.current = true;
        setIsAdminLoading(true);
        try {
            const [postsRes, tagsRes, categoriesRes, docsRes] = await Promise.all([
                fetch("/api/admin/posts?pageSize=500", { cache: "no-store" }),
                fetch("/api/admin/tags", { cache: "no-store" }),
                fetch("/api/admin/categories", { cache: "no-store" }),
                fetch("/api/admin/docs", { cache: "no-store" }),
            ]);
            const [postsJson, tagsJson, categoriesJson, docsJson] = await Promise.all([
                postsRes.json(),
                tagsRes.json(),
                categoriesRes.json(),
                docsRes.json().catch(() => ({ success: false })),
            ]);
            if (!postsRes.ok || !postsJson.success || !tagsRes.ok || !tagsJson.success || !categoriesRes.ok || !categoriesJson.success) {
                onError?.(postsJson?.message || tagsJson?.message || categoriesJson?.message || "Failed to load admin data");
                return;
            }
            setPosts(postsJson.data.items ?? []);
            setTags(tagsJson.data ?? []);
            setCategories(categoriesJson.data ?? []);
            if (docsJson.success && docsJson.data) setDocsConfig(docsJson.data);
            setHasLoadedAdmin(true);
            setAdminLoadedAt(new Date());
        } catch (err) {
            onError?.(err instanceof Error ? err.message : "Failed to load admin data");
        } finally {
            setIsAdminLoading(false);
            adminInFlightRef.current = false;
        }
    }, []);

    const ensureAdminLoaded = useCallback(async (onError?: (msg: string) => void) => {
        if (hasLoadedAdmin) return;
        await refreshAdminData(onError);
    }, [hasLoadedAdmin, refreshAdminData]);

    // 2. Bucket state
    const bucketCacheRef = useRef<Map<string, BucketPrefixCacheEntry>>(new Map());
    const bucketReqIdRef = useRef(0);
    const [, setBucketVersion] = useState(0);
    const [totalBucketStats, setTotalBucketStats] = useState<{ totalSize: number; totalFiles: number } | null>(null);
    const [isBucketLoading, setIsBucketLoading] = useState(false);
    const [bucketLoadedAt, setBucketLoadedAt] = useState<Date | null>(null);

    const getBucketPrefixCache = useCallback((prefix: string) => {
        return bucketCacheRef.current.get(prefix);
    }, []);

    const invalidateBucketCache = useCallback(() => {
        bucketCacheRef.current.clear();
        setBucketVersion((v) => v + 1);
    }, []);

    const loadBucketPrefix = useCallback(async (
        prefix: string,
        opts?: { force?: boolean; onError?: (msg: string) => void },
    ): Promise<BucketPrefixCacheEntry | null> => {
        if (!opts?.force) {
            const cached = bucketCacheRef.current.get(prefix);
            if (cached) {
                return cached;
            }
        } else {
            bucketCacheRef.current.clear();
        }

        const requestId = ++bucketReqIdRef.current;
        setIsBucketLoading(true);
        try {
            const url = new URL("/api/admin/bucket", window.location.origin);
            if (prefix) url.searchParams.set("prefix", prefix);
            const res = await fetch(url.toString(), { cache: "no-store" });
            const json = await res.json();
            if (requestId !== bucketReqIdRef.current) return null;
            if (res.ok && json.success && json.data) {
                const entry: BucketPrefixCacheEntry = {
                    folders: json.data.folders ?? [],
                    files: json.data.files ?? [],
                };
                bucketCacheRef.current.set(prefix, entry);
                if (prefix === "" && json.data.totalSize !== undefined && json.data.totalFiles !== undefined) {
                    setTotalBucketStats({
                        totalSize: json.data.totalSize,
                        totalFiles: json.data.totalFiles,
                    });
                }
                setBucketLoadedAt(new Date());
                setBucketVersion((v) => v + 1);
                return entry;
            }
            opts?.onError?.(json.message || "Unable to load files");
            return null;
        } catch (err) {
            if (requestId === bucketReqIdRef.current) {
                opts?.onError?.(err instanceof Error ? err.message : "Unable to load files");
            }
            return null;
        } finally {
            if (requestId === bucketReqIdRef.current) {
                setIsBucketLoading(false);
            }
        }
    }, []);

    // 3. Database state
    const [databaseData, setDatabaseData] = useState<DatabaseTableData>(EMPTY_DB_DATA);
    const [isDatabaseLoading, setIsDatabaseLoading] = useState(false);
    const [hasLoadedDatabase, setHasLoadedDatabase] = useState(false);
    const [databaseLoadedAt, setDatabaseLoadedAt] = useState<Date | null>(null);
    const dbInFlightRef = useRef(false);

    // 4. Overlay Effects state
    const [overlayEffectsStore, setOverlayEffectsStoreState] = useState<OverlayEffectsStore | null>(null);
    const [isOverlayEffectsLoading, setIsOverlayEffectsLoading] = useState(false);
    const [hasLoadedOverlayEffects, setHasLoadedOverlayEffects] = useState(false);
    const overlayInFlightRef = useRef<Promise<OverlayEffectsStore | null> | null>(null);

    const setOverlayEffectsStore = useCallback((nextStore: OverlayEffectsStore) => {
        setOverlayEffectsStoreState(nextStore);
        setHasLoadedOverlayEffects(true);
    }, []);

    const ensureOverlayEffectsLoaded = useCallback(async (): Promise<OverlayEffectsStore | null> => {
        if (hasLoadedOverlayEffects) return overlayEffectsStore;
        if (overlayInFlightRef.current) return overlayInFlightRef.current;

        const request = (async () => {
            setIsOverlayEffectsLoading(true);
            try {
                const res = await fetch("/api/admin/overlay-effects", { cache: "no-store" });
                const json = await res.json();
                if (json.success && json.data) {
                    const loaded = json.data as OverlayEffectsStore;
                    setOverlayEffectsStoreState(loaded);
                    setHasLoadedOverlayEffects(true);
                    return loaded;
                }
            } catch {
                // Keep initial SSR public config intact if fetch fails
            } finally {
                setIsOverlayEffectsLoading(false);
                overlayInFlightRef.current = null;
            }
            return null;
        })();

        overlayInFlightRef.current = request;
        return request;
    }, [hasLoadedOverlayEffects, overlayEffectsStore]);

    // 5. Configuration Presets state
    const [presetsStore, setPresetsStoreState] = useState<ConfigurationPresetsStore | null>(null);
    const [isPresetsLoading, setIsPresetsLoading] = useState(false);
    const [hasLoadedPresets, setHasLoadedPresets] = useState(false);
    const presetsInFlightRef = useRef<Promise<ConfigurationPresetsStore | null> | null>(null);

    const setPresetsStore = useCallback((nextStore: ConfigurationPresetsStore) => {
        setPresetsStoreState(nextStore);
        setHasLoadedPresets(true);
    }, []);

    const ensurePresetsLoaded = useCallback(async (): Promise<ConfigurationPresetsStore | null> => {
        if (hasLoadedPresets) return presetsStore;
        if (presetsInFlightRef.current) return presetsInFlightRef.current;

        const request = (async () => {
            setIsPresetsLoading(true);
            try {
                const res = await fetch("/api/admin/presets", { cache: "no-store" });
                const json = await res.json();
                if (json.success && json.data) {
                    const loaded = json.data as ConfigurationPresetsStore;
                    setPresetsStoreState(loaded);
                    setHasLoadedPresets(true);
                    return loaded;
                }
            } catch {
                // Keep empty presets store on transient load error
            } finally {
                setIsPresetsLoading(false);
                presetsInFlightRef.current = null;
            }
            return null;
        })();

        presetsInFlightRef.current = request;
        return request;
    }, [hasLoadedPresets, presetsStore]);

    useEffect(() => {
        if (user) return;
        setPosts([]);
        setTags([]);
        setCategories([]);
        setDocsConfig(EMPTY_DOCS_CONFIG);
        setHasLoadedAdmin(false);
        setAdminLoadedAt(null);
        bucketCacheRef.current.clear();
        setTotalBucketStats(null);
        setBucketLoadedAt(null);
        setDatabaseData(EMPTY_DB_DATA);
        setHasLoadedDatabase(false);
        setDatabaseLoadedAt(null);
        setOverlayEffectsStoreState(null);
        setHasLoadedOverlayEffects(false);
        overlayInFlightRef.current = null;
        setPresetsStoreState(null);
        setHasLoadedPresets(false);
        presetsInFlightRef.current = null;
    }, [user]);

    const refreshDatabaseData = useCallback(async (onError?: (msg: string) => void) => {
        if (dbInFlightRef.current) return;
        dbInFlightRef.current = true;
        setIsDatabaseLoading(true);
        try {
            const res = await fetch("/api/admin/data", { cache: "no-store" });
            const json = await res.json();
            if (json.success && json.data) {
                setDatabaseData(json.data);
                setHasLoadedDatabase(true);
                setDatabaseLoadedAt(new Date());
            } else {
                onError?.(json.message || "Unable to load database tables");
            }
        } catch (err) {
            onError?.(err instanceof Error ? err.message : "Unable to load database tables");
        } finally {
            setIsDatabaseLoading(false);
            dbInFlightRef.current = false;
        }
    }, []);

    const ensureDatabaseLoaded = useCallback(async (onError?: (msg: string) => void) => {
        if (hasLoadedDatabase) return;
        await refreshDatabaseData(onError);
    }, [hasLoadedDatabase, refreshDatabaseData]);

    return (
        <AdminCacheContext.Provider
            value={{
                posts,
                tags,
                categories,
                docsConfig,
                setDocsConfig,
                isAdminLoading,
                hasLoadedAdmin,
                adminLoadedAt,
                ensureAdminLoaded,
                refreshAdminData,
                getBucketPrefixCache,
                totalBucketStats,
                isBucketLoading,
                bucketLoadedAt,
                loadBucketPrefix,
                invalidateBucketCache,
                databaseData,
                isDatabaseLoading,
                hasLoadedDatabase,
                databaseLoadedAt,
                ensureDatabaseLoaded,
                refreshDatabaseData,
                overlayEffectsStore,
                setOverlayEffectsStore,
                isOverlayEffectsLoading,
                hasLoadedOverlayEffects,
                ensureOverlayEffectsLoaded,
                presetsStore,
                setPresetsStore,
                isPresetsLoading,
                hasLoadedPresets,
                ensurePresetsLoaded,
            }}
        >
            {children}
        </AdminCacheContext.Provider>
    );
}

export function useAdminCache(): AdminCacheContextValue {
    const ctx = useContext(AdminCacheContext);
    if (!ctx) {
        throw new Error("useAdminCache must be used within an AdminCacheProvider");
    }
    return ctx;
}

