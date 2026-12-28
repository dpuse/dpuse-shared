import { describe, expect, it, vi } from 'vitest';

import { AppError } from '@/errors';
import { DEFAULT_DELIMITED_TEXT_READING_CONFIG } from '@/component/dataView';
import type { SampleIssue } from '@/component/dataView';
import { canParserUseSetting, isCharacterTooLong, resolveDelimitedTextReadingConfig } from '@/component/module/tool';
import { constructIssueCollector, constructTextDecoder, countReplacementCharacters, findValueDelimiterIssue } from '@/component/module/tool';
import { listParserToolConfigs, loadReaderShared, loadTool, resolveParserToolConfig } from '@/component/module/tool';
import type { ParserConfig, TextDecoderLike, ToolConfig } from '@/component/module/tool';

// Only 'id', 'version' and 'parser' are read; the rest satisfies the shared module config shape.
function buildToolConfig(id: string, version: string, dataFormatIds?: ParserConfig['dataFormatIds']): ToolConfig {
    return {
        ...(dataFormatIds && { parser: { dataFormatIds } }),
        description: {},
        firstCreatedAt: null,
        icon: null,
        iconDark: null,
        id,
        label: {},
        lastUpdatedAt: null,
        status: null,
        statusId: null,
        typeId: 'tool',
        vendorAccountURL: null,
        vendorDocumentationURL: null,
        vendorHomeURL: null,
        version
    };
}

// Stands in for the decoder tool's module at the URL 'loadTool' imports it from. Its decoder only names the encoding it
// was asked for, which is all these tests need.
const decoderToolModule = vi.hoisted(() => {
    const constructedWith: unknown[] = [];
    const url = 'https://engine-eu.dpuse.app/tools/iconv-lite-decoder_v1.2.3/dpuse-tool-iconv-lite-decoder.es.js';
    class Tool {
        constructor(toolConfigs: unknown) {
            constructedWith.push(toolConfigs);
        }

        constructDecoder(encodingId: string): TextDecoderLike {
            return { decode: () => `decoded as ${encodingId}`, encoding: encodingId };
        }
    }
    return { constructedWith, Tool, url };
});
vi.mock(decoderToolModule.url, () => ({ Tool: decoderToolModule.Tool }));

// Stands in for the shared reader library's module at the URL 'loadReaderShared' imports it from.
const readerSharedModule = vi.hoisted(() => ({
    inferDataTypes: (): string => 'inferred',
    url: 'https://engine-eu.dpuse.app/tools/reader-shared_v2.0.0/dpuse-reader-shared.es.js'
}));
vi.mock(readerSharedModule.url, () => ({ inferDataTypes: readerSharedModule.inferDataTypes }));

describe('constructTextDecoder', () => {
    const toolConfigs = [buildToolConfig('dpuse-tool-iconv-lite-decoder', '1.2.3')];

    it("gives the browser's TextDecoder for an encoding it can read, without loading the decoder tool", async () => {
        const decoder = await constructTextDecoder('macroman', []);

        expect(decoder).toBeInstanceOf(TextDecoder);
        expect(decoder.decode(new Uint8Array([0x8a]))).toBe('ä');
    });

    it('gives a decoder from the decoder tool for an encoding the browser cannot read', async () => {
        const decoder = await constructTextDecoder('cp850', toolConfigs);

        expect(decoder.decode(new Uint8Array([0x84]))).toBe('decoded as cp850');
    });

    it('says the decoder tool was not found when it is not configured', async () => {
        await expect(constructTextDecoder('cp850', [])).rejects.toMatchObject({ message: "Tool 'iconv-lite-decoder' not found." });
    });

    it('hands an encoding neither can read, or a name the table does not know, to TextDecoder, which rejects it', async () => {
        await expect(constructTextDecoder('cp273', toolConfigs)).rejects.toThrow(RangeError);
        await expect(constructTextDecoder('not-an-encoding', toolConfigs)).rejects.toThrow(RangeError);
    });
});

describe('constructIssueCollector', () => {
    it('counts every issue and keeps the first 100, in the order found', () => {
        const { addIssue, summariseIssues } = constructIssueCollector();

        for (let lineNumber = 1; lineNumber <= 130; lineNumber++) addIssue({ id: 'CSV_QUOTE_NOT_CLOSED', lineNumber, severityId: 'error' } as SampleIssue);
        const { issueCount, issues } = summariseIssues();

        expect(issueCount).toBe(130);
        expect(issues.map((issue) => issue.lineNumber)).toEqual(Array.from({ length: 100 }, (_value, index) => index + 1));
    });

    it('reports none for a read with no issues', () => {
        expect(constructIssueCollector().summariseIssues()).toEqual({ issueCount: 0, issues: [] });
    });
});

