import { safeParse } from 'valibot';
import { describe, expect, it } from 'vitest';

import { DATA_FORMAT_CONFIGS, DELIMITED_TEXT_SETTING_IDS } from '@/component/dataView';
import { parserConfigSchema, parserDataFormatIdSchema, toolConfigSchema } from '@/component/module/tool/toolConfig.schema';

// Every field the schema requires. The tools' own configurations omit several of them, so the build checks only their 'parser' block.
const TOOL_CONFIG = {
    description: {},
    firstCreatedAt: null,
    icon: null,
    iconDark: null,
    id: 'dpuse-tool-example',
    label: {},
    lastUpdatedAt: null,
    status: null,
    statusId: null,
    typeId: 'tool',
    vendorAccountURL: null,
    vendorDocumentationURL: null,
    vendorHomeURL: null,
    version: '1.0.0'
};

describe('toolConfigSchema', () => {
    it('accepts a tool with no parser or action names', () => {
        expect(safeParse(toolConfigSchema, TOOL_CONFIG).success).toBe(true);
    });

    it('accepts a parser that reads several data formats, and the actions the build recorded', () => {
        const config = { ...TOOL_CONFIG, actionNames: ['parsePreview', 'parseStream'], parser: { dataFormatIds: ['json', 'jsonl'] } };
        expect(safeParse(toolConfigSchema, config).success).toBe(true);
    });

    it('rejects a field it does not know', () => {
        expect(safeParse(toolConfigSchema, { ...TOOL_CONFIG, parsers: [] }).success).toBe(false);
    });

    it('rejects a type other than tool', () => {
        expect(safeParse(toolConfigSchema, { ...TOOL_CONFIG, typeId: 'connector' }).success).toBe(false);
    });
});

describe('parserConfigSchema', () => {
    it('rejects a parser that lists no data format', () => {
        expect(safeParse(parserConfigSchema, { dataFormatIds: [] }).success).toBe(false);
    });

    it('rejects a data format that does not exist', () => {
        expect(safeParse(parserConfigSchema, { dataFormatIds: ['csv'] }).success).toBe(false);
    });

    it("rejects 'unknown', which has no records to read", () => {
        expect(safeParse(parserConfigSchema, { dataFormatIds: ['unknown'] }).success).toBe(false);
    });

    it('accepts the longest value delimiter a parser can read, and no limit', () => {
        expect(safeParse(parserConfigSchema, { dataFormatIds: ['dtv'], maxValueDelimiterByteLength: 1 }).success).toBe(true);
        expect(safeParse(parserConfigSchema, { dataFormatIds: ['dtv'] }).success).toBe(true);
    });

    it.each([0, 1.5])('rejects %s as the longest value delimiter', (maxValueDelimiterByteLength) => {
        expect(safeParse(parserConfigSchema, { dataFormatIds: ['dtv'], maxValueDelimiterByteLength }).success).toBe(false);
    });

    it('accepts the characters no value delimiter may hold, and rejects an empty one', () => {
        expect(safeParse(parserConfigSchema, { dataFormatIds: ['dtv'], disallowedValueDelimiterCharacters: ['\n', '"'] }).success).toBe(true);
        expect(safeParse(parserConfigSchema, { dataFormatIds: ['dtv'], disallowedValueDelimiterCharacters: [''] }).success).toBe(false);
    });

    it('accepts the settings for delimited text a parser takes, and rejects one that does not exist', () => {
        expect(safeParse(parserConfigSchema, { dataFormatIds: ['dtv'], delimitedTextSettingIds: [...DELIMITED_TEXT_SETTING_IDS] }).success).toBe(true);
        expect(safeParse(parserConfigSchema, { dataFormatIds: ['dtv'], delimitedTextSettingIds: ['fastMode'] }).success).toBe(false);
    });

    it.each([0, 1.5])('rejects %s as the longest quote, escape or comment character', (maxCharacterByteLength) => {
        expect(safeParse(parserConfigSchema, { dataFormatIds: ['dtv'], maxCharacterByteLength }).success).toBe(false);
        expect(safeParse(parserConfigSchema, { dataFormatIds: ['dtv'], maxCharacterByteLength: 1 }).success).toBe(true);
    });

    it('accepts whether several value delimiters can split values at once', () => {
        expect(safeParse(parserConfigSchema, { allowsMultipleValueDelimiters: true, dataFormatIds: ['dtv'] }).success).toBe(true);
        expect(safeParse(parserConfigSchema, { allowsMultipleValueDelimiters: 'yes', dataFormatIds: ['dtv'] }).success).toBe(false);
    });
});

describe('parserDataFormatIdSchema', () => {
    // A format added to 'DATA_FORMAT_CONFIGS' without being added to the schema fails here. 'unknown' has no records to
    // read, so no parser reads it.
    it('lists every data format except unknown', () => {
        const schemaIds = parserDataFormatIdSchema.options.map((option) => option.literal);
        expect(schemaIds.toSorted((first, second) => first.localeCompare(second))).toEqual(
            DATA_FORMAT_CONFIGS.map(({ id }) => id)
                .filter((id) => id !== 'unknown')
                .toSorted((first, second) => first.localeCompare(second))
        );
    });
});
