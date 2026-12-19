import { describe, expect, it } from 'vitest';

import { getValueDelimiterCharacter } from '@/component/dataView';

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
});