describe('countReplacementCharacters', () => {
    it('counts the characters a decoder put in place of bytes it cannot read', () => {
        const text = new TextDecoder().decode(new Uint8Array([0x63, 0x61, 0x66, 0xe9, 0x2c, 0xe9, 0xe9])); // 'café,éé' in Windows-1252, read as UTF-8.

        expect(countReplacementCharacters(text)).toBe(3);
        expect(countReplacementCharacters('café')).toBe(0);
        expect(countReplacementCharacters('')).toBe(0);
    });
});

describe('loadTool', () => {
    it('constructs the tool with the tool configs, so it can load another tool', async () => {
        const toolConfigs = [buildToolConfig('dpuse-tool-iconv-lite-decoder', '1.2.3')];

        await loadTool(toolConfigs, 'iconv-lite-decoder');

        expect(decoderToolModule.constructedWith.at(-1)).toBe(toolConfigs);
    });

    it('reports the tool ids that were available when the tool is not configured', async () => {
        const toolConfigs = [buildToolConfig('dpuse-tool-d3-visualiser', '1.0.0')];

        await expect(loadTool(toolConfigs, 'missing-tool')).rejects.toThrow(AppError);
        await expect(loadTool(toolConfigs, 'missing-tool')).rejects.toMatchObject({
            data: { availableToolIds: ['dpuse-tool-d3-visualiser'], toolName: 'dpuse-tool-missing-tool' },
            locator: 'dpuse-shared.component.module.tool.loadTool',
            message: "Tool 'missing-tool' not found."
        });
    });

    it('names the tool and version when the module cannot be imported', async () => {
        const toolConfigs = [buildToolConfig('dpuse-tool-broken', '9.9.9')];

        await expect(loadTool(toolConfigs, 'broken')).rejects.toMatchObject({
            data: { toolName: 'dpuse-tool-broken', version: '9.9.9' },
            locator: 'dpuse-shared.component.module.tool.loadTool',
            message: "Failed to load tool 'dpuse-tool-broken' v9.9.9."
        });
    });
});

describe('loadReaderShared', () => {
    it('gives the module itself, from the folder and version its config names', async () => {
        const toolConfigs = [buildToolConfig('dpuse-tool-d3-visualiser', '1.0.0'), buildToolConfig('dpuse-reader-shared', '2.0.0')];

        const readerShared = await loadReaderShared(toolConfigs);

        expect(readerShared.inferDataTypes).toBe(readerSharedModule.inferDataTypes);
    });

    it('reports the ids that were available when the library is not configured', async () => {
        const toolConfigs = [buildToolConfig('dpuse-tool-d3-visualiser', '1.0.0')];

        await expect(loadReaderShared(toolConfigs)).rejects.toThrow(AppError);
        await expect(loadReaderShared(toolConfigs)).rejects.toMatchObject({
            data: { availableToolIds: ['dpuse-tool-d3-visualiser'] },
            locator: 'dpuse-shared.component.module.tool.loadReaderShared',
            message: "Module 'dpuse-reader-shared' not found."
        });
    });

    it('names the library and version when the module cannot be imported', async () => {
        const toolConfigs = [buildToolConfig('dpuse-reader-shared', '9.9.9')];

        await expect(loadReaderShared(toolConfigs)).rejects.toMatchObject({
            data: { url: 'https://engine-eu.dpuse.app/tools/reader-shared_v9.9.9/dpuse-reader-shared.es.js', version: '9.9.9' },
            locator: 'dpuse-shared.component.module.tool.loadReaderShared',
            message: "Failed to load module 'dpuse-reader-shared' v9.9.9."
        });
    });
});

