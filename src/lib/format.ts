export function toIsoDate(value: string | Date): string {
    return new Date(value).toISOString().split("T")[0];
}

export function formatLocalizedDate(
    value: string | Date,
    locale: string,
    options: Intl.DateTimeFormatOptions = { year: "numeric", month: "short", day: "numeric" },
): string {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat(locale, options).format(date);
}

export function formatLocalizedDateTime(
    value: string | Date,
    locale: string,
): string {
    return formatLocalizedDate(value, locale, {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}
