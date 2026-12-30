import { describe, expect, it } from 'vitest';

import { COUNTRY_CODE_PAIRS } from '@/locale';

describe('COUNTRY_CODE_PAIRS', () => {
    it('gives every country one two letter code and one three letter code, each used once', () => {
        const codes = COUNTRY_CODE_PAIRS.flat();

        expect(new Set(codes).size).toBe(codes.length);
        expect(COUNTRY_CODE_PAIRS.filter(([alpha2Code, alpha3Code]) => !/^[A-Z]{2}$/u.test(alpha2Code) || !/^[A-Z]{3}$/u.test(alpha3Code))).toEqual([]);
    });
});