describe('listParserToolConfigs', () => {
    const adaltas = buildToolConfig('dpuse-tool-adaltas-csv-reader', '1.0.0', ['dtv']);
    const jsonTool = buildToolConfig('dpuse-tool-json-parser', '1.0.0', ['json', 'jsonl']);
    const rust = buildToolConfig('dpuse-tool-rust-csv-core-parser', '1.0.0', ['dtv']);
    const visualiser = buildToolConfig('dpuse-tool-d3-visualiser', '1.0.0');

    it('lists the tools that read the format, sorted by id whatever order they arrive in', () => {
        expect(listParserToolConfigs([rust, jsonTool, visualiser, adaltas], 'dtv')).toEqual([adaltas, rust]);
        expect(listParserToolConfigs([adaltas, visualiser, jsonTool, rust], 'dtv')).toEqual([adaltas, rust]);
    });

    it('lists a tool for each format it reads', () => {
        expect(listParserToolConfigs([adaltas, jsonTool], 'json')).toEqual([jsonTool]);
        expect(listParserToolConfigs([adaltas, jsonTool], 'jsonl')).toEqual([jsonTool]);
    });

    it('lists nothing for a format no tool reads, or for a tool that has no parser', () => {
        expect(listParserToolConfigs([adaltas, visualiser], 'xlsx')).toEqual([]);
        expect(listParserToolConfigs([visualiser], 'dtv')).toEqual([]);
    });
});

describe('canParserUseSetting', () => {
    it('takes only the settings the parser lists, and none for a parser with no list or no config', () => {
        const parserConfig: ParserConfig = { dataFormatIds: ['dtv'], delimitedTextSettingIds: ['quotes'] };
        expect(canParserUseSetting(parserConfig, 'quotes')).toBe(true);
        expect(canParserUseSetting(parserConfig, 'trimSpaces')).toBe(false);
        expect(canParserUseSetting({ dataFormatIds: ['dtv'] }, 'quotes')).toBe(false);
        expect(canParserUseSetting(undefined, 'quotes')).toBe(false);
    });
});

describe('isCharacterTooLong', () => {
    it('measures a character in bytes of UTF-8 against the parser’s limit, and allows any with no limit', () => {
        const parserConfig: ParserConfig = { dataFormatIds: ['dtv'], maxCharacterByteLength: 1 };
        expect(isCharacterTooLong(parserConfig, "'")).toBe(false);
        expect(isCharacterTooLong(parserConfig, '’')).toBe(true);
        expect(isCharacterTooLong({ dataFormatIds: ['dtv'] }, '’')).toBe(false);
        expect(isCharacterTooLong(undefined, '’')).toBe(false);
    });
});

describe('resolveDelimitedTextReadingConfig', () => {
    const chosenConfig = { ...DEFAULT_DELIMITED_TEXT_READING_CONFIG, commentCharacter: '#', quoteCharacter: "'", skippedLineCount: 2 };

    it('keeps the settings the parser takes and puts the others back to their defaults', () => {
        const parserConfig: ParserConfig = { dataFormatIds: ['dtv'], delimitedTextSettingIds: ['commentCharacter', 'quotes'] };
        expect(resolveDelimitedTextReadingConfig(parserConfig, chosenConfig)).toEqual({ ...DEFAULT_DELIMITED_TEXT_READING_CONFIG, commentCharacter: '#', quoteCharacter: "'" });
    });

    it('gives no settings when every one is its default, or the parser takes none of those chosen', () => {
        const parserConfig: ParserConfig = { dataFormatIds: ['dtv'], delimitedTextSettingIds: ['trimSpaces'] };
        expect(resolveDelimitedTextReadingConfig(parserConfig, chosenConfig)).toBeUndefined();
        expect(resolveDelimitedTextReadingConfig(undefined, chosenConfig)).toBeUndefined();
        expect(resolveDelimitedTextReadingConfig({ dataFormatIds: ['dtv'], delimitedTextSettingIds: ['quotes'] }, DEFAULT_DELIMITED_TEXT_READING_CONFIG)).toBeUndefined();
    });

    it('leaves the escape character and relaxed quotes at their defaults when reading with no quote character', () => {
        const parserConfig: ParserConfig = { dataFormatIds: ['dtv'], delimitedTextSettingIds: ['quotes', 'relaxedQuotes'] };
        const config = { ...DEFAULT_DELIMITED_TEXT_READING_CONFIG, escapeCharacter: '\\', hasRelaxedQuotes: true, quoteCharacter: '' };
        expect(resolveDelimitedTextReadingConfig(parserConfig, config)).toEqual({ ...DEFAULT_DELIMITED_TEXT_READING_CONFIG, quoteCharacter: '' });
    });
});

