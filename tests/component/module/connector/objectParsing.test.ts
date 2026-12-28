// ── External Dependencies & Registrations
import { afterEach, describe, expect, it, vi } from 'vitest';

// ── DPUse Framework
import { constructTextDecoder } from '@/component/module/tool';
import { DEFAULT_DELIMITED_TEXT_READING_CONFIG } from '@/component/dataView';
import type { DelimitedTextReadingConfig } from '@/component/dataView';
import { loadTool } from '@/component/module/tool';
import { parseSampleRecords } from '@/component/module/connector';
import type { AuditObjectContentOptions, ParsedRecordsChunk, RetrieveRecordsSummary } from '@/component/module/connector';
import { auditObjectContentWithParser, buildPreviewObjectResult, countPreviewLines, indexObjectStructureWithParser } from '@/component/module/connector';
import type { ConvertedRecordsChunk, FilePreviewResult, ParseStreamSummary, StreamAudit, StructureIndex, ToolConfig } from '@/component/module/tool';
import { listObjectStructureEntriesWithParser, retrieveRecordsWithParser } from '@/component/module/connector';
import type { ParsedRecord, ReadingChoiceConfig } from '@/component/dataView';

// ── Mocks ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// Tools are loaded from the network, so each test supplies the ones it needs, by the id 'loadTool' takes. The decoder
// tool is one of them, so a test times its load through 'constructTextDecoder'.
const tools = vi.hoisted((): { byName: Record<string, unknown> } => ({ byName: {} }));
// The shared reader library is loaded from the network too. A test says what its functions return.
const readerShared = vi.hoisted(() => ({ completeStreamAudit: vi.fn(), inferDataTypes: vi.fn() }));
vi.mock('@/component/module/tool', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    constructTextDecoder: vi.fn(() => Promise.resolve(new TextDecoder())),
    loadReaderShared: vi.fn(() => Promise.resolve(readerShared)),
    loadTool: vi.fn((_toolConfigs: unknown, name: string) => Promise.resolve(tools.byName[name]))
}));

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

function buildToolConfig(id: string, dataFormatIds: ('dtv' | 'json')[]): ToolConfig {
    return {
        description: {},
        firstCreatedAt: null,
        icon: null,
        iconDark: null,
        id,
        label: {},
        lastUpdatedAt: null,
        parser: { dataFormatIds },
        status: null,
        statusId: null,
        typeId: 'tool',
        vendorAccountURL: null,
        vendorDocumentationURL: null,
        vendorHomeURL: null,
        version: '1.0.0'
    };
}

const ADALTAS = buildToolConfig('dpuse-tool-adaltas-csv-reader', ['dtv']);
const RUST = buildToolConfig('dpuse-tool-rust-csv-core-parser', ['dtv']);
const JSON_TOOL = buildToolConfig('dpuse-tool-json-parser', ['json']);
const TOOL_CONFIGS = [RUST, ADALTAS, JSON_TOOL];

// A JSON tool that maps structure, as its config's action names say.
const STRUCTURED_JSON_TOOL: ToolConfig = {
    ...buildToolConfig('dpuse-tool-streamparser-json-parser', ['json']),
    actionNames: ['buildStructureIndex', 'listStructureEntries', 'parseStream', 'parsePreview']
};
const STRUCTURED_TOOL_CONFIGS = [RUST, STRUCTURED_JSON_TOOL];
const LOCATOR = { endOffset: 20, startOffset: 4, state: undefined };

const RECORDS: ParsedRecord[] = [['a']];

function buildFilePreview(overrides: Partial<FilePreviewResult> = {}): FilePreviewResult {
    return {
        bytes: new Uint8Array(10),
        dataFormatId: 'dtv',
        dataFormatSourceId: 'default',
        decodedEncodingId: 'utf-8',
        encodingCandidates: undefined,
        encodingConfidenceLevel: 100,
        encodingId: 'utf-8',
        encodingSourceId: 'utf8Validation',
        fetchDuration: 0,
        fileTypeConfig: undefined,
        isComplete: true,
        readDuration: 0,
        replacementCharacterCount: 0,
        startDuration: 0,
        text: 'a,b\n1,2\n',
        ...overrides
    };
}

function buildStream(...pieces: string[]): { cancel: ReturnType<typeof vi.fn>; stream: ReadableStream<Uint8Array> } {
    const cancel = vi.fn();
    const encodedPieces = pieces.map((piece) => new TextEncoder().encode(piece));
    const stream = new ReadableStream<Uint8Array>(
        {
            cancel,
            pull(controller): void {
                const piece = encodedPieces.shift();
                if (piece == null) controller.close();
                else controller.enqueue(piece);
            }
        },
        { highWaterMark: 0 }
    );
    return { cancel, stream };
}

// A parser's read that yields the chunks given, then returns the summary. 'onStop' runs when the read ends, however it
// ends.
async function* buildParsing(summary: ParseStreamSummary, chunks: ParsedRecordsChunk[] = [], onStop?: () => void): AsyncGenerator<ParsedRecordsChunk, ParseStreamSummary> {
    try {
        for (const chunk of chunks) {
            await Promise.resolve(); // Hands each chunk over a turn later, as a parser reading a stream does.
            yield chunk;
        }
        return summary;
    } finally {
        onStop?.();
    }
}

async function* buildConverting(summary: ParseStreamSummary, chunks: ConvertedRecordsChunk[]): AsyncGenerator<ConvertedRecordsChunk, ParseStreamSummary> {
    for (const chunk of chunks) {
        await Promise.resolve(); // Hands each chunk over a turn later, as a parser reading a stream does.
        yield chunk;
    }
    return summary;
}

// The first chunk a retrieval hands over with the given tool as its parser.
async function retrieveFirstChunk(tool: object, options: object): Promise<unknown> {
    tools.byName['rust-csv-core-parser'] = tool;
    const retrieval = retrieveRecordsWithParser({
        options: options as never,
        requestWaitDuration: 0,
        signal: new AbortController().signal,
        stream: new ReadableStream(),
        toolConfigs: TOOL_CONFIGS
    });
    const firstChunk = await retrieval.next();
    return firstChunk.value;
}

const INFERENCE_SUMMARY = { columnConfigs: [{ id: 'a' }], hasHeaders: true };
const { inferDataTypes } = readerShared;
inferDataTypes.mockImplementation(() => INFERENCE_SUMMARY);

// What a parser hands back from 'auditStream', for the shared reader library to describe the columns from.
function buildStreamAudit(summary: ParseStreamSummary): StreamAudit {
    return { complete: vi.fn(), discard: vi.fn(), inferenceCounts: [], leadingRecord: ['a'], summary };
}

// A parser's audit of an item with no records, which returns its audit a turn later, as a parser reading a stream does.
async function* buildAuditing(streamAudit: StreamAudit): AsyncGenerator<{ recordCount: number }, StreamAudit> {
    await Promise.resolve();
    yield* [];
    return streamAudit;
}

function buildPreviewInput(filePreview: FilePreviewResult, choices: Partial<ReadingChoiceConfig> = {}, toolConfigs = TOOL_CONFIGS): Parameters<typeof buildPreviewObjectResult>[0] {
    const readingChoiceConfig = { dataFormatId: undefined, encodingId: undefined, hasHeaders: undefined, parserId: undefined, valueDelimiterId: undefined, ...choices };
    return {
        asAt: 1000,
        filePreview,
        readingChoiceConfig,
        sourceWaitDuration: 0,
        startDuration: 0,
        startedAt: performance.now(),
        toolConfigs
    };
}

function buildStructureIndex(overrides: Partial<StructureIndex> = {}): StructureIndex {
    const node = { checkpoints: [], childCount: 2, isComplete: true, isTableCandidate: true, keys: ['a'], kindId: 'list' as const, locator: LOCATOR, path: ['rows'] };
    return { byteCount: 10, isComplete: true, issues: [], nodes: [node], suggestedStructurePath: ['rows'], tableCandidateCount: 1, ...overrides };
}

// Makes the next tool load take 40 ms, as fetching a tool from the network does.
function delayDecoderLoad(): void {
    vi.mocked(constructTextDecoder).mockImplementationOnce(() => {
        vi.advanceTimersByTime(10);
        return Promise.resolve(new TextDecoder());
    });
}

function delayToolLoad(): void {
    vi.mocked(loadTool).mockImplementationOnce((_toolConfigs, name) => {
        vi.advanceTimersByTime(40);
        return Promise.resolve(tools.byName[name] as never);
    });
}

// Where the first record to end at or after 'searchFrom' ends, worked out a character at a time: the plain way, to
// check the audit's faster one against.
function findRecordEnd(text: string, searchFrom: number): number {
    let quoteIsOpen = false;
    for (let index = 0; index < text.length; index++) {
        const character = text[index];
        if (character === '"') quoteIsOpen = !quoteIsOpen;
        else if (!quoteIsOpen && index >= searchFrom && (character === '\n' || (character === '\r' && text[index + 1] !== '\n'))) return index + 1;
    }
    return text.length;
}

function buildStructuredAuditOptions(overrides: Partial<AuditObjectContentOptions> = {}): AuditObjectContentOptions {
    return {
        byteLimit: 100,
        chunkSize: undefined,
        dataFormatId: 'json',
        encodingId: 'utf-8',
        hasHeaders: true,
        parserId: undefined,
        path: '/a.json',
        stopSignal: new AbortController().signal,
        structurePath: ['rows'],
        supportsTransferableStreams: false,
        valueDelimiterId: undefined,
        ...overrides
    };
}

