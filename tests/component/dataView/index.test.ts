import { describe, expect, it } from 'vitest';

import { constructOtherValueDelimiterId, getValueDelimiterCharacter, isOtherValueDelimiterId, listValueDelimiterCharacters } from '@/component/dataView';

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

    it('throws for several typed delimiters, because it gives the one a parser reads with', () => {
        expect(() => getValueDelimiterCharacter(constructOtherValueDelimiterId('||', ';'))).toThrow('The parser reads with one value delimiter, and 2 were chosen.');
    });
});

describe('listValueDelimiterCharacters', () => {
    it('gives an offered delimiter, a typed one and the placeholder a list of one', () => {
        expect(listValueDelimiterCharacters('0x1F')).toEqual([UNIT_SEPARATOR]);
        expect(listValueDelimiterCharacters(constructOtherValueDelimiterId('||'))).toEqual(['||']);
        expect(listValueDelimiterCharacters('')).toEqual(['']);
    });

    it('gives several typed delimiters in the order typed, whatever characters they hold', () => {
        expect(listValueDelimiterCharacters(constructOtherValueDelimiterId('","', ';', '\t', '\\'))).toEqual(['","', ';', '\t', '\\']);
    });
});

describe('constructOtherValueDelimiterId', () => {
    it('gives one typed delimiter the same id however many could have been typed', () => {
        expect(constructOtherValueDelimiterId('||')).toBe('other:||');
    });

    it('holds several typed delimiters in one id', () => {
        expect(constructOtherValueDelimiterId('||', ';')).toBe('others:["||",";"]');
    });
});

describe('isOtherValueDelimiterId', () => {
    it('tells a typed delimiter from an offered one and the placeholder', () => {
        expect(isOtherValueDelimiterId(constructOtherValueDelimiterId(';;'))).toBe(true);
        expect(isOtherValueDelimiterId(constructOtherValueDelimiterId(';;', '|'))).toBe(true);
        expect(isOtherValueDelimiterId(';')).toBe(false);
        expect(isOtherValueDelimiterId('')).toBe(false);
    });
});
