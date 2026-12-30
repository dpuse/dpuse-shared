// ── External Dependencies & Registrations
import { optional, strictObject, string } from 'valibot';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// Never required, because each holds only the text it spells differently from British English.
const REGIONAL_ENGLISH_ENTRIES = { 'en-AU': optional(string()), 'en-CA': optional(string()), 'en-IN': optional(string()), 'en-US': optional(string()) };

// ── Schemas ──────────────────────────────────────────────────────────────────────────────────────────────────────────

export const localeLabelSchema = strictObject({ en: string(), ...REGIONAL_ENGLISH_ENTRIES, es: string() });

export const partialLocaleDescriptionSchema = strictObject({ en: optional(string()), ...REGIONAL_ENGLISH_ENTRIES, es: optional(string()) });

export const partialLocaleLabelSchema = strictObject({ en: optional(string()), ...REGIONAL_ENGLISH_ENTRIES, es: optional(string()) });
