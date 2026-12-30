// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

type FlagId = 'au' | 'ca' | 'es' | 'gb' | 'in' | 'us';

// 'en' is British English. Every other English holds only the text it spells differently, and 'resolveLocaleText' finds
// the rest.
export type LocaleId = 'en' | 'en-AU' | 'en-CA' | 'en-IN' | 'en-US' | 'es';

export type LocaleLabel = Partial<Record<LocaleId, string>>;

export type LocaleDescription = Partial<Record<LocaleId, string>>;

export type LocaleLabelMap = ReadonlyMap<string, string>;

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

export const DEFAULT_LOCALE_ID: LocaleId = 'en';

export const SUPPORTED_LANGUAGES: { id: LocaleId; flag: FlagId; label: string }[] = [
    { id: 'en-AU', flag: 'au', label: 'English (Australia)' },
    { id: 'en-CA', flag: 'ca', label: 'English (Canada)' },
    { id: 'en-IN', flag: 'in', label: 'English (India)' },
    { id: 'en', flag: 'gb', label: 'English (UK)' },
    { id: 'en-US', flag: 'us', label: 'English (US)' },
    { id: 'es', flag: 'es', label: 'Español (España)' }
];

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

export function createLabelMap(labels: Record<string, string>): LocaleLabelMap {
    return new Map(Object.entries(labels));
}

// Canadian English shares most of its differences from British English with American English ('organize'), so it reads the
// American text before the British. It has text of its own only where it keeps the British spelling ('colour').
export function resolveLocaleText(text: LocaleLabel | undefined, localeId: LocaleId): string | undefined {
    return text?.[localeId] ?? (localeId === 'en-CA' ? text?.['en-US'] : undefined) ?? text?.[DEFAULT_LOCALE_ID];
}

export function resolveLabel(labels: LocaleLabelMap, localeId: string, fallbackLocaleId = DEFAULT_LOCALE_ID): string | undefined {
    const localizedLabel = labels.get(localeId);
    if (localizedLabel !== undefined) return localizedLabel;
    return fallbackLocaleId === localeId ? undefined : labels.get(fallbackLocaleId);
}