describe('findValueDelimiterIssue', () => {
    it('finds no issue for a parser with no limits, or with no config', () => {
        expect(findValueDelimiterIssue({ dataFormatIds: ['dtv'] }, ['||'])).toBeUndefined();
        expect(findValueDelimiterIssue(undefined, ['||'])).toBeUndefined();
    });

    it('reports several delimiters unless the parser reads with several at once', () => {
        expect(findValueDelimiterIssue({ dataFormatIds: ['dtv'] }, ['|', ';'])).toEqual({ reasonId: 'tooMany' });
        expect(findValueDelimiterIssue({ allowsMultipleValueDelimiters: true, dataFormatIds: ['dtv'] }, ['|', ';'])).toBeUndefined();
    });

    it('measures a delimiter in bytes of UTF-8, so one character can be too long', () => {
        const parserConfig: ParserConfig = { dataFormatIds: ['dtv'], maxValueDelimiterByteLength: 1 };
        expect(findValueDelimiterIssue(parserConfig, ['|'])).toBeUndefined();
        expect(findValueDelimiterIssue(parserConfig, ['§'])).toEqual({ delimiter: '§', maxByteLength: 1, reasonId: 'tooLong' });
    });

    it('reports a character the parser does not allow, wherever it is in the delimiter', () => {
        const parserConfig: ParserConfig = { dataFormatIds: ['dtv'], disallowedValueDelimiterCharacters: ['\n', '"'] };
        expect(findValueDelimiterIssue(parserConfig, ['|"|'])).toEqual({ character: '"', delimiter: '|"|', reasonId: 'disallowedCharacter' });
    });

    it('reports the first delimiter with an issue', () => {
        const parserConfig: ParserConfig = { allowsMultipleValueDelimiters: true, dataFormatIds: ['dtv'], maxValueDelimiterByteLength: 2 };
        expect(findValueDelimiterIssue(parserConfig, ['||', '|||', '||||'])).toEqual({ delimiter: '|||', maxByteLength: 2, reasonId: 'tooLong' });
    });
});

describe('resolveParserToolConfig', () => {
    const adaltas = buildToolConfig('dpuse-tool-adaltas-csv-reader', '1.0.0', ['dtv']);
    const rust = buildToolConfig('dpuse-tool-rust-csv-core-parser', '1.0.0', ['dtv']);
    const jsonTool = buildToolConfig('dpuse-tool-json-parser', '1.0.0', ['json']);

    it('takes the format’s default tool when none is chosen', () => {
        expect(resolveParserToolConfig([adaltas, rust], 'dtv')).toBe(rust);
    });

    it('takes the first tool by id when the format has no default, or its default is not configured', () => {
        const otherJsonTool = buildToolConfig('dpuse-tool-another-json-parser', '1.0.0', ['json']);

        expect(resolveParserToolConfig([jsonTool, otherJsonTool], 'json')).toBe(otherJsonTool);
        expect(resolveParserToolConfig([adaltas, jsonTool], 'dtv')).toBe(adaltas);
    });

    it('takes the chosen tool, even when it is not the first', () => {
        expect(resolveParserToolConfig([adaltas, rust], 'dtv', 'dpuse-tool-rust-csv-core-parser')).toBe(rust);
    });

    it('takes the chosen tool over the default', () => {
        expect(resolveParserToolConfig([adaltas, rust], 'dtv', 'dpuse-tool-adaltas-csv-reader')).toBe(adaltas);
    });

    it('falls back to the default when the chosen one is no longer configured', () => {
        expect(resolveParserToolConfig([adaltas, rust], 'dtv', 'dpuse-tool-removed')).toBe(rust);
    });

    it('falls back to the default when the chosen one no longer reads the format', () => {
        expect(resolveParserToolConfig([adaltas, rust, jsonTool], 'dtv', 'dpuse-tool-json-parser')).toBe(rust);
    });

    it('fails, naming the format and the tools available, when no tool reads the format', () => {
        const toolConfigs = [adaltas, jsonTool];

        expect(() => resolveParserToolConfig(toolConfigs, 'xlsx')).toThrow(AppError);
        expect(() => resolveParserToolConfig(toolConfigs, 'xlsx')).toThrow(
            expect.objectContaining({
                data: { availableToolIds: ['dpuse-tool-adaltas-csv-reader', 'dpuse-tool-json-parser'], dataFormatId: 'xlsx' },
                locator: 'dpuse-shared.component.module.tool.resolveParserToolConfig',
                message: "No tool reads the 'xlsx' data format."
            }) as Error
        );
    });
});
