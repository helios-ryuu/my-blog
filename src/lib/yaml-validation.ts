import { parseDocument, type Document } from "yaml";
import { isSafeUrl } from "@/lib/sanitize-html";

export interface YamlValidationError {
    path: string;
    message: string;
    line?: number;
    col?: number;
}

export interface YamlValidationWarning {
    path: string;
    message: string;
}

export interface YamlValidationContext {
    errors: YamlValidationError[];
    warnings: YamlValidationWarning[];
}

export function createValidationContext(): YamlValidationContext {
    return { errors: [], warnings: [] };
}

export function isPlainRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function addError(
    ctx: YamlValidationContext,
    path: string,
    message: string,
    line?: number,
    col?: number,
): void {
    ctx.errors.push({ path, message, line, col });
}

export function addWarning(ctx: YamlValidationContext, path: string, message: string): void {
    ctx.warnings.push({ path, message });
}

export function readBoolean(
    ctx: YamlValidationContext,
    obj: Record<string, unknown>,
    key: string,
    path: string,
    fallback: boolean,
): boolean {
    if (!(key in obj) || obj[key] === undefined) return fallback;
    if (typeof obj[key] !== "boolean") {
        addError(ctx, path, "Must be a boolean (true or false)");
        return fallback;
    }
    return obj[key];
}

export function readNumber(
    ctx: YamlValidationContext,
    obj: Record<string, unknown>,
    key: string,
    path: string,
    min: number,
    max: number,
    fallback: number,
    integer = false,
): number {
    if (!(key in obj) || obj[key] === undefined) return fallback;
    const raw = obj[key];
    if (typeof raw !== "number" || !Number.isFinite(raw)) {
        addError(ctx, path, `Must be a number between ${min} and ${max}`);
        return fallback;
    }
    if (integer && !Number.isInteger(raw)) {
        addError(ctx, path, `Must be an integer between ${min} and ${max}`);
        return fallback;
    }
    if (raw < min || raw > max) {
        addError(ctx, path, `Must be between ${min} and ${max}`);
        return fallback;
    }
    return raw;
}

export function readString(
    ctx: YamlValidationContext,
    obj: Record<string, unknown>,
    key: string,
    path: string,
    fallback: string,
    options: { maxLength?: number; allowEmpty?: boolean; trim?: boolean } = {},
): string {
    if (!(key in obj) || obj[key] === undefined) return fallback;
    const raw = obj[key];
    if (typeof raw !== "string") {
        addError(ctx, path, "Must be a string");
        return fallback;
    }
    const val = options.trim !== false ? raw.trim() : raw;
    if (!options.allowEmpty && !val) {
        addError(ctx, path, "Cannot be empty");
        return fallback;
    }
    if (options.maxLength && val.length > options.maxLength) {
        addError(ctx, path, `Must be ${options.maxLength} characters or fewer`);
        return fallback;
    }
    return val;
}

export function readEnum<T extends string>(
    ctx: YamlValidationContext,
    obj: Record<string, unknown>,
    key: string,
    path: string,
    allowed: readonly T[],
    fallback: T,
): T {
    if (!(key in obj) || obj[key] === undefined) return fallback;
    const raw = obj[key];
    if (typeof raw !== "string" || !allowed.includes(raw as T)) {
        addError(ctx, path, `Must be one of: ${allowed.join(", ")}`);
        return fallback;
    }
    return raw as T;
}

export function readRange(
    ctx: YamlValidationContext,
    obj: Record<string, unknown>,
    key: string,
    path: string,
    min: number,
    max: number,
    fallback: [number, number],
    integer = false,
): [number, number] {
    if (!(key in obj) || obj[key] === undefined) return fallback;
    const raw = obj[key];
    if (typeof raw === "number" && Number.isFinite(raw)) {
        if (integer && !Number.isInteger(raw)) {
            addError(ctx, path, `Must be an integer or [min, max] between ${min} and ${max}`);
            return fallback;
        }
        if (raw < min || raw > max) {
            addError(ctx, path, `Must be between ${min} and ${max}`);
            return fallback;
        }
        return [raw, raw];
    }
    if (!Array.isArray(raw) || raw.length !== 2) {
        addError(ctx, path, `Must be a 2-element array [min, max] between ${min} and ${max}`);
        return fallback;
    }
    const [a, b] = raw;
    if (typeof a !== "number" || !Number.isFinite(a) || typeof b !== "number" || !Number.isFinite(b)) {
        addError(ctx, path, "Range bounds must be finite numbers");
        return fallback;
    }
    if (integer && (!Number.isInteger(a) || !Number.isInteger(b))) {
        addError(ctx, path, "Range bounds must be integers");
        return fallback;
    }
    if (a < min || b > max || a > b) {
        addError(ctx, path, `Range bounds must satisfy ${min} <= min <= max <= ${max}`);
        return fallback;
    }
    return [a, b];
}

export function readHexColor(
    ctx: YamlValidationContext,
    obj: Record<string, unknown>,
    key: string,
    path: string,
    pattern: RegExp,
    fallback: string,
): string {
    if (!(key in obj) || obj[key] === undefined) return fallback;
    const raw = obj[key];
    if (typeof raw !== "string" || !pattern.test(raw.trim())) {
        addError(ctx, path, "Must be a six-digit hex color (e.g. #ff6b2b)");
        return fallback;
    }
    return raw.trim().toLowerCase();
}

export function isSafeAssetUrl(url: string): boolean {
    const trimmed = url.trim();
    if (!trimmed) return false;
    if (trimmed.startsWith("#") || trimmed.toLowerCase().startsWith("mailto:")) return false;
    return isSafeUrl(trimmed, { allowRelative: true });
}

export function parseYamlDocument(
    rawYaml: string,
    maxBytes = 64 * 1024,
): { ok: true; doc: Document; root: Record<string, unknown> } | { ok: false; errors: YamlValidationError[] } {
    if (typeof rawYaml !== "string" || !rawYaml.trim()) {
        return {
            ok: false,
            errors: [{ path: "yaml", message: "YAML document cannot be empty", line: 1, col: 1 }],
        };
    }

    const byteLength = new TextEncoder().encode(rawYaml).length;
    if (byteLength > maxBytes) {
        return {
            ok: false,
            errors: [{ path: "yaml", message: `YAML exceeds maximum size of ${Math.round(maxBytes / 1024)} KB` }],
        };
    }

    const doc = parseDocument(rawYaml, { prettyErrors: true });
    if (doc.errors.length > 0) {
        return {
            ok: false,
            errors: doc.errors.map((err) => ({
                path: "syntax",
                message: err.message.split("\n")[0] || "YAML syntax error",
                line: err.linePos?.[0]?.line,
                col: err.linePos?.[0]?.col,
            })),
        };
    }

    const parsed = doc.toJS();
    if (!isPlainRecord(parsed)) {
        return {
            ok: false,
            errors: [{ path: "root", message: "Root YAML value must be a mapping object", line: 1, col: 1 }],
        };
    }

    return { ok: true, doc, root: parsed };
}