describe('countPreviewLines', () => {
    it('counts the last line and the empty line after a final line break, as the parsers do', () => {
        expect(countPreviewLines('a,b\n1,2\n', [], true)).toMatchObject({ emptyLineCount: 1, lineCount: 3 });
        expect(countPreviewLines('a,b\n1,2', [], true)).toMatchObject({ emptyLineCount: 0, lineCount: 2 });
        expect(countPreviewLines('', [], true)).toMatchObject({ emptyLineCount: 0, lineCount: 0 });
    });

    it('counts a carriage return and line feed together as one break, and a break inside quotes as a line', () => {
        expect(countPreviewLines('a\r\nb\r\n', [], true).lineCount).toBe(3);
        expect(countPreviewLines('"a\nb",c\n', [], true).lineCount).toBe(3);
    });

    it('adds no line or empty line for a break at the end of a preview cut short', () => {
        expect(countPreviewLines('a,b\n1,2\n', [], false)).toMatchObject({ emptyLineCount: 0, lineCount: 2 });
        expect(countPreviewLines('a,b\n1,', [], false)).toMatchObject({ emptyLineCount: 0, lineCount: 2 });
    });

    it('counts the records whose number of values differs from the first record’s, and no comments', () => {
        expect(countPreviewLines('', [['a', 'b'], ['1'], ['1', '2'], ['1', '2', '3']], true)).toMatchObject({ commentLineCount: 0, invalidFieldLengthCount: 2 });
    });

    it('counts the lines that start with the comment character, when there is one', () => {
        expect(countPreviewLines('#x\na,b\r\n#y\n1,#2\n', [], true, '#').commentLineCount).toBe(2);
        expect(countPreviewLines('#x\na,b\n', [], true).commentLineCount).toBe(0);
    });
});

describe('parseSampleRecords', () => {
    afterEach(() => {
        tools.byName = {};
    });

    it('parses delimited text again as UTF-8, with the tool and delimiter the sample was read with', async () => {
        const parsePreview = vi.fn().mockResolvedValue({ issues: [], parsedRecords: RECORDS, recordDelimiterId: '\n', valueDelimiterId: '|' });
        tools.byName['adaltas-csv-reader'] = { parsePreview };
        const sampleConfig = { dataFormatId: 'dtv' as const, parserId: 'dpuse-tool-adaltas-csv-reader', text: 'a|b\n', valueDelimiterId: '|' as const };

        const parsedRecords = await parseSampleRecords({ isComplete: true, sampleConfig, toolConfigs: TOOL_CONFIGS });

        expect(parsedRecords).toBe(RECORDS);
        expect(parsePreview).toHaveBeenCalledWith(new TextEncoder().encode('a|b\n'), { dataFormatId: 'dtv', encodingId: 'utf-8', isComplete: true, valueDelimiterIds: ['|'] });
    });

    it('parses delimited text again with the settings the sample was read with', async () => {
        const parsePreview = vi.fn().mockResolvedValue({ issues: [], parsedRecords: RECORDS, recordDelimiterId: '\n', valueDelimiterId: ',' });
        tools.byName['adaltas-csv-reader'] = { parsePreview };
        const delimitedTextReadingConfig = { ...DEFAULT_DELIMITED_TEXT_READING_CONFIG, skippedLineCount: 2 };
        const sampleConfig = {
            dataFormatId: 'dtv' as const,
            delimitedTextReadingConfig,
            parserId: 'dpuse-tool-adaltas-csv-reader',
            text: 'x\ny\na,b\n',
            valueDelimiterId: ',' as const
        };

        await parseSampleRecords({ isComplete: true, sampleConfig, toolConfigs: TOOL_CONFIGS });

        expect(parsePreview).toHaveBeenCalledWith(expect.any(Uint8Array), expect.objectContaining({ delimitedTextReadingConfig }));
    });

    it('parses a nested item again from the part the sample was read from, and has no records when no part was chosen', async () => {
        const parsePreview = vi.fn().mockResolvedValue({ issues: [], parsedRecords: RECORDS, recordDelimiterId: '\n', valueDelimiterId: undefined });
        tools.byName['json-parser'] = { parsePreview };
        const sampleConfig = { dataFormatId: 'json' as const, parserId: 'dpuse-tool-json-parser', structurePath: ['rows'], text: '{"rows":[1]}' };

        expect(await parseSampleRecords({ isComplete: false, sampleConfig, toolConfigs: TOOL_CONFIGS })).toBe(RECORDS);
        expect(parsePreview).toHaveBeenCalledWith(expect.any(Uint8Array), {
            dataFormatId: 'json',
            encodingId: 'utf-8',
            isComplete: false,
            structurePath: ['rows'],
            valueDelimiterIds: []
        });
        expect(await parseSampleRecords({ isComplete: false, sampleConfig: { ...sampleConfig, structurePath: undefined }, toolConfigs: TOOL_CONFIGS })).toEqual([]);
    });

    it('gives the records a sample already has, such as a table’s, which has no text to parse', async () => {
        const sampleConfig = { dataFormatId: undefined, parsedRecords: RECORDS, parserId: undefined, text: undefined };

        expect(await parseSampleRecords({ isComplete: true, sampleConfig, toolConfigs: TOOL_CONFIGS })).toBe(RECORDS);
    });

    it('has no records for a sample no tool read', async () => {
        const unread = { dataFormatId: 'dtv' as const, parserId: undefined, text: 'a\n' };
        const unknownFormat = { dataFormatId: 'unknown' as const, parserId: 'dpuse-tool-json-parser', text: 'a' };

        expect(await parseSampleRecords({ isComplete: true, sampleConfig: unread, toolConfigs: TOOL_CONFIGS })).toEqual([]);
        expect(await parseSampleRecords({ isComplete: true, sampleConfig: unknownFormat, toolConfigs: TOOL_CONFIGS })).toEqual([]);
    });
});

