import { describe, expect, it } from 'vitest';

import { constructOtherValueDelimiterId, getValueDelimiterCharacter, isOtherValueDelimiterId } from '@/component/dataView';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const UNIT_SEPARATOR = '\u{1F}';

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('getValueDelimiterCharacter', () => {
    it.each([
        [',', ','],
        ['\t', '\t'],
        ['0x1F', UNIT_SEPARATOR]
    ] as const)("gives '%s' the character it splits values with", (valueDelimiterId, character) => {
        expect(getValueDelimiterCharacter(valueDelimiterId)).toBe(character);
    });

    it('gives the placeholder no character', () => {
        expect(getValueDelimiterCharacter('')).toBe('');
    });

    it('gives a typed delimiter its text, however many characters it has', () => {
        expect(getValueDelimiterCharacter(constructOtherValueDelimiterId('||'))).toBe('||');
    });

    it('keeps a typed delimiter that looks like an offered one as typed', () => {
        expect(getValueDelimiterCharacter(constructOtherValueDelimiterId('0x1F'))).toBe('0x1F');
    });
});

describe('isOtherValueDelimiterId', () => {
    it('tells a typed delimiter from an offered one and the placeholder', () => {
        expect(isOtherValueDelimiterId(constructOtherValueDelimiterId(';;'))).toBe(true);
        expect(isOtherValueDelimiterId(';')).toBe(false);
        expect(isOtherValueDelimiterId('')).toBe(false);
    });
});