describe('objectParsing', () => {
    afterEach(() => {
        tools.byName = {};
        inferDataTypes.mockClear();
        readerShared.completeStreamAudit.mockReset().mockReturnValue({ columnConfigs: [], hasHeaders: false });
    });

    describe('buildPreviewObjectResult', () => {
        it('parses the preview’s bytes with the format’s default tool, in the encoding they were decoded with, and infers its types', async () => {
            const parsePreview = vi.fn().mockResolvedValue({ issues: [], parsedRecords: RECORDS, recordDelimiterId: '\n', valueDelimiterId: ';' });
            tools.byName['rust-csv-core-parser'] = { parsePreview };
            const filePreview = buildFilePreview({ decodedEncodingId: 'windows-1252' });

            const result = await buildPreviewObjectResult(buildPreviewInput(filePreview));

            expect(parsePreview).toHaveBeenCalledOnce();
            expect(parsePreview).toHaveBeenCalledWith(filePreview.bytes, expect.objectContaining({ dataFormatId: 'dtv', encodingId: 'windows-1252', isComplete: true }));
            expect(result).toMatchObject({
                contentAuditConfig: { asAt: 1000, byteCount: 10, columns: INFERENCE_SUMMARY.columnConfigs, isComplete: true, recordCount: 0 },
                sampleConfig: { parsedRecords: RECORDS, size: 10, text: 'a,b\n1,2\n' },
                readingConfig: { dataFormatId: 'dtv', hasHeaders: true, parserId: 'dpuse-tool-rust-csv-core-parser', recordDelimiterId: '\n', valueDelimiterId: ';' }
            });
        });

        it('parses the sample again with the settings chosen for delimited text, detects without them, and keeps them with the sample', async () => {
            const parsePreview = vi.fn().mockResolvedValue({ issues: [], parsedRecords: RECORDS, recordDelimiterId: '\n', valueDelimiterId: ',' });
            tools.byName['rust-csv-core-parser'] = { parsePreview };
            const delimitedTextReadingConfig = { ...DEFAULT_DELIMITED_TEXT_READING_CONFIG, commentCharacter: '#' };

            const result = await buildPreviewObjectResult(buildPreviewInput(buildFilePreview({ text: '#x\na,b\n' }), { delimitedTextReadingConfig }));

            expect(parsePreview).toHaveBeenCalledTimes(2);
            expect(parsePreview.mock.calls[0]?.[1]).toMatchObject({ delimitedTextReadingConfig: undefined });
            expect(parsePreview.mock.calls[1]?.[1]).toMatchObject({ delimitedTextReadingConfig });
            expect(result.sampleConfig.delimitedTextReadingConfig).toBe(delimitedTextReadingConfig);
            expect(result.contentAuditConfig.commentLineCount).toBe(1);
        });

        it.each([
            ['a parsed item', 'dtv', 'a,b\n1,2\n'],
            ['an item no tool reads yet', 'xml', '<a/>']
        ] as const)(
            'keeps in the reading of %s how its format and encoding were found with every encoding detected, and in the sample how its text was decoded',
            async (_description, dataFormatId, text) => {
                tools.byName['rust-csv-core-parser'] = {
                    parsePreview: vi.fn().mockResolvedValue({ issues: [], parsedRecords: RECORDS, recordDelimiterId: '\n', valueDelimiterId: ',' })
                };
                const encodingCandidates = [
                    { confidenceLevel: 0.46, id: 'windows-1251' as const },
                    { confidenceLevel: 0.43, id: 'maccyrillic' as const }
                ];
                const filePreview = buildFilePreview({
                    dataFormatId,
                    dataFormatSourceId: 'jsonSyntax',
                    encodingCandidates,
                    encodingSourceId: 'detection',
                    replacementCharacterCount: 3,
                    text
                });

                const result = await buildPreviewObjectResult(buildPreviewInput(filePreview));

                expect(result.readingConfig).toMatchObject({ dataFormatSourceId: 'jsonSyntax', encodingSourceId: 'detection' });
                expect(result.sampleConfig).toMatchObject({ decodedEncodingId: 'utf-8', replacementCharacterCount: 3 });
                expect(result.readingConfig.encodingCandidates).toEqual(encodingCandidates); // Saved with the data view, so it can still say what else the text could have been.
            }
        );

        it('parses the sample with the tool the user chose, but reports the default tool in the reading', async () => {
            const chosenRecords: ParsedRecord[] = [['chosen']];
            const adaltasParsePreview = vi.fn().mockResolvedValue({ issues: [], parsedRecords: chosenRecords, recordDelimiterId: '\n', valueDelimiterId: ',' });
            const rustParsePreview = vi.fn().mockResolvedValue({ issues: [], parsedRecords: RECORDS, recordDelimiterId: '\n', valueDelimiterId: ',' });
            tools.byName['adaltas-csv-reader'] = { parsePreview: adaltasParsePreview };
            tools.byName['rust-csv-core-parser'] = { parsePreview: rustParsePreview };

            const result = await buildPreviewObjectResult(buildPreviewInput(buildFilePreview(), { parserId: 'dpuse-tool-adaltas-csv-reader' }));

            expect(result.sampleConfig).toMatchObject({ parsedRecords: chosenRecords, parserId: 'dpuse-tool-adaltas-csv-reader' });
            expect(result.readingConfig.parserId).toBe('dpuse-tool-rust-csv-core-parser');
        });

        it('parses the sample in the format the user chose, but reports the detected format in the reading', async () => {
            const jsonParsePreview = vi.fn().mockResolvedValue({ issues: [], parsedRecords: RECORDS, recordDelimiterId: '\n', valueDelimiterId: undefined });
            const rustParsePreview = vi.fn().mockResolvedValue({ issues: [], parsedRecords: RECORDS, recordDelimiterId: '\n', valueDelimiterId: ',' });
            tools.byName['json-parser'] = { parsePreview: jsonParsePreview };
            tools.byName['rust-csv-core-parser'] = { parsePreview: rustParsePreview };

            const filePreview = buildFilePreview({ dataFormatId: 'json', text: '[1]' });

            const result = await buildPreviewObjectResult(buildPreviewInput(filePreview, { dataFormatId: 'dtv' }));

            expect(rustParsePreview).toHaveBeenCalledWith(filePreview.bytes, expect.objectContaining({ dataFormatId: 'dtv' }));
            expect(result.readingConfig).toMatchObject({ dataFormatId: 'json', parserId: 'dpuse-tool-json-parser', valueDelimiterId: undefined });
            expect(result.sampleConfig).toMatchObject({ dataFormatId: 'dtv', parserId: 'dpuse-tool-rust-csv-core-parser', recordDelimiterId: '\n', valueDelimiterId: ',' }); // How the sample was read, for audits and loads.
        });

        it('parses once when nothing that affects parsing was chosen', async () => {
            const parsePreview = vi.fn().mockResolvedValue({ issues: [], parsedRecords: RECORDS, recordDelimiterId: '\n', valueDelimiterId: ',' });
            tools.byName['rust-csv-core-parser'] = { parsePreview };

            await buildPreviewObjectResult(buildPreviewInput(buildFilePreview(), { encodingId: 'windows-1252', hasHeaders: false }));

            expect(parsePreview).toHaveBeenCalledOnce();
        });

        it('reads delimited text with no delimiter found as comma-delimited, parsing it again with the comma', async () => {
            const parsePreview = vi
                .fn()
                .mockResolvedValueOnce({ issues: [], parsedRecords: [], recordDelimiterId: '\n', valueDelimiterId: undefined })
                .mockResolvedValueOnce({ issues: [], parsedRecords: RECORDS, recordDelimiterId: '\n', valueDelimiterId: undefined });
            tools.byName['rust-csv-core-parser'] = { parsePreview };

            const result = await buildPreviewObjectResult(buildPreviewInput(buildFilePreview({ text: 'Ada\nGrace\n' })));

            expect(parsePreview).toHaveBeenCalledTimes(2);
            expect(parsePreview.mock.calls[1]?.[1]).toMatchObject({ valueDelimiterIds: [','] });
            expect(result).toMatchObject({ sampleConfig: { parsedRecords: RECORDS }, readingConfig: { valueDelimiterId: ',' } });
        });

        it('parses the sample only with the value delimiter the user chose, but reports the detected delimiter in the reading', async () => {
            const parsePreview = vi
                .fn()
                .mockResolvedValueOnce({ issues: [], parsedRecords: RECORDS, recordDelimiterId: '\n', valueDelimiterId: ',' })
                .mockResolvedValueOnce({ issues: [], parsedRecords: RECORDS, recordDelimiterId: '\n', valueDelimiterId: undefined });
            tools.byName['rust-csv-core-parser'] = { parsePreview };

            const result = await buildPreviewObjectResult(buildPreviewInput(buildFilePreview(), { valueDelimiterId: '|' }));

            expect(parsePreview).toHaveBeenCalledTimes(2);
            expect(parsePreview.mock.calls[1]?.[1]).toMatchObject({ valueDelimiterIds: ['|'] });
            expect(result.readingConfig.valueDelimiterId).toBe(',');
            expect(result.sampleConfig.valueDelimiterId).toBe('|');
        });

        it('leaves the value delimiter undefined for a format that is not delimited, and parses it once', async () => {
            const parsePreview = vi.fn().mockResolvedValue({ issues: [], parsedRecords: RECORDS, recordDelimiterId: '\n', valueDelimiterId: undefined });
            tools.byName['json-parser'] = { parsePreview };

            const { contentAuditConfig, readingConfig } = await buildPreviewObjectResult(buildPreviewInput(buildFilePreview({ dataFormatId: 'json', text: '[1]' })));

            expect(parsePreview).toHaveBeenCalledOnce();
            expect(readingConfig).toMatchObject({ dataFormatId: 'json', parserId: 'dpuse-tool-json-parser', valueDelimiterId: undefined });
            expect(contentAuditConfig.lineCount).toBeUndefined(); // Only delimited text is counted in lines.
        });

        it('counts the lines, the empty line and the uneven records of delimited text, as a streamed audit does', async () => {
            const parsedRecords = [['a', 'b'], ['1', '2'], ['3']];
            tools.byName['rust-csv-core-parser'] = { parsePreview: vi.fn().mockResolvedValue({ issues: [], parsedRecords, recordDelimiterId: '\n', valueDelimiterId: ',' }) };

            const { contentAuditConfig } = await buildPreviewObjectResult(buildPreviewInput(buildFilePreview({ text: 'a,b\n1,2\n3\n' })));

            expect(contentAuditConfig).toMatchObject({ commentLineCount: 0, emptyLineCount: 1, invalidFieldLengthCount: 1, lineCount: 4 });
        });

        it("reports the preview's issues and unreadable characters in the first audit, keeping the first 100 issues and counting them all", async () => {
            const issues = Array.from({ length: 120 }, (_value, index) => ({ id: 'CSV_QUOTE_NOT_CLOSED', lineNumber: index + 1, severityId: 'error' }));
            tools.byName['rust-csv-core-parser'] = { parsePreview: vi.fn().mockResolvedValue({ issues, parsedRecords: RECORDS, recordDelimiterId: '\n', valueDelimiterId: ',' }) };

            const { contentAuditConfig, sampleConfig } = await buildPreviewObjectResult(buildPreviewInput(buildFilePreview({ replacementCharacterCount: 7 })));

            expect(contentAuditConfig).toMatchObject({ issueCount: 120, replacementCharacterCount: 7 });
            expect(contentAuditConfig.issues).toEqual(issues.slice(0, 100));
            expect(sampleConfig.issues).toHaveLength(120); // The sample keeps every one, because each can be shown on its line.
        });

        it('passes on whether the preview holds the whole item', async () => {
            const parsePreview = vi.fn().mockResolvedValue({ issues: [], parsedRecords: RECORDS, recordDelimiterId: '\n', valueDelimiterId: ',' });
            tools.byName['rust-csv-core-parser'] = { parsePreview };

            const { contentAuditConfig } = await buildPreviewObjectResult(buildPreviewInput(buildFilePreview({ isComplete: false })));

            expect(parsePreview).toHaveBeenCalledWith(expect.any(Uint8Array), expect.objectContaining({ isComplete: false }));
            expect(inferDataTypes).toHaveBeenCalledWith(RECORDS, undefined, undefined, false);
            expect(contentAuditConfig.isComplete).toBe(false);
        });

        it('reports an empty file as delimited text with no rows, read with the defaults', async () => {
            const filePreview = buildFilePreview({ bytes: new Uint8Array(0), dataFormatId: undefined, text: undefined });
            const result = await buildPreviewObjectResult(buildPreviewInput(filePreview));

            expect(result).toMatchObject({
                contentAuditConfig: { byteCount: 0, isComplete: true, issueCount: 1, issues: [{ id: 'empty', severityId: 'info' }], recordCount: 0 },
                sampleConfig: { issues: [{ id: 'empty', severityId: 'info' }], parsedRecords: [], size: 0 },
                readingConfig: { dataFormatId: 'dtv', hasHeaders: false, recordDelimiterId: '\n', valueDelimiterId: ',' }
            });
            expect(result.readingConfig.parserId).toBeUndefined();
        });

        it('keeps the text of a format no tool reads yet, without parsing it', async () => {
            const result = await buildPreviewObjectResult(buildPreviewInput(buildFilePreview({ dataFormatId: 'xml', text: '<a/>' })));

            expect(result).toMatchObject({ sampleConfig: { parsedRecords: [], text: '<a/>' }, readingConfig: { dataFormatId: 'xml', valueDelimiterId: undefined } });
            expect(result.readingConfig.parserId).toBeUndefined();
        });

        it("reports a type the app cannot read as 'unknown'", async () => {
            const result = await buildPreviewObjectResult(buildPreviewInput(buildFilePreview({ dataFormatId: undefined, text: undefined })));

            expect(result).toMatchObject({ sampleConfig: { text: undefined }, readingConfig: { dataFormatId: 'unknown' } });
        });

        it('hands inference the columns and header record the source states, and marks the reading as declared', async () => {
            const parsePreview = vi.fn().mockResolvedValue({ issues: [], parsedRecords: RECORDS, recordDelimiterId: '\n', valueDelimiterId: undefined });
            tools.byName['rust-csv-core-parser'] = { parsePreview };
            const declaredColumnConfigs = [{ dataSubtypeId: undefined, dataTypeId: 'numeric' as const, label: 'Amount', name: 'amount' }];
            const declaredReadingConfig = { dataFormatId: 'dtv' as const, encodingId: 'utf-8', hasHeaders: true, valueDelimiterId: ';' as const };

            const filePreview = buildFilePreview({ encodingId: 'windows-1252' });

            const result = await buildPreviewObjectResult({ ...buildPreviewInput(filePreview, { valueDelimiterId: ',' }), declaredColumnConfigs, declaredReadingConfig });

            expect(inferDataTypes).toHaveBeenCalledWith(RECORDS, true, declaredColumnConfigs, true);
            expect(parsePreview).toHaveBeenCalledWith(expect.any(Uint8Array), expect.objectContaining({ valueDelimiterIds: [';'] })); // The source's delimiter, not the one given.
            expect(result.readingConfig).toMatchObject({
                dataFormatSourceId: undefined,
                encodingId: 'utf-8',
                encodingSourceId: undefined,
                isDeclared: true,
                valueDelimiterId: ';'
            });
        });

        it('marks an empty item from a source that says how it is read as declared', async () => {
            const emptyFilePreview = buildFilePreview({ bytes: new Uint8Array(0) });
            const result = await buildPreviewObjectResult({
                ...buildPreviewInput(emptyFilePreview),
                declaredReadingConfig: { dataFormatId: 'dtv', encodingId: 'utf-8', hasHeaders: true, valueDelimiterId: ',' }
            });

            expect(result.readingConfig.isDeclared).toBe(true);
        });

        it('leaves the header record to detection when the source does not state it', async () => {
            tools.byName['rust-csv-core-parser'] = {
                parsePreview: vi.fn().mockResolvedValue({ issues: [], parsedRecords: RECORDS, recordDelimiterId: '\n', valueDelimiterId: ',' })
            };

            const result = await buildPreviewObjectResult(buildPreviewInput(buildFilePreview()));

            expect(inferDataTypes).toHaveBeenCalledWith(RECORDS, undefined, undefined, true);
            expect(result.readingConfig.isDeclared).toBe(false);
        });

        it('times getting ready, waiting for the item, the parser and the column audit apart in the first audit', async () => {
            vi.useFakeTimers();
            delayToolLoad();
            tools.byName['rust-csv-core-parser'] = {
                parsePreview: vi.fn(() => {
                    vi.advanceTimersByTime(30); // The parser reads for 30 ms.
                    return Promise.resolve({ issues: [], parsedRecords: RECORDS, recordDelimiterId: '\n', valueDelimiterId: ',' });
                })
            };
            inferDataTypes.mockImplementationOnce(() => {
                vi.advanceTimersByTime(50); // The auditor takes 50 ms.
                return INFERENCE_SUMMARY;
            });

            const previewInput = buildPreviewInput(buildFilePreview({ fetchDuration: 20, readDuration: 5, startDuration: 5 })); // The previewer fetched the item for 20 ms, loaded its decoder for 5 ms and read the text for 5 ms.
            const { contentAuditConfig } = await buildPreviewObjectResult({ ...previewInput, sourceWaitDuration: 15, startDuration: 10 }); // The connector waited 15 ms for the item's resource and took 10 ms to load the previewer.
            vi.useRealTimers();

            expect(contentAuditConfig.startDuration).toBeCloseTo(55, 0); // The previewer's load, its decoder's, then the parser's.
            expect(contentAuditConfig.sourceWaitDuration).toBe(35);
            expect(contentAuditConfig.parseDuration).toBeCloseTo(35, 0); // The previewer reading the text, then the parser.
            expect(contentAuditConfig.columnAuditDuration).toBeCloseTo(50, 0);
        });
    });

    describe('retrieveRecordsWithParser', () => {
        const RETRIEVE_OPTIONS = { chunkSize: 500, dataFormatId: 'dtv', encodingId: 'utf-8', parserId: 'dpuse-tool-rust-csv-core-parser', path: '/a.csv', valueDelimiterId: ';' };
        const SUMMARY = {
            byteCount: 1,
            commentLineCount: 0,
            emptyLineCount: 0,
            issueCount: 0,
            issues: [],
            lineCount: 1,
            nonUniformRecordCount: 0,
            recordCount: 1,
            replacementCharacterCount: 0
        };

        it('streams the item through the tool that read its preview, then returns its summary', async () => {
            const chunks: ParsedRecordsChunk[] = [
                { records: RECORDS, typeId: 'parsingRecordArray' },
                { records: [...RECORDS, ...RECORDS], typeId: 'parsingRecordArray' }
            ];
            const parseStream = vi.fn(() => buildParsing(SUMMARY, chunks));
            tools.byName['rust-csv-core-parser'] = { parseStream };
            const stream = new ReadableStream<Uint8Array>();
            const signal = new AbortController().signal;

            const retrieval = retrieveRecordsWithParser({ options: RETRIEVE_OPTIONS as never, requestWaitDuration: 0, signal, stream, toolConfigs: TOOL_CONFIGS });
            const receivedChunks: unknown[] = [];
            let result = await retrieval.next();
            while (result.done !== true) {
                receivedChunks.push(result.value);
                result = await retrieval.next();
            }

            expect(receivedChunks).toEqual(chunks.map((chunk) => ({ ...chunk, byteCount: 0 }))); // This parser reads none of the stream.
            // The parser's counts of lines and bytes are for an audit. What it could not read, and its uneven records, are
            // passed on, for a load to report.
            expect(result.value).toEqual({
                invalidFieldLengthCount: 0,
                issueCount: 0,
                issues: [],
                parseDuration: expect.any(Number) as number,
                recordCount: 1,
                replacementCharacterCount: 0,
                sourceWaitDuration: expect.any(Number) as number,
                startDuration: expect.any(Number) as number
            });
            expect(parseStream).toHaveBeenCalledWith(expect.any(ReadableStream), {
                abortSignal: signal,
                chunkSize: 500,
                dataFormatId: 'dtv',
                encodingId: 'utf-8',
                valueDelimiterId: ';'
            });
        });

        it('hands a load its values typed when the parser can read them as their columns’ types', async () => {
            const convertedChunk: ConvertedRecordsChunk = { columns: [{ typeId: 'text', values: ['a'] }], headerRecord: ['Name'], invalidValueCounts: [0], recordCount: 1 };
            const convertStream = vi.fn(() => buildConverting(SUMMARY, [convertedChunk]));
            const parseStream = vi.fn(() => buildParsing(SUMMARY));
            tools.byName['rust-csv-core-parser'] = { convertStream, parseStream };
            const typedColumns = { columnConfigs: [], hasHeaders: true, requiresArrowColumns: true };
            const signal = new AbortController().signal;

            const retrieval = retrieveRecordsWithParser({
                options: { ...RETRIEVE_OPTIONS, typedColumns } as never,
                requestWaitDuration: 0,
                signal,
                stream: new ReadableStream(),
                toolConfigs: TOOL_CONFIGS
            });
            const firstChunk = await retrieval.next();
            const result = await retrieval.next();

            expect(firstChunk.value).toEqual({ ...convertedChunk, byteCount: 0, typeId: 'convertedColumnArray' });
            expect(result.value).toMatchObject({ recordCount: 1 });
            expect(convertStream).toHaveBeenCalledWith(expect.any(ReadableStream), {
                abortSignal: signal,
                chunkSize: 500,
                columnConfigs: [],
                dataFormatId: 'dtv',
                encodingId: 'utf-8',
                hasHeaders: true,
                requiresArrowColumns: true,
                valueDelimiterId: ';'
            });
            expect(parseStream).not.toHaveBeenCalled();
        });

        it('hands over records when the parser cannot read values as their columns’ types, or the caller is not a load', async () => {
            const chunks: ParsedRecordsChunk[] = [{ records: RECORDS, typeId: 'parsingRecordArray' }];
            const convertStream = vi.fn(() => buildConverting(SUMMARY, []));
            const typedColumns = { columnConfigs: [], hasHeaders: true };

            const withoutConverter = await retrieveFirstChunk({ parseStream: () => buildParsing(SUMMARY, chunks) }, { ...RETRIEVE_OPTIONS, typedColumns });
            const withoutTypedColumns = await retrieveFirstChunk({ convertStream, parseStream: () => buildParsing(SUMMARY, chunks) }, RETRIEVE_OPTIONS);

            expect(withoutConverter).toMatchObject({ records: RECORDS, typeId: 'parsingRecordArray' });
            expect(withoutTypedColumns).toMatchObject({ records: RECORDS, typeId: 'parsingRecordArray' });
            expect(convertStream).not.toHaveBeenCalled();
        });

        it('gives each chunk the bytes the parser has read so far', async () => {
            const stream = new ReadableStream<Uint8Array>({
                start(controller): void {
                    controller.enqueue(new Uint8Array(3));
                    controller.enqueue(new Uint8Array(5));
                    controller.close();
                }
            });
            // Reads one piece of the stream before handing over each chunk.
            async function* parseStream(parsedStream: ReadableStream<Uint8Array>): AsyncGenerator<ParsedRecordsChunk, ParseStreamSummary> {
                const reader = parsedStream.getReader();
                await reader.read();
                yield { records: RECORDS, typeId: 'parsingRecordArray' };
                await reader.read();
                yield { records: RECORDS, typeId: 'parsingRecordArray' };
                return SUMMARY;
            }
            tools.byName['rust-csv-core-parser'] = { parseStream };

            const retrieval = retrieveRecordsWithParser({
                options: RETRIEVE_OPTIONS as never,
                requestWaitDuration: 0,
                signal: new AbortController().signal,
                stream,
                toolConfigs: TOOL_CONFIGS
            });
            const byteCounts: (number | undefined)[] = [];
            let result = await retrieval.next();
            while (result.done !== true) {
                byteCounts.push(result.value.byteCount);
                result = await retrieval.next();
            }

            expect(byteCounts).toEqual([3, 8]);
        });

        it("times loading the parser and the parser apart from the wait for the item, its request included, and the receiver's time", async () => {
            vi.useFakeTimers();
            delayToolLoad();
            const stream = new ReadableStream<Uint8Array>({
                async pull(controller): Promise<void> {
                    await new Promise((resolve) => setTimeout(resolve, 100)); // The item takes 100 ms to arrive.
                    controller.enqueue(new Uint8Array([1]));
                    controller.close();
                }
            });
            tools.byName['rust-csv-core-parser'] = {
                parseStream: vi.fn(async function* (sourceStream: ReadableStream<Uint8Array>): AsyncGenerator<ParsedRecordsChunk, ParseStreamSummary> {
                    const reader = sourceStream.getReader();
                    let result = await reader.read();
                    while (!result.done) result = await reader.read();
                    vi.advanceTimersByTime(30); // The parser reads for 30 ms.
                    yield { records: RECORDS, typeId: 'parsingRecordArray' };
                    return SUMMARY;
                })
            };

            const retrieval = retrieveRecordsWithParser({
                options: RETRIEVE_OPTIONS as never,
                requestWaitDuration: 25,
                signal: new AbortController().signal,
                stream,
                toolConfigs: TOOL_CONFIGS
            });
            const firstChunk = retrieval.next();
            await vi.advanceTimersByTimeAsync(100);
            await firstChunk;
            vi.advanceTimersByTime(50); // The receiver holds the chunk for 50 ms, such as a store writing it.
            const result = await retrieval.next();
            vi.useRealTimers();

            expect(result.value).toMatchObject({ recordCount: 1 });
            expect((result.value as RetrieveRecordsSummary).startDuration).toBeCloseTo(40, 0);
            expect((result.value as RetrieveRecordsSummary).parseDuration).toBeCloseTo(30, 0);
            expect((result.value as RetrieveRecordsSummary).sourceWaitDuration).toBeGreaterThanOrEqual(125); // The 25 ms the request took to answer, then the item's 100 ms.
        });

        it('times the values a parser converts apart from its parsing', async () => {
            vi.useFakeTimers();
            tools.byName['rust-csv-core-parser'] = {
                parseStream: vi.fn(async function* (sourceStream: ReadableStream<Uint8Array>): AsyncGenerator<ParsedRecordsChunk, ParseStreamSummary> {
                    await sourceStream.getReader().read();
                    vi.advanceTimersByTime(30); // The parser reads for 30 ms, 10 ms of it converting the values.
                    yield { records: RECORDS, typeId: 'parsingRecordArray' };
                    return { ...SUMMARY, conversionDuration: 10 };
                })
            };

            const retrieval = retrieveRecordsWithParser({
                options: RETRIEVE_OPTIONS as never,
                requestWaitDuration: 0,
                signal: new AbortController().signal,
                stream: new ReadableStream<Uint8Array>({
                    start: (controller) => {
                        controller.close();
                    }
                }),
                toolConfigs: TOOL_CONFIGS
            });
            await retrieval.next();
            const result = await retrieval.next();
            vi.useRealTimers();

            expect((result.value as RetrieveRecordsSummary).conversionDuration).toBe(10);
            expect((result.value as RetrieveRecordsSummary).parseDuration).toBeCloseTo(20, 0);
        });

        it('loads the decoder for an encoding the browser cannot read while getting ready, so the parser does not wait for it', async () => {
            vi.useFakeTimers();
            delayDecoderLoad();
            tools.byName['rust-csv-core-parser'] = { parseStream: vi.fn(() => buildParsing(SUMMARY)) };

            const retrieval = retrieveRecordsWithParser({
                options: { ...RETRIEVE_OPTIONS, encodingId: 'armscii-8' } as never,
                requestWaitDuration: 0,
                signal: new AbortController().signal,
                stream: new ReadableStream(),
                toolConfigs: TOOL_CONFIGS
            });
            const result = await retrieval.next();
            vi.useRealTimers();

            expect(constructTextDecoder).toHaveBeenCalledWith('armscii-8', TOOL_CONFIGS);
            expect((result.value as RetrieveRecordsSummary).startDuration).toBeCloseTo(10, 0);
        });

        it('fails for an item with no encoding or value delimiter, because only a file has them', async () => {
            const retrieval = retrieveRecordsWithParser({
                options: { ...RETRIEVE_OPTIONS, encodingId: undefined } as never,
                requestWaitDuration: 0,
                signal: new AbortController().signal,
                stream: new ReadableStream(),
                toolConfigs: TOOL_CONFIGS
            });

            await expect(retrieval.next()).rejects.toThrow("'/a.csv' has no encoding or value delimiter, which a parser needs to read it.");
        });

        it('stops the parser when the receiver stops reading', async () => {
            const onStop = vi.fn();
            const chunks: ParsedRecordsChunk[] = [
                { records: RECORDS, typeId: 'parsingRecordArray' },
                { records: RECORDS, typeId: 'parsingRecordArray' }
            ];
            tools.byName['rust-csv-core-parser'] = { parseStream: vi.fn(() => buildParsing(SUMMARY, chunks, onStop)) };

            const retrieval = retrieveRecordsWithParser({
                options: RETRIEVE_OPTIONS as never,
                requestWaitDuration: 0,
                signal: new AbortController().signal,
                stream: new ReadableStream(),
                toolConfigs: TOOL_CONFIGS
            });
            for await (const chunk of retrieval) {
                expect(chunk).toMatchObject({ records: RECORDS });
                break; // Stops after the first chunk, as a store does when its write fails.
            }

            expect(onStop).toHaveBeenCalledOnce();
        });
    });

    describe('auditObjectContentWithParser', () => {
        const SUMMARY = {
            byteCount: 9,
            commentLineCount: 1,
            emptyLineCount: 2,
            issueCount: 0,
            issues: [],
            lineCount: 5,
            nonUniformRecordCount: 3,
            recordCount: 4,
            replacementCharacterCount: 0
        };

        function runAudit(
            hasHeaders: boolean | undefined,
            stream = new ReadableStream<Uint8Array>({
                start: (controller) => {
                    controller.close();
                }
            }),
            auditOptions: { byteLimit?: number; delimitedTextReadingConfig?: DelimitedTextReadingConfig; encodingId?: string; stopSignal?: AbortSignal } = {},
            auditedHasHeaders = hasHeaders === true // What the auditor finds. It checks again when the preview found no header.
        ) {
            readerShared.completeStreamAudit.mockReturnValue({ columnConfigs: [{ id: 'a' }], hasHeaders: auditedHasHeaders });
            const streamAudit = buildStreamAudit(SUMMARY);
            const parsedBytes: number[] = [];
            const auditStream = vi.fn(async function* (sourceStream: ReadableStream<Uint8Array>): AsyncGenerator<{ recordCount: number }, StreamAudit> {
                const reader = sourceStream.getReader();
                let result = await reader.read();
                while (!result.done) {
                    parsedBytes.push(...result.value); // Reads the stream through, as a parser does.
                    result = await reader.read();
                }
                yield { recordCount: 1 };
                yield { recordCount: 2 };
                return streamAudit;
            });
            tools.byName['rust-csv-core-parser'] = { auditStream };
            const onProgress = vi.fn();
            const audit = auditObjectContentWithParser({
                onProgress,
                options: {
                    chunkSize: undefined,
                    dataFormatId: 'dtv',
                    encodingId: 'utf-8',
                    hasHeaders,
                    parserId: undefined,
                    path: '/a.csv',
                    valueDelimiterId: ',',
                    ...auditOptions
                } as never,
                requestWaitDuration: 0,
                signal: new AbortController().signal,
                stream,
                toolConfigs: TOOL_CONFIGS
            });
            return { audit, onProgress, parsedText: (): string => new TextDecoder().decode(new Uint8Array(parsedBytes)), streamAudit };
        }

        it('reports the issues and unreadable characters its parser found in all it read', async () => {
            const issue = { id: 'CSV_QUOTE_NOT_CLOSED', lineNumber: 250_113, severityId: 'error' };
            const summary = { ...SUMMARY, issueCount: 12, issues: [issue], replacementCharacterCount: 37 } as unknown as ParseStreamSummary;
            tools.byName['rust-csv-core-parser'] = { auditStream: vi.fn(() => buildAuditing(buildStreamAudit(summary))) };

            const { contentAuditConfig } = await auditObjectContentWithParser({
                onProgress: vi.fn(),
                options: { chunkSize: undefined, dataFormatId: 'dtv', encodingId: 'utf-8', hasHeaders: false, parserId: undefined, path: '/a.csv', valueDelimiterId: ',' } as never,
                requestWaitDuration: 0,
                signal: new AbortController().signal,
                stream: new ReadableStream<Uint8Array>({
                    start: (controller) => {
                        controller.close();
                    }
                }),
                toolConfigs: TOOL_CONFIGS
            });

            expect(contentAuditConfig).toMatchObject({ issueCount: 12, issues: [issue], replacementCharacterCount: 37 });
        });

        it('reports progress as the parser audits, and describes the columns and counts', async () => {
            const { audit, onProgress } = runAudit(true);

            const { contentAuditConfig: auditConfig, hasHeaders } = await audit;

            expect(hasHeaders).toBe(true);
            expect(auditConfig).toMatchObject({
                byteCount: 0,
                columns: [{ id: 'a' }],
                commentLineCount: 1,
                emptyLineCount: 2,
                invalidFieldLengthCount: 3,
                isComplete: true,
                issueCount: 0,
                issues: [],
                lineCount: 5,
                recordCount: 3,
                replacementCharacterCount: 0
            });
            expect(onProgress.mock.calls).toEqual([
                [1, 0],
                [2, 0]
            ]);
        });

        // A parser's audit of a whole item, and the shared reader library's function that completes it.
        function runStreamAudit(input: { auditDuration?: number; declaredColumnConfigs?: []; readDuration?: number } = {}) {
            const streamAudit = buildStreamAudit({ ...SUMMARY, auditDuration: input.auditDuration });
            const auditStream = vi.fn(async function* (sourceStream: ReadableStream<Uint8Array>): AsyncGenerator<{ recordCount: number }, StreamAudit> {
                const reader = sourceStream.getReader();
                let result = await reader.read();
                while (!result.done) result = await reader.read(); // Reads the stream through, as a parser does, so the audit is of the whole item.
                if (input.readDuration != null) vi.advanceTimersByTime(input.readDuration);
                yield { recordCount: 1 };
                yield { recordCount: 3 };
                return streamAudit;
            });
            tools.byName['rust-csv-core-parser'] = { auditStream };
            const { completeStreamAudit } = readerShared;
            completeStreamAudit.mockReturnValue({ columnConfigs: [{ id: 'streamed' }], hasHeaders: true });
            const onProgress = vi.fn();
            const audit = auditObjectContentWithParser({
                declaredColumnConfigs: input.declaredColumnConfigs,
                onProgress,
                options: {
                    chunkSize: undefined,
                    dataFormatId: 'dtv',
                    encodingId: 'utf-8',
                    hasHeaders: undefined,
                    parserId: undefined,
                    path: '/a.csv',
                    valueDelimiterId: ','
                } as never,
                requestWaitDuration: 0,
                signal: new AbortController().signal,
                stream: new ReadableStream<Uint8Array>({
                    start: (controller) => {
                        controller.close();
                    }
                }),
                toolConfigs: TOOL_CONFIGS
            });
            return { audit, auditStream, completeStreamAudit, onProgress, streamAudit };
        }

        it('has the parser audit the values, and the shared reader library describe the columns', async () => {
            const { audit, auditStream, completeStreamAudit, onProgress, streamAudit } = runStreamAudit();

            const { contentAuditConfig: auditConfig, hasHeaders } = await audit;

            expect(auditStream).toHaveBeenCalledWith(
                expect.any(ReadableStream),
                expect.objectContaining({ dataFormatId: 'dtv', encodingId: 'utf-8', hasHeaders: undefined, valueDelimiterId: ',' })
            );
            expect(completeStreamAudit).toHaveBeenCalledWith(streamAudit, undefined, true, undefined);
            expect(hasHeaders).toBe(true);
            expect(auditConfig).toMatchObject({ columns: [{ id: 'streamed' }], invalidFieldLengthCount: 3, isComplete: true, lineCount: 5, recordCount: 3 });
            expect(onProgress.mock.calls).toEqual([
                [1, 0],
                [3, 0]
            ]);
            expect(streamAudit.discard).not.toHaveBeenCalled();
        });

        it("hands the parser's audit the columns the source declares", async () => {
            const { audit, auditStream, completeStreamAudit, streamAudit } = runStreamAudit({ declaredColumnConfigs: [] });

            const { contentAuditConfig: auditConfig } = await audit;

            expect(auditConfig.columns).toEqual([{ id: 'streamed' }]);
            expect(auditStream).toHaveBeenCalledTimes(1);
            expect(completeStreamAudit).toHaveBeenCalledWith(streamAudit, undefined, true, []);
        });

        it('times the values a parser audits apart from its parsing', async () => {
            vi.useFakeTimers();
            const { audit } = runStreamAudit({ auditDuration: 20, readDuration: 30 }); // The parser reads for 30 ms, 20 ms of it auditing the values.

            const { contentAuditConfig: auditConfig } = await audit;
            vi.useRealTimers();

            expect(auditConfig.parseDuration).toBeCloseTo(10, 0);
            expect(auditConfig.columnAuditDuration).toBeCloseTo(20, 0);
        });

        it("discards a parser's audit when its columns cannot be described", async () => {
            const { audit, completeStreamAudit, streamAudit } = runStreamAudit();
            completeStreamAudit.mockImplementation(() => {
                throw new Error('No columns.');
            });

            await expect(audit).rejects.toThrow('No columns.');
            expect(streamAudit.discard).toHaveBeenCalledTimes(1);
        });

        it('counts a header record as data only when the item has none', async () => {
            const { contentAuditConfig: auditConfig } = await runAudit(false).audit;

            expect(auditConfig.recordCount).toBe(4);
        });

        it('leaves out a header the auditor finds when the preview found none', async () => {
            const { audit, streamAudit } = runAudit(undefined, undefined, {}, true);

            const { contentAuditConfig: auditConfig, hasHeaders } = await audit;

            expect(hasHeaders).toBe(true);
            expect(auditConfig.recordCount).toBe(3);
            expect(readerShared.completeStreamAudit).toHaveBeenCalledOnce();
            expect(readerShared.completeStreamAudit).toHaveBeenCalledWith(streamAudit, undefined, true, undefined); // The whole item was audited.
        });

        it('ends at the first record to finish past the byte limit, and stops reading the item', async () => {
            const { cancel, stream } = buildStream('a,b\n1,2\n', '3,4\n5,6\n');
            const { audit, parsedText, streamAudit } = runAudit(true, stream, { byteLimit: 5 });

            const { contentAuditConfig: auditConfig } = await audit;

            expect(parsedText()).toBe('a,b\n1,2\n');
            expect(auditConfig).toMatchObject({ byteCount: 8, isComplete: false });
            expect(readerShared.completeStreamAudit).toHaveBeenCalledWith(streamAudit, true, false, undefined); // So what the audit did not see is not taken as not there.
            expect(cancel).toHaveBeenCalledOnce();
        });

        it('reads on into the next piece when no record ends in the one that reached the limit', async () => {
            const { stream } = buildStream('a,b', 'c,d\n1,2\n');
            const { audit, parsedText } = runAudit(true, stream, { byteLimit: 2 });

            await audit;

            expect(parsedText()).toBe('a,bc,d\n');
        });

        it('does not take a line break inside quotes for the end of a record', async () => {
            const { stream } = buildStream('"a\nb",c\n1,2\n');
            const { audit, parsedText } = runAudit(true, stream, { byteLimit: 1 });

            await audit;

            expect(parsedText()).toBe('"a\nb",c\n');
        });

        it('hands its parser the settings chosen for delimited text', async () => {
            const delimitedTextReadingConfig = { ...DEFAULT_DELIMITED_TEXT_READING_CONFIG, skippedLineCount: 1 };
            const { audit } = runAudit(true, undefined, { delimitedTextReadingConfig });

            await audit;

            const auditStream = (tools.byName['rust-csv-core-parser'] as { auditStream: ReturnType<typeof vi.fn> }).auditStream;
            expect(auditStream.mock.calls[0]?.[1]).toMatchObject({ delimitedTextReadingConfig });
        });

        it.each([
            ['the chosen quote character', { quoteCharacter: "'" }, "'a\nb',\"c\n1,2\n", "'a\nb',\"c\n"],
            ['no quote character', { quoteCharacter: '' }, '"a\nb",c\n', '"a\n'],
            ['a quote character of more than one byte, as none', { quoteCharacter: '«' }, '«a\nb«,c\n', '«a\n'],
            ['an escape character of its own', { escapeCharacter: '\\' }, '"a\\"\nb",c\n1,2\n', '"a\\"\nb",c\n'],
            ['the chosen record delimiter', { recordDelimiter: '||' }, 'a\nb||c||', 'a\nb||'],
            ['the chosen record delimiter outside quotes only', { recordDelimiter: ';' }, '"a;b",c;d;', '"a;b",c;']
        ] as const)('ends a record by %s', async (_name, settings, text, expectedText) => {
            const { stream } = buildStream(text);
            const delimitedTextReadingConfig = { ...DEFAULT_DELIMITED_TEXT_READING_CONFIG, ...settings };
            const { audit, parsedText } = runAudit(true, stream, { byteLimit: 1, delimitedTextReadingConfig });

            await audit;

            expect(parsedText()).toBe(expectedText);
        });

        it('keeps a Windows line break whole', async () => {
            const { stream } = buildStream('a\r\nb\r\n');
            const { audit, parsedText } = runAudit(true, stream, { byteLimit: 1 });

            await audit;

            expect(parsedText()).toBe('a\r\n');
        });

        // Bytes are checked four at a time from the first whole word of a piece's buffer, so where the piece starts decides
        // which bytes share a word.
        it.each([0, 1, 2, 3])('finds the same end of a record when a piece starts %i bytes into its buffer', async (offset) => {
            const text = 'ab,"c\nd""e\r\n",fgh\r\nij,klmnop,"q"\nrstuvwxyz,1\r"\n",2\n3';
            const buffer = new Uint8Array(offset + text.length);
            buffer.set(new TextEncoder().encode(text), offset);

            for (let byteLimit = 1; byteLimit <= text.length; byteLimit++) {
                const stream = new ReadableStream<Uint8Array>({
                    start: (controller) => {
                        controller.enqueue(buffer.subarray(offset));
                        controller.close();
                    }
                });
                const { audit, parsedText } = runAudit(true, stream, { byteLimit });

                await audit;

                expect(parsedText()).toBe(text.slice(0, findRecordEnd(text, byteLimit)));
            }
        });

        it('finds the end of a record in UTF-16', async () => {
            const bytes = new Uint8Array([0x61, 0, 0x0a, 0x61, 0x0a, 0, 0x62, 0, 0x0a, 0]); // A 'ਊ' character holds a line feed byte, which ends nothing.
            const stream = new ReadableStream<Uint8Array>({
                start: (controller) => {
                    controller.enqueue(bytes);
                    controller.close();
                }
            });
            const { audit } = runAudit(true, stream, { byteLimit: 1, encodingId: 'utf-16le' });

            const { contentAuditConfig: auditConfig } = await audit;

            expect(auditConfig.byteCount).toBe(6);
        });

        // A 'ਊ' character holds two line feed bytes, which end nothing.
        it.each([
            { bytes: [0x61, 0, 0, 0, 0x0a, 0x0a, 0, 0, 0x0a, 0, 0, 0, 0x62, 0, 0, 0, 0x0a, 0, 0, 0], encodingId: 'utf-32-le' },
            { bytes: [0, 0, 0, 0x61, 0, 0, 0x0a, 0x0a, 0, 0, 0, 0x0a, 0, 0, 0, 0x62, 0, 0, 0, 0x0a], encodingId: 'utf-32-be' }
        ])('finds the end of a record in $encodingId', async ({ bytes, encodingId }) => {
            const stream = new ReadableStream<Uint8Array>({
                start: (controller) => {
                    controller.enqueue(new Uint8Array(bytes));
                    controller.close();
                }
            });
            const { audit } = runAudit(true, stream, { byteLimit: 1, encodingId });

            const { contentAuditConfig: auditConfig } = await audit;

            expect(auditConfig.byteCount).toBe(12);
        });

        it('reaches the end of the item when the limit is past it', async () => {
            const { stream } = buildStream('a,b\n1,2');
            const { audit } = runAudit(true, stream, { byteLimit: 100 });

            const { contentAuditConfig: auditConfig } = await audit;

            expect(auditConfig).toMatchObject({ byteCount: 7, isComplete: true });
        });

        it('keeps what was read when stopped, ending at the next record', async () => {
            const stopController = new AbortController();
            const encoder = new TextEncoder();
            const pieces = [encoder.encode('a,b\n1,'), encoder.encode('2\n3,4\n')];
            const stream = new ReadableStream<Uint8Array>(
                {
                    pull(controller): void {
                        if (pieces.length === 1) stopController.abort(); // The stop arrives between the two pieces.
                        const piece = pieces.shift();
                        if (piece == null) controller.close();
                        else controller.enqueue(piece);
                    }
                },
                { highWaterMark: 0 }
            );
            const { audit, parsedText } = runAudit(true, stream, { stopSignal: stopController.signal });

            const { contentAuditConfig: auditConfig } = await audit;

            expect(parsedText()).toBe('a,b\n1,2\n');
            expect(auditConfig).toMatchObject({ byteCount: 8, isComplete: false });
        });

        it('hands a large piece to the parser 1 MB at a time, so the progress follows what it has read', async () => {
            const MEGABYTE = 1_048_576;
            const piece = new Uint8Array(2.5 * MEGABYTE).fill(0x61); // One piece, as WebKit reads an item in pieces of about 18 MB.
            const stream = new ReadableStream<Uint8Array>({
                start: (controller) => {
                    controller.enqueue(piece);
                    controller.close();
                }
            });
            const readByteCounts: number[] = [];
            tools.byName['rust-csv-core-parser'] = {
                auditStream: vi.fn(async function* (sourceStream: ReadableStream<Uint8Array>): AsyncGenerator<{ recordCount: number }, StreamAudit> {
                    const reader = sourceStream.getReader();
                    let result = await reader.read();
                    while (!result.done) {
                        readByteCounts.push(result.value.length);
                        yield { recordCount: 1 }; // Records come out of each read, as they do from a parser.
                        result = await reader.read();
                    }
                    return buildStreamAudit(SUMMARY);
                })
            };
            const onProgress = vi.fn<(recordCount: number, byteCount: number) => void>();

            const { contentAuditConfig: auditConfig } = await auditObjectContentWithParser({
                onProgress,
                options: { chunkSize: undefined, dataFormatId: 'dtv', encodingId: 'utf-8', hasHeaders: false, parserId: undefined, path: '/a.csv', valueDelimiterId: ',' } as never,
                requestWaitDuration: 0,
                signal: new AbortController().signal,
                stream,
                toolConfigs: TOOL_CONFIGS
            });

            expect(readByteCounts).toEqual([MEGABYTE, MEGABYTE, 0.5 * MEGABYTE]);
            expect(onProgress.mock.calls.map(([, byteCount]) => byteCount)).toEqual([MEGABYTE, 2 * MEGABYTE, 2.5 * MEGABYTE]);
            expect(auditConfig).toMatchObject({ byteCount: 2.5 * MEGABYTE, isComplete: true });
        });

        it('ends at the next record after the limit when it falls inside a part of a large piece', async () => {
            const MEGABYTE = 1_048_576;
            const piece = new Uint8Array(2.5 * MEGABYTE).fill(0x61);
            piece[1.5 * MEGABYTE] = 0x0a; // The first record ends halfway through the second part.
            const stream = new ReadableStream<Uint8Array>({
                start: (controller) => {
                    controller.enqueue(piece);
                    controller.close();
                }
            });
            let parsedByteCount = 0;
            tools.byName['rust-csv-core-parser'] = {
                auditStream: vi.fn(async function* (sourceStream: ReadableStream<Uint8Array>): AsyncGenerator<{ recordCount: number }, StreamAudit> {
                    const reader = sourceStream.getReader();
                    let result = await reader.read();
                    while (!result.done) {
                        parsedByteCount += result.value.length; // Counted rather than kept, because spreading a megabyte overflows the stack.
                        yield* []; // Yields no records, so only the bytes read are checked.
                        result = await reader.read();
                    }
                    return buildStreamAudit(SUMMARY);
                })
            };

            const { contentAuditConfig: auditConfig } = await auditObjectContentWithParser({
                onProgress: vi.fn(),
                options: {
                    byteLimit: 1,
                    chunkSize: undefined,
                    dataFormatId: 'dtv',
                    encodingId: 'utf-8',
                    hasHeaders: false,
                    parserId: undefined,
                    path: '/a.csv',
                    valueDelimiterId: ','
                } as never,
                requestWaitDuration: 0,
                signal: new AbortController().signal,
                stream,
                toolConfigs: TOOL_CONFIGS
            });

            expect(parsedByteCount).toBe(1.5 * MEGABYTE + 1);
            expect(auditConfig).toMatchObject({ byteCount: 1.5 * MEGABYTE + 1, isComplete: false });
        });

        it('adds up how long the parser waited for the item to arrive', async () => {
            vi.useFakeTimers();
            const stream = new ReadableStream<Uint8Array>({
                async pull(controller): Promise<void> {
                    await new Promise((resolve) => setTimeout(resolve, 100)); // Each chunk takes 100 ms to arrive.
                    controller.enqueue(new Uint8Array([1]));
                    controller.close();
                }
            });
            const { audit } = runAudit(true, stream);

            await vi.advanceTimersByTimeAsync(100);
            const { contentAuditConfig: auditConfig } = await audit;
            vi.useRealTimers();

            expect(auditConfig.sourceWaitDuration).toBeGreaterThanOrEqual(100);
        });

        it('times loading the parser, the wait for the item, the parser and the column audit apart', async () => {
            vi.useFakeTimers();
            delayToolLoad();
            // Nothing is asked of the item until the parser reads it, so its wait starts once the parser has loaded.
            const stream = new ReadableStream<Uint8Array>(
                {
                    async pull(controller): Promise<void> {
                        await new Promise((resolve) => setTimeout(resolve, 100)); // The item takes 100 ms to arrive.
                        controller.enqueue(new Uint8Array([1]));
                        controller.close();
                    }
                },
                { highWaterMark: 0 }
            );
            tools.byName['rust-csv-core-parser'] = {
                auditStream: vi.fn(async function* (sourceStream: ReadableStream<Uint8Array>): AsyncGenerator<{ recordCount: number }, StreamAudit> {
                    const reader = sourceStream.getReader();
                    let result = await reader.read();
                    while (!result.done) result = await reader.read();
                    vi.advanceTimersByTime(80); // The parser reads for 30 ms and audits the values for 50 ms.
                    yield { recordCount: 1 };
                    return buildStreamAudit({ ...SUMMARY, auditDuration: 50 });
                })
            };
            readerShared.completeStreamAudit.mockImplementation(() => {
                vi.advanceTimersByTime(20); // Then 20 ms settling each column's type.
                return { columnConfigs: [], hasHeaders: false };
            });
            const audit = auditObjectContentWithParser({
                onProgress: vi.fn(),
                options: { chunkSize: undefined, dataFormatId: 'dtv', encodingId: 'utf-8', hasHeaders: false, parserId: undefined, path: '/a.csv', valueDelimiterId: ',' } as never,
                requestWaitDuration: 25, // The request takes 25 ms to answer, before the audit has the stream.
                signal: new AbortController().signal,
                stream,
                toolConfigs: TOOL_CONFIGS
            });

            await vi.advanceTimersByTimeAsync(100);
            const { contentAuditConfig: auditConfig } = await audit;
            vi.useRealTimers();

            expect(auditConfig.startDuration).toBeCloseTo(40, 0);
            expect(auditConfig.sourceWaitDuration).toBeGreaterThanOrEqual(125); // The 25 ms the request took to answer, then the item's 100 ms.
            expect(auditConfig.parseDuration).toBeCloseTo(30, 0);
            expect(auditConfig.columnAuditDuration).toBeCloseTo(70, 0);
            expect(auditConfig.duration).toBeGreaterThanOrEqual(265); // The request's 25 ms is part of the duration.
        });

        it('loads the decoder for an encoding the browser cannot read while getting ready, so the parser does not wait for it', async () => {
            vi.useFakeTimers();
            delayDecoderLoad();
            tools.byName['rust-csv-core-parser'] = { auditStream: vi.fn(() => buildAuditing(buildStreamAudit(SUMMARY))) };

            const { contentAuditConfig: auditConfig } = await auditObjectContentWithParser({
                onProgress: vi.fn(),
                options: {
                    chunkSize: undefined,
                    dataFormatId: 'dtv',
                    encodingId: 'armscii-8',
                    hasHeaders: false,
                    parserId: undefined,
                    path: '/a.csv',
                    valueDelimiterId: ','
                } as never,
                requestWaitDuration: 0,
                signal: new AbortController().signal,
                stream: new ReadableStream(),
                toolConfigs: TOOL_CONFIGS
            });
            vi.useRealTimers();

            expect(constructTextDecoder).toHaveBeenCalledWith('armscii-8', TOOL_CONFIGS);
            expect(auditConfig.startDuration).toBeCloseTo(10, 0);
        });

        it('hands the shared reader library the columns the source states', async () => {
            const streamAudit = buildStreamAudit({ ...SUMMARY, recordCount: 0 });
            tools.byName['rust-csv-core-parser'] = { auditStream: vi.fn(() => buildAuditing(streamAudit)) };
            readerShared.completeStreamAudit.mockReturnValue({ columnConfigs: [], hasHeaders: true });
            const declaredColumnConfigs = [{ dataSubtypeId: 'date' as const, dataTypeId: 'temporal' as const, label: undefined, name: 'hireDate' }];

            await auditObjectContentWithParser({
                declaredColumnConfigs,
                onProgress: vi.fn(),
                options: { chunkSize: undefined, dataFormatId: 'dtv', encodingId: 'utf-8', hasHeaders: true, parserId: undefined, path: '/a.csv', valueDelimiterId: ',' } as never,
                requestWaitDuration: 0,
                signal: new AbortController().signal,
                stream: new ReadableStream<Uint8Array>({
                    start: (controller) => {
                        controller.close();
                    }
                }),
                toolConfigs: TOOL_CONFIGS
            });

            expect(readerShared.completeStreamAudit).toHaveBeenCalledWith(streamAudit, true, false, declaredColumnConfigs); // The stand-in parser does not read the item to its end.
        });
    });

    describe('nested formats', () => {
        const HEADER_RECORDS: ParsedRecord[] = [['a'], ['1']];

        it("maps the preview's bytes, reads the suggested part as the table, and takes the parser's header", async () => {
            const index = buildStructureIndex();
            const buildStructureIndexMock = vi.fn().mockResolvedValue(index);
            const parsePreview = vi.fn().mockResolvedValue({ hasHeaders: true, issues: [], parsedRecords: HEADER_RECORDS, recordDelimiterId: '\n', valueDelimiterId: undefined });
            tools.byName['streamparser-json-parser'] = { buildStructureIndex: buildStructureIndexMock, parsePreview };
            const bytes = new TextEncoder().encode('{"rows":[{"a":1}]}');

            const result = await buildPreviewObjectResult(
                buildPreviewInput(buildFilePreview({ bytes, dataFormatId: 'json', isComplete: false, text: '{"rows":[{"a":1}]}' }), {}, STRUCTURED_TOOL_CONFIGS)
            );

            const [stream, options] = buildStructureIndexMock.mock.calls[0] as [ReadableStream<Uint8Array>, Record<string, unknown>];
            expect(new Uint8Array(await new Response(stream).arrayBuffer())).toEqual(bytes);
            expect(options).toMatchObject({ dataFormatId: 'json', encodingId: 'utf-8', isComplete: false });
            expect(parsePreview).toHaveBeenCalledWith(bytes, expect.objectContaining({ structurePath: ['rows'] }));
            expect(inferDataTypes).toHaveBeenCalledWith(HEADER_RECORDS, true, undefined, false);
            expect(result.structureIndex).toBe(index);
            expect(result.readingConfig).toMatchObject({ structurePath: ['rows'], valueDelimiterId: undefined });
            expect(result.sampleConfig).toMatchObject({ parsedRecords: HEADER_RECORDS, structurePath: ['rows'] });
        });

        it('reads no records when the parser suggests no part, so the user chooses one', async () => {
            const parsePreview = vi.fn();
            const index = buildStructureIndex({ suggestedStructurePath: undefined, tableCandidateCount: 2 });
            tools.byName['streamparser-json-parser'] = { buildStructureIndex: vi.fn().mockResolvedValue(index), parsePreview };

            const result = await buildPreviewObjectResult(buildPreviewInput(buildFilePreview({ dataFormatId: 'json', text: '{}' }), {}, STRUCTURED_TOOL_CONFIGS));

            expect(parsePreview).not.toHaveBeenCalled();
            expect(result.readingConfig.structurePath).toBeUndefined();
            expect(result.sampleConfig).toMatchObject({ issues: [], parsedRecords: [], structurePath: undefined });
        });

        it('reads the part the user chose, but reports the suggested part in the reading', async () => {
            const parsePreview = vi.fn().mockResolvedValue({ hasHeaders: true, issues: [], parsedRecords: HEADER_RECORDS, recordDelimiterId: '\n', valueDelimiterId: undefined });
            tools.byName['streamparser-json-parser'] = { buildStructureIndex: vi.fn().mockResolvedValue(buildStructureIndex()), parsePreview };

            const result = await buildPreviewObjectResult(
                buildPreviewInput(buildFilePreview({ dataFormatId: 'json', text: '{}' }), { structurePath: ['other'] }, STRUCTURED_TOOL_CONFIGS)
            );

            expect(parsePreview).toHaveBeenLastCalledWith(expect.any(Uint8Array), expect.objectContaining({ structurePath: ['other'] }));
            expect(result.readingConfig.structurePath).toEqual(['rows']);
            expect(result.sampleConfig.structurePath).toEqual(['other']);
        });

        it('reports why the structure could not be read at all, without reading records', async () => {
            const issue = {
                endLineNumber: undefined,
                fieldNumber: undefined,
                id: 'JSON_ENCODING',
                lineNumber: undefined,
                message: 'JSON must be encoded as UTF-8.',
                severityId: 'error' as const,
                value: undefined
            };
            const parsePreview = vi.fn();
            const index = buildStructureIndex({ issues: [issue], nodes: [], suggestedStructurePath: undefined, tableCandidateCount: 0 });
            tools.byName['streamparser-json-parser'] = { buildStructureIndex: vi.fn().mockResolvedValue(index), parsePreview };

            const result = await buildPreviewObjectResult(
                buildPreviewInput(buildFilePreview({ dataFormatId: 'json', decodedEncodingId: 'utf-16le', text: '{}' }), {}, STRUCTURED_TOOL_CONFIGS)
            );

            expect(parsePreview).not.toHaveBeenCalled();
            expect(result.sampleConfig).toMatchObject({ issues: [issue], parsedRecords: [] });
        });

        it('hands the parser the limit, the stop signal and the part, rather than cutting the stream itself', async () => {
            const auditStream = vi.fn(() =>
                buildAuditing(
                    buildStreamAudit({
                        byteCount: 7,
                        commentLineCount: 0,
                        emptyLineCount: 0,
                        isComplete: false,
                        issueCount: 0,
                        issues: [],
                        lineCount: 1,
                        nonUniformRecordCount: 0,
                        recordCount: 3,
                        replacementCharacterCount: 0
                    })
                )
            );
            tools.byName['streamparser-json-parser'] = { auditStream };
            readerShared.completeStreamAudit.mockReturnValue({ columnConfigs: [], hasHeaders: true });
            const options = buildStructuredAuditOptions();
            const { stream } = buildStream('{"rows":[', '{"a":1}]}');

            const { contentAuditConfig } = await auditObjectContentWithParser({
                onProgress: vi.fn(),
                options,
                requestWaitDuration: 0,
                signal: new AbortController().signal,
                stream,
                toolConfigs: STRUCTURED_TOOL_CONFIGS
            });

            expect(auditStream).toHaveBeenCalledWith(
                expect.any(ReadableStream),
                expect.objectContaining({ byteLimit: 100, stopSignal: options.stopSignal, structurePath: ['rows'], valueDelimiterId: '' })
            );
            expect(contentAuditConfig).toMatchObject({ isComplete: false, recordCount: 2 });
        });

        it('retrieves the records of the part read as the table', async () => {
            const parseStream = vi.fn(() =>
                buildParsing({
                    byteCount: 0,
                    commentLineCount: 0,
                    emptyLineCount: 0,
                    issueCount: 0,
                    issues: [],
                    lineCount: 0,
                    nonUniformRecordCount: 0,
                    recordCount: 1,
                    replacementCharacterCount: 0
                })
            );
            tools.byName['streamparser-json-parser'] = { parseStream };
            const { stream } = buildStream('[]');
            const options = {
                chunkSize: undefined,
                dataFormatId: 'json' as const,
                encodingId: 'utf-8',
                parserId: undefined,
                path: '/a.json',
                structurePath: ['rows'],
                valueDelimiterId: undefined
            };

            const retrieval = retrieveRecordsWithParser({ options, requestWaitDuration: 0, signal: new AbortController().signal, stream, toolConfigs: STRUCTURED_TOOL_CONFIGS });
            await retrieval.next();

            expect(parseStream).toHaveBeenCalledWith(expect.any(ReadableStream), expect.objectContaining({ structurePath: ['rows'], valueDelimiterId: '' }));
        });

        it('maps the whole item, reporting progress', async () => {
            const index = buildStructureIndex();
            const buildStructureIndexMock = vi.fn().mockResolvedValue(index);
            tools.byName['streamparser-json-parser'] = { buildStructureIndex: buildStructureIndexMock };
            const { stream } = buildStream('[]');
            const onProgress = vi.fn();

            const result = await indexObjectStructureWithParser({
                onProgress,
                options: { dataFormatId: 'json', encodingId: undefined, parserId: undefined, path: '/a.json' },
                signal: new AbortController().signal,
                stream,
                toolConfigs: STRUCTURED_TOOL_CONFIGS
            });

            expect(result).toBe(index);
            expect(buildStructureIndexMock).toHaveBeenCalledWith(stream, expect.objectContaining({ encodingId: 'utf-8', isComplete: true, onProgress }));
        });

        it('lists a page of a part at the locator given', async () => {
            const page = { entries: [], issues: [], nextLocator: undefined };
            const listStructureEntries = vi.fn().mockResolvedValue(page);
            tools.byName['streamparser-json-parser'] = { buildStructureIndex: vi.fn(), listStructureEntries };
            const { stream } = buildStream('[]');

            const result = await listObjectStructureEntriesWithParser({
                options: { dataFormatId: 'json', entryCount: 50, locator: LOCATOR, maxValueLength: undefined, parserId: undefined, path: '/a.json', structurePath: ['rows'] },
                signal: new AbortController().signal,
                stream,
                toolConfigs: STRUCTURED_TOOL_CONFIGS
            });

            expect(result).toBe(page);
            expect(listStructureEntries).toHaveBeenCalledWith(stream, expect.objectContaining({ entryCount: 50, locator: LOCATOR, path: ['rows'] }));
        });

        it('fails clearly when the tool for the format does not map structure', async () => {
            tools.byName['json-parser'] = { parsePreview: vi.fn() };
            const { stream } = buildStream('[]');

            await expect(
                indexObjectStructureWithParser({
                    onProgress: vi.fn(),
                    options: { dataFormatId: 'json', encodingId: 'utf-8', parserId: undefined, path: '/a.json' },
                    signal: new AbortController().signal,
                    stream,
                    toolConfigs: TOOL_CONFIGS
                })
            ).rejects.toThrow("Tool 'dpuse-tool-json-parser' does not map the structure of 'json' items.");
        });
    });
});
