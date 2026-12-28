// ── DPUse Framework
import { constructTextDecoder } from '@/component/module/tool';
import type { ConvertedColumnsChunk } from '@/component/module/connector';
import type { ConvertedRecordsChunk } from '@/component/module/tool';
import type { DelimitedTextReadingConfig } from '@/component/dataView';
import type { InferenceSummary } from '@/component/module/connector';
import type { ParseStreamOptions } from '@/component/module/tool';
import { resolveDecoderId } from '@/encoding';
import type { RetrieveRecordsSummary } from '@/component/module/connector';
import { AppError, ignoreErrors } from '@/errors';
import type { AuditObjectContentOptions, AuditObjectContentResult, IndexObjectStructureOptions } from '@/component/module/connector';
import type { ContentAuditConfig, DataFormatId, DeclaredColumnConfig, DeclaredReadingConfig, ParsedRecord } from '@/component/dataView';
import { DATA_FORMAT_CONFIGS, DEFAULT_DELIMITED_TEXT_READING_CONFIG, MAX_KEPT_ISSUE_COUNT, VALUE_DELIMITER_CONFIGS } from '@/component/dataView';
import type { FilePreviewResult, ListStructureEntriesResult, ParsePreviewResult, ParserInterface, ParseStreamSummary, StructuredParserInterface } from '@/component/module/tool';
import type { ListObjectStructureEntriesOptions, ParsedRecordsChunk, ParseSampleRecordsOptions } from '@/component/module/connector';
import { listParserToolConfigs, loadReaderShared, loadTool, resolveParserToolConfig, TOOL_NAME_PREFIX } from '@/component/module/tool';
import type { PreviewObjectResult, RetrieveRecordsOptions } from '@/component/module/connector';
import type { ReadingChoiceConfig, RecordDelimiterId, SampleIssue, ValueDelimiterId } from '@/component/dataView';
import type { StructureIndex, StructurePath, ToolConfig } from '@/component/module/tool';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// The counts of lines and uneven records that an audit reports.
export type PreviewLineCounts = Required<Pick<ContentAuditConfig, 'commentLineCount' | 'emptyLineCount' | 'invalidFieldLengthCount' | 'lineCount'>>;

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// Text the previewer takes as delimited is read as delimited even when no delimiter is found, such as a single column
// or rows that split unevenly. It is then read with these, the most common ones. An empty file is read with them too.
const DEFAULT_RECORD_DELIMITER_ID: RecordDelimiterId = '\n';
const DEFAULT_VALUE_DELIMITER_ID: ValueDelimiterId = ',';

// Formats that nest, so the user chooses the part read as the table, and that have no value delimiter.
const STRUCTURED_DATA_FORMAT_IDS = new Set<DataFormatId>(DATA_FORMAT_CONFIGS.filter(({ isStructured }) => isStructured).map(({ id }) => id));

const LINE_BREAK_PATTERN = /\r\n|\r|\n/gu; // A carriage return and line feed together are one break.

const CARRIAGE_RETURN_BYTE = 0x0d;
const LINE_FEED_BYTE = 0x0a;

// For finding the quotes in four bytes at once.
const BYTES_PER_WORD = 4;
const WORD_OF_LOW_BITS = 0x7f_7f_7f_7f;
const WORD_OF_ONES = 0x01_01_01_01;

// The most an audit hands its parser at a time. WebKit reads an item in pieces of about 18 MB, against about 2 MB in
// Chromium, and the bytes audited are counted as the parser takes them, so a whole piece at once made the progress jump
// in large steps and reach 100% while the parser was still reading.
const MAX_AUDIT_READ_BYTE_COUNT = 1_048_576;

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Builds the first audit and preview of an item from what the file previewer found. The reading reports what was
// detected, and never a choice: the detected or declared format, the format's default tool, and the delimiters found.
// The sample and the audit follow the user's choices, so the user sees the result of what they chose. When nothing
// that affects parsing was chosen, one parse serves both. An item that is empty, or of a format no tool reads yet, comes
// back with no records rather than as an error, and its text is kept so the picker can still show it. A source that
// states its columns or how the item is read, such as a resource file beside it, passes them on. They are taken rather
// than inferred or detected, and the reading is marked as declared.
export async function buildPreviewObjectResult(input: {
    asAt: number;
    declaredColumnConfigs?: DeclaredColumnConfig[] | undefined;
    declaredReadingConfig?: DeclaredReadingConfig | undefined;
    filePreview: FilePreviewResult;
    readingChoiceConfig: ReadingChoiceConfig | undefined; // The previewer has already decoded the text with the chosen encoding.
    sourceWaitDuration: number; // The connector's wait for data before the preview, such as fetching the item's resource. The previewer's own fetch is added to it.
    startDuration: number; // The connector's time getting ready before the preview, such as loading the file previewer. The previewer's load of its decoder and loading the parsers are added to it.
    startedAt: number; // From 'performance.now()', before the item was fetched.
    toolConfigs: ToolConfig[];
}): Promise<PreviewObjectResult> {
    const { asAt, declaredColumnConfigs, declaredReadingConfig, filePreview, readingChoiceConfig, startedAt, toolConfigs } = input;
    const sourceWaitDuration = input.sourceWaitDuration + filePreview.fetchDuration;
    const startDuration = input.startDuration + filePreview.startDuration;
    const { isComplete, text } = filePreview;
    const isDeclared = declaredReadingConfig != null;
    const size = filePreview.bytes.length;
    const sampleDecoding = { decodedEncodingId: filePreview.decodedEncodingId, replacementCharacterCount: filePreview.replacementCharacterCount };
    const detectedEncoding = {
        encodingCandidates: filePreview.encodingCandidates, // Kept with the reading, so a saved data view still says what else the text could have been.
        encodingConfidenceLevel: filePreview.encodingConfidenceLevel,
        encodingId: declaredReadingConfig?.encodingId ?? filePreview.encodingId,
        encodingSourceId: declaredReadingConfig?.encodingId == null ? filePreview.encodingSourceId : undefined // A declared encoding was not detected.
    };

    // An empty file is a table with no rows. An issue says so, because it is not an error but the user should know why
    // there is nothing to show.
    if (size === 0) {
        const issues: SampleIssue[] = [
            {
                endLineNumber: undefined,
                fieldNumber: undefined,
                id: 'empty',
                lineNumber: undefined,
                message: 'The file is empty.',
                severityId: 'info',
                value: undefined
            }
        ];
        return {
            contentAuditConfig: constructFirstAuditConfig({
                asAt,
                columns: [],
                isComplete: true,
                issues,
                recordCount: 0,
                replacementCharacterCount: filePreview.replacementCharacterCount,
                size,
                sourceWaitDuration,
                startDuration,
                startedAt
            }),
            sampleConfig: {
                ...sampleDecoding,
                issues,
                dataFormatId: 'dtv',
                hasHeaders: false,
                parsedRecords: [],
                parserId: undefined,
                recordDelimiterId: DEFAULT_RECORD_DELIMITER_ID,
                size: 0,
                text: undefined,
                valueDelimiterId: DEFAULT_VALUE_DELIMITER_ID
            },
            readingConfig: {
                dataFormatId: 'dtv',
                dataFormatSourceId: undefined,
                ...detectedEncoding,
                fileType: undefined,
                hasHeaders: false,
                isDeclared,
                parserId: undefined,
                recordDelimiterId: DEFAULT_RECORD_DELIMITER_ID,
                valueDelimiterId: DEFAULT_VALUE_DELIMITER_ID
            }
        };
    }

    // Detection parses with the detected or declared format and the format's default tool. The sample parses again only
    // when the user chose a format, a tool, a value delimiter or a setting for delimited text.
    // A nested format is mapped from the preview's bytes first, and its parser suggests the part to read as the table.
    const detectedDataFormatId = declaredReadingConfig?.dataFormatId ?? filePreview.dataFormatId;
    const declaredValueDelimiterId = declaredReadingConfig?.valueDelimiterId;
    // Loading the parsers and the parser's time are added up apart from the value audit's, so the cost of each can be
    // measured.
    const parseTiming = { duration: 0 };
    const startTiming = { duration: 0 };
    const detectedStructureIndex = await previewStructure({ dataFormatId: detectedDataFormatId, filePreview, parserId: undefined, parseTiming, startTiming, toolConfigs });
    const previewEncodingId = filePreview.decodedEncodingId ?? 'utf-8'; // The encoding the preview's text was decoded with, so the parser reads the bytes the same way.
    const detectedParse = await parsePreviewText({
        bytes: filePreview.bytes,
        dataFormatId: detectedDataFormatId,
        delimitedTextReadingConfig: undefined,
        encodingId: previewEncodingId,
        isComplete,
        parserId: undefined,
        parseTiming,
        startTiming,
        structureIndex: detectedStructureIndex,
        structurePath: detectedStructureIndex?.suggestedStructurePath,
        text,
        toolConfigs,
        valueDelimiterId: declaredValueDelimiterId
    });
    const sampleDataFormatId = readingChoiceConfig?.dataFormatId ?? detectedDataFormatId;
    const isFormatChosen = readingChoiceConfig?.dataFormatId != null || readingChoiceConfig?.parserId != null;
    const delimitedTextReadingConfig = readingChoiceConfig?.delimitedTextReadingConfig;
    const isParseChosen = isFormatChosen || readingChoiceConfig?.valueDelimiterId != null || readingChoiceConfig?.structurePath != null || delimitedTextReadingConfig != null;
    const sampleStructureIndex = isFormatChosen
        ? await previewStructure({ dataFormatId: sampleDataFormatId, filePreview, parserId: readingChoiceConfig.parserId, parseTiming, startTiming, toolConfigs })
        : detectedStructureIndex;
    const sampleParse = isParseChosen
        ? await parsePreviewText({
              bytes: filePreview.bytes,
              dataFormatId: sampleDataFormatId,
              delimitedTextReadingConfig,
              encodingId: previewEncodingId,
              isComplete,
              parserId: readingChoiceConfig?.parserId,
              parseTiming,
              startTiming,
              structureIndex: sampleStructureIndex,
              structurePath: readingChoiceConfig?.structurePath ?? sampleStructureIndex?.suggestedStructurePath,
              text,
              toolConfigs,
              valueDelimiterId: declaredValueDelimiterId ?? readingChoiceConfig?.valueDelimiterId
          })
        : detectedParse;

    // Infer and cast values for each parsed record. Detection is inferred separately only when the sample was parsed
    // with choices, because the header record can differ.
    // A parser whose first record is always a header, such as JSON keys, says so, and is not second-guessed.
    // A preview that holds the whole item is counted as a complete audit, so what no value showed, such as a unit, is
    // known not to be there.
    const sampleRecords = sampleParse?.parsePreviewResult.parsedRecords ?? [];
    const sampleHasHeaders = sampleParse?.parsePreviewResult.hasHeaders ?? declaredReadingConfig?.hasHeaders;
    const { inferDataTypes } = await addDuration(startTiming, () => loadReaderShared(toolConfigs)); // Loading the shared reader library is getting ready, not auditing.
    const columnAuditStartedAt = performance.now();
    const sampleInference = sampleParse == null ? undefined : inferDataTypes(sampleRecords, sampleHasHeaders, declaredColumnConfigs, isComplete);
    const detectedInference =
        isParseChosen && detectedParse != null
            ? inferDataTypes(
                  detectedParse.parsePreviewResult.parsedRecords,
                  detectedParse.parsePreviewResult.hasHeaders ?? declaredReadingConfig?.hasHeaders,
                  declaredColumnConfigs,
                  isComplete
              )
            : sampleInference;
    const columnAuditDuration = performance.now() - columnAuditStartedAt;
    const sampleIssues = sampleParse?.parsePreviewResult.issues ?? []; // Records the parser could not read. The text is still returned, so the user can see them.
    // Reading the preview's text and counting its lines are reading the item, so they count as parsing. Only delimited text
    // is counted in lines. A nested format's parser counts none.
    const lineCountStartedAt = performance.now();
    const lineCounts =
        sampleParse != null && sampleDataFormatId === 'dtv' && text != null
            ? countPreviewLines(text, sampleRecords, isComplete, delimitedTextReadingConfig?.commentCharacter)
            : undefined;
    const parseDuration = parseTiming.duration + filePreview.readDuration + performance.now() - lineCountStartedAt;

    return {
        contentAuditConfig: constructFirstAuditConfig({
            asAt,
            columnAuditDuration,
            columns: sampleInference?.columnConfigs ?? [],
            isComplete,
            issues: sampleIssues,
            lineCounts,
            parseDuration,
            recordCount: Math.max(0, sampleRecords.length - (sampleInference?.hasHeaders === true ? 1 : 0)), // A header record names the columns and is not data.
            replacementCharacterCount: filePreview.replacementCharacterCount,
            size,
            sourceWaitDuration,
            startDuration: startDuration + startTiming.duration,
            startedAt
        }),
        sampleConfig: {
            ...sampleDecoding,
            dataFormatId: sampleDataFormatId ?? 'unknown',
            delimitedTextReadingConfig: sampleDataFormatId === 'dtv' ? delimitedTextReadingConfig : undefined,
            hasHeaders: sampleInference?.hasHeaders,
            issues: sampleIssues,
            parsedRecords: sampleRecords,
            parserId: sampleParse?.parserId,
            recordDelimiterId: sampleParse?.parsePreviewResult.recordDelimiterId,
            size,
            structurePath: sampleParse?.structurePath,
            text,
            valueDelimiterId: sampleParse?.valueDelimiterId
        },
        readingConfig: {
            dataFormatId: detectedDataFormatId ?? 'unknown',
            dataFormatSourceId: declaredReadingConfig == null ? filePreview.dataFormatSourceId : undefined, // A declared format was not detected.
            ...detectedEncoding,
            fileType: filePreview.fileTypeConfig,
            hasHeaders: detectedInference?.hasHeaders,
            isDeclared,
            parserId: detectedParse?.parserId,
            recordDelimiterId: detectedParse?.parsePreviewResult.recordDelimiterId,
            structurePath: detectedStructureIndex?.suggestedStructurePath,
            valueDelimiterId: detectedParse?.valueDelimiterId
        },
        structureIndex: sampleStructureIndex
    };
}

// What a preview's text and records show of the counts a streamed audit takes from its parser, so the first audit
// reports them too. Counted as the delimited-text parsers count them, so a preview that holds the whole item gives the
// numbers a streamed audit of it would. Every line break ends a line, one inside quotes included, and the text after the
// last break is a line too, even when empty. Only that last empty line counts as empty, because a blank line anywhere
// else is read as a record. A comment line is one that starts with the comment character, when there is one. Records are uneven when their number of values
// differs from the first record's. A preview cut short stops part way through the item, so a break at its very end is
// not the item's last and adds neither a line nor an empty line.
export function countPreviewLines(text: string, parsedRecords: ParsedRecord[], isComplete: boolean, commentCharacter = ''): PreviewLineCounts {
    const lineBreakCount = text.match(LINE_BREAK_PATTERN)?.length ?? 0;
    const hasFinalLineBreak = text.endsWith('\n') || text.endsWith('\r');
    const hasLastLine = text !== '' && (isComplete || !hasFinalLineBreak);
    const firstRecordLength = parsedRecords.at(0)?.length;
    return {
        commentLineCount: commentCharacter === '' ? 0 : text.split(LINE_BREAK_PATTERN).filter((line) => line.startsWith(commentCharacter)).length,
        emptyLineCount: isComplete && hasFinalLineBreak ? 1 : 0,
        invalidFieldLengthCount: parsedRecords.filter((parsedRecord) => parsedRecord.length !== firstRecordLength).length,
        lineCount: lineBreakCount + (hasLastLine ? 1 : 0)
    };
}

// Parses a saved sample's records again from its text, with the tool, format, part, delimiter and settings the sample was read
// with, so a data view does not have to save them. The text is the sample already decoded, so it is read as UTF-8
// whatever the item's own encoding. A sample that has its records, such as a table's, which has no text to parse, gives
// those. One no tool read, or a nested one with no part chosen, has none.
export async function parseSampleRecords(input: {
    isComplete: boolean;
    sampleConfig: ParseSampleRecordsOptions['sampleConfig'];
    toolConfigs: ToolConfig[];
}): Promise<ParsedRecord[]> {
    const { isComplete, sampleConfig, toolConfigs } = input;
    const { dataFormatId, delimitedTextReadingConfig, parsedRecords, parserId, structurePath, text, valueDelimiterId = DEFAULT_VALUE_DELIMITER_ID } = sampleConfig;
    if (parsedRecords != null) return parsedRecords;
    if (text == null || dataFormatId == null || parserId == null || listParserToolConfigs(toolConfigs, dataFormatId).length === 0) return [];

    const isStructured = STRUCTURED_DATA_FORMAT_IDS.has(dataFormatId);
    if (isStructured && structurePath == null) return [];
    const { parser } = await loadParser(toolConfigs, dataFormatId, parserId);
    const bytes = new TextEncoder().encode(text);
    const options = isStructured
        ? { dataFormatId, encodingId: 'utf-8', isComplete, structurePath, valueDelimiterIds: [] }
        : { dataFormatId, delimitedTextReadingConfig, encodingId: 'utf-8', isComplete, valueDelimiterIds: [valueDelimiterId] };
    const parsePreviewResult = await parser.parsePreview(bytes, options);
    return parsePreviewResult.parsedRecords;
}

// Reads every record of an item, with the tool that read its preview. The caller supplies the stream and owns the abort
// signal, because only the connector knows how to reach its items. The caller's wait for the item's request to answer,
// before it had the stream, counts as waiting for the item's bytes. A load says how its columns are read, and a parser
// that can read each value as its column's type then hands the values over typed, a column at a time.
export async function* retrieveRecordsWithParser(input: {
    options: RetrieveRecordsOptions;
    requestWaitDuration: number;
    signal: AbortSignal;
    stream: ReadableStream<Uint8Array>;
    toolConfigs: ToolConfig[];
}): AsyncGenerator<ConvertedColumnsChunk | ParsedRecordsChunk, RetrieveRecordsSummary, undefined> {
    const { options, requestWaitDuration, signal, stream, toolConfigs } = input;
    const startedAt = performance.now();
    const { encodingId, valueDelimiterId } = establishFileReading(options);
    const { parser } = await loadParser(toolConfigs, options.dataFormatId, options.parserId);
    await constructTextDecoder(encodingId, toolConfigs); // Loads the decoder tool for an encoding the browser cannot read, so the parser's own load of it is instant and the wait counts as getting ready.
    const timedSource = timeSourceWaits(stream);
    const countedSource = countBytes(timedSource.stream);
    const parseStreamOptions: ParseStreamOptions = {
        abortSignal: signal,
        chunkSize: options.chunkSize,
        dataFormatId: options.dataFormatId,
        delimitedTextReadingConfig: options.delimitedTextReadingConfig,
        encodingId,
        structurePath: options.structurePath,
        valueDelimiterId
    };
    // A parser that reads the values itself hands over no text to convert, which is much the faster. A nested format is
    // cut by its parser, so its records are converted by the load.
    const { typedColumns } = options;
    const parsing: AsyncIterator<ConvertedRecordsChunk | ParsedRecordsChunk, ParseStreamSummary> =
        typedColumns == null || parser.convertStream == null || STRUCTURED_DATA_FORMAT_IDS.has(options.dataFormatId)
            ? parser.parseStream(countedSource.stream, parseStreamOptions)
            : parser.convertStream(countedSource.stream, {
                  ...parseStreamOptions,
                  columnConfigs: typedColumns.columnConfigs,
                  hasHeaders: typedColumns.hasHeaders,
                  requiresArrowColumns: typedColumns.requiresArrowColumns
              });
    // The time the receiver holds each chunk, such as a store writing it, is not the parser's, so it is not counted.
    const parserReads = timeParserReads(parsing);
    const startDuration = performance.now() - startedAt;
    let isParsingDone = false;
    try {
        let parsed = await parserReads.readNext();
        while (parsed.done !== true) {
            const byteCount = countedSource.byteCount(); // The parser may have read a little past these records, so the count runs slightly ahead.
            yield 'records' in parsed.value ? { ...parsed.value, byteCount } : { ...parsed.value, byteCount, typeId: 'convertedColumnArray' };
            parsed = await parserReads.readNext();
        }
        isParsingDone = true;
        const sourceWaitDuration = timedSource.waitDuration();
        // The parser's counts of lines and bytes are for an audit, so they are not passed on. What it could not read is,
        // because a load reports it as errors against the data view's definition, and so are its uneven records.
        const { conversionDuration, issueCount, issues, nonUniformRecordCount, recordCount, replacementCharacterCount } = parsed.value;
        return {
            conversionDuration,
            invalidFieldLengthCount: nonUniformRecordCount,
            issueCount,
            issues,
            recordCount,
            replacementCharacterCount,
            startDuration,
            sourceWaitDuration: requestWaitDuration + sourceWaitDuration,
            parseDuration: Math.max(0, parserReads.duration() - sourceWaitDuration - (conversionDuration ?? 0)) // A parser that converts the values does so inside its reads.
        };
    } finally {
        if (!isParsingDone) await parsing.return?.(); // A receiver that stops early, or a failure, also stops the parser's read.
    }
}

// Reads an item's records from its start, to count them and describe their columns, up to 'options.byteLimit' or until
// 'options.stopSignal' fires. Records are audited one chunk at a time, so the item is never held in memory. 'onProgress'
// receives the number of records in each chunk as it is audited, and the bytes read so far. A source that states its
// columns passes them on, so the audit takes their types rather than inferring them. The caller's wait for the item's
// request to answer, before it had the stream, counts as waiting for the item's bytes and is part of the duration.
export async function auditObjectContentWithParser(input: {
    declaredColumnConfigs?: DeclaredColumnConfig[] | undefined;
    onProgress: (recordCount: number, byteCount: number) => void;
    options: AuditObjectContentOptions;
    requestWaitDuration: number;
    signal: AbortSignal;
    stream: ReadableStream<Uint8Array>;
    toolConfigs: ToolConfig[];
}): Promise<AuditObjectContentResult> {
    const { declaredColumnConfigs, onProgress, options, requestWaitDuration, signal, stream, toolConfigs } = input;
    const { encodingId, valueDelimiterId } = establishFileReading(options);
    const asAt = Date.now();
    const startedAt = performance.now();
    const { completeStreamAudit } = await loadReaderShared(toolConfigs);
    const { parser } = await loadParser(toolConfigs, options.dataFormatId, options.parserId);
    await constructTextDecoder(encodingId, toolConfigs); // Loads the decoder tool for an encoding the browser cannot read, so the parser's own load of it is instant and the wait counts as getting ready.
    const timedSource = timeSourceWaits(stream);
    // Delimited text is cut at a record boundary here. A nested format can only be cut between its items, which only its
    // parser can find, so it is given the limit and the stop signal instead.
    const isStructured = STRUCTURED_DATA_FORMAT_IDS.has(options.dataFormatId);
    const auditSource = isStructured
        ? countBytes(timedSource.stream)
        : endAtRecordBoundary(timedSource.stream, {
              byteLimit: options.byteLimit,
              delimitedTextReadingConfig: options.delimitedTextReadingConfig ?? DEFAULT_DELIMITED_TEXT_READING_CONFIG,
              encodingId,
              stopSignal: options.stopSignal
          });
    const parseStreamOptions: ParseStreamOptions = {
        abortSignal: signal,
        byteLimit: isStructured ? options.byteLimit : undefined,
        chunkSize: options.chunkSize,
        dataFormatId: options.dataFormatId,
        delimitedTextReadingConfig: options.delimitedTextReadingConfig,
        encodingId,
        stopSignal: isStructured ? options.stopSignal : undefined,
        structurePath: options.structurePath,
        valueDelimiterId
    };
    // The parser audits the values itself and hands over no records, so the same code audits an item whichever parser
    // reads it.
    const auditing = parser.auditStream(auditSource.stream, { ...parseStreamOptions, hasHeaders: options.hasHeaders });
    // Read with 'next' rather than 'for await', which drops the audit the parser returns at the end.
    const parserReads = timeParserReads(auditing);
    const startDuration = performance.now() - startedAt; // Getting ready to read: loading the shared reader library, the parser and its decoder.
    let audited = await parserReads.readNext();
    while (audited.done !== true) {
        try {
            onProgress(audited.value.recordCount, auditSource.byteCount());
        } catch (error) {
            await auditing.throw(error); // Lets the parser stop its read, then rethrows the error.
            throw error;
        }
        audited = await parserReads.readNext();
    }
    const streamAudit = audited.value;
    const { summary } = streamAudit;
    // The parser audits the values inside its reads, and says how long that took, so it counts as auditing.
    const parseDuration = parserReads.duration() - (summary.auditDuration ?? 0);
    let columnAuditDuration = summary.auditDuration ?? 0;
    const completeColumns = (isComplete: boolean): InferenceSummary => {
        try {
            return completeStreamAudit(streamAudit, options.hasHeaders, isComplete, declaredColumnConfigs);
        } catch (error) {
            ignoreErrors(() => {
                streamAudit.discard();
            }); // Frees the columns the parser holds, which completing them would have done.
            throw error;
        }
    };
    const sourceWaitDuration = timedSource.waitDuration();
    const completeStartedAt = performance.now();
    const isComplete = summary.isComplete ?? auditSource.isComplete();
    const { columnConfigs, hasHeaders } = completeColumns(isComplete);
    columnAuditDuration += performance.now() - completeStartedAt; // Settling each column's type is part of auditing its values.
    const contentAuditConfig: ContentAuditConfig = {
        asAt,
        byteCount: auditSource.byteCount(),
        columns: columnConfigs,
        commentLineCount: summary.commentLineCount,
        duration: requestWaitDuration + performance.now() - startedAt,
        emptyLineCount: summary.emptyLineCount,
        invalidFieldLengthCount: summary.nonUniformRecordCount,
        isComplete,
        issueCount: summary.issueCount,
        issues: summary.issues,
        lineCount: summary.lineCount,
        recordCount: Math.max(0, summary.recordCount - (hasHeaders ? 1 : 0)), // A header record names the columns and is not data.
        replacementCharacterCount: summary.replacementCharacterCount,
        startDuration,
        sourceWaitDuration: requestWaitDuration + sourceWaitDuration,
        parseDuration: Math.max(0, parseDuration - sourceWaitDuration),
        columnAuditDuration
    };
    return { contentAuditConfig, hasHeaders };
}

// Maps the structure of a whole nested item, reporting the bytes read as it goes. A syntax error ends the map early and
// is reported in it, with what was read before it kept.
export async function indexObjectStructureWithParser(input: {
    onProgress: (byteCount: number) => void;
    options: IndexObjectStructureOptions;
    signal: AbortSignal;
    stream: ReadableStream<Uint8Array>;
    toolConfigs: ToolConfig[];
}): Promise<StructureIndex> {
    const { onProgress, options, signal, stream, toolConfigs } = input;
    const parser = await loadStructuredParser(toolConfigs, options.dataFormatId, options.parserId);
    const encodingId = options.encodingId ?? 'utf-8';
    return await parser.buildStructureIndex(stream, { abortSignal: signal, dataFormatId: options.dataFormatId, encodingId, isComplete: true, maxDepth: undefined, onProgress });
}

// Lists one page of a part of a nested item. The stream must start at the locator's start offset and may stop at its end
// offset, so a connector that can read part of an item reads only those bytes.
export async function listObjectStructureEntriesWithParser(input: {
    options: ListObjectStructureEntriesOptions;
    signal: AbortSignal;
    stream: ReadableStream<Uint8Array>;
    toolConfigs: ToolConfig[];
}): Promise<ListStructureEntriesResult> {
    const { options, signal, stream, toolConfigs } = input;
    const parser = await loadStructuredParser(toolConfigs, options.dataFormatId, options.parserId);
    return await parser.listStructureEntries(stream, {
        abortSignal: signal,
        dataFormatId: options.dataFormatId,
        entryCount: options.entryCount,
        locator: options.locator,
        maxValueLength: options.maxValueLength,
        path: options.structurePath
    });
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Only a file has an encoding and a value delimiter, and a parser needs both to read one. A nested format has no value
// delimiter.
function establishFileReading(options: { dataFormatId: DataFormatId; encodingId: string | undefined; path: string; valueDelimiterId: ValueDelimiterId | undefined }): {
    encodingId: string;
    valueDelimiterId: ValueDelimiterId;
} {
    const valueDelimiterId = options.valueDelimiterId ?? (STRUCTURED_DATA_FORMAT_IDS.has(options.dataFormatId) ? '' : undefined);
    if (valueDelimiterId == null || options.encodingId == null) throw new Error(`'${options.path}' has no encoding or value delimiter, which a parser needs to read it.`);
    return { encodingId: options.encodingId, valueDelimiterId };
}

// The first audit of an item, from the records its preview parsed. Its wait is the connector's and the previewer's fetch
// of the item. Its issues and unreadable characters are the preview's, so every audit reports them the same way. The
// parser's text mode does not count lines, so the caller counts them from the preview's text where the format has lines,
// and they are unknown where it has none.
function constructFirstAuditConfig(input: {
    asAt: number;
    columnAuditDuration?: number | undefined;
    columns: ContentAuditConfig['columns'];
    isComplete: boolean;
    issues: SampleIssue[];
    lineCounts?: PreviewLineCounts | undefined;
    parseDuration?: number | undefined;
    recordCount: number;
    replacementCharacterCount: number | undefined;
    size: number;
    sourceWaitDuration: number;
    startDuration: number;
    startedAt: number;
}): ContentAuditConfig {
    const {
        asAt,
        columnAuditDuration,
        columns,
        isComplete,
        issues,
        lineCounts,
        parseDuration,
        recordCount,
        replacementCharacterCount,
        size,
        sourceWaitDuration,
        startDuration,
        startedAt
    } = input;
    return {
        asAt,
        byteCount: size,
        columns,
        commentLineCount: lineCounts?.commentLineCount,
        duration: performance.now() - startedAt,
        emptyLineCount: lineCounts?.emptyLineCount,
        invalidFieldLengthCount: lineCounts?.invalidFieldLengthCount,
        isComplete,
        issueCount: issues.length,
        issues: issues.slice(0, MAX_KEPT_ISSUE_COUNT),
        lineCount: lineCounts?.lineCount,
        recordCount,
        replacementCharacterCount,
        startDuration,
        sourceWaitDuration,
        parseDuration,
        columnAuditDuration
    };
}

// Passes the stream through until the limit is reached or the stop signal fires, then ends it just after the next record.
// Ending the stream, rather than aborting, lets the parser finish normally, so its counts are kept and no record is cut
// in two. The limit is a minimum, because a record that runs past it is read to its end. Line breaks inside quotes do not
// end a record, so every byte is checked for quotes, even while no limit is near. A large piece is handed over a part at a
// time, the rest kept for the next read, so the byte count follows what the parser has taken.
function endAtRecordBoundary(
    stream: ReadableStream<Uint8Array>,
    options: Pick<AuditObjectContentOptions, 'byteLimit' | 'stopSignal'> & { delimitedTextReadingConfig: DelimitedTextReadingConfig; encodingId: string }
): { byteCount: () => number; isComplete: () => boolean; stream: ReadableStream<Uint8Array> } {
    const reader = stream.getReader();
    const recordEndFinder = constructRecordEndFinder(options.encodingId, options.delimitedTextReadingConfig);
    let byteCount = 0;
    let isComplete = false;
    let pendingBytes: Uint8Array | undefined; // What is left of the last piece read, not yet handed over.
    const boundedStream = new ReadableStream<Uint8Array>(
        {
            async pull(controller): Promise<void> {
                let pieceBytes = pendingBytes;
                if (pieceBytes == null) {
                    const result = await reader.read();
                    if (result.done) {
                        isComplete = true;
                        controller.close();
                        return;
                    }
                    pieceBytes = result.value;
                }
                const bytes = pieceBytes.subarray(0, MAX_AUDIT_READ_BYTE_COUNT); // A view, not a copy.
                pendingBytes = pieceBytes.length > MAX_AUDIT_READ_BYTE_COUNT ? pieceBytes.subarray(MAX_AUDIT_READ_BYTE_COUNT) : undefined;
                const limit = options.stopSignal?.aborted === true ? byteCount : (options.byteLimit ?? Infinity);
                const recordEnd = recordEndFinder(bytes, byteCount, limit - byteCount);
                if (recordEnd == null) {
                    byteCount += bytes.length;
                    controller.enqueue(bytes);
                    return;
                }
                byteCount += recordEnd;
                pendingBytes = undefined;
                controller.enqueue(bytes.subarray(0, recordEnd));
                controller.close();
                await reader.cancel();
            },
            cancel(reason): Promise<void> {
                return reader.cancel(reason);
            }
        },
        { highWaterMark: 0 }
    );
    return { byteCount: () => byteCount, isComplete: () => isComplete, stream: boundedStream };
}

// Finds where the first record to end at or after 'searchFrom' ends in a piece of the item, remembering across pieces
// whether a quote is open. Doubled quotes inside a value close and reopen it, which leaves the answer right. UTF-8 never
// uses these byte values inside a longer character. UTF-16 and UTF-32 can, so they are read as two- and four-byte units,
// in which every other byte of these characters is zero.
// The quote character the user chose is looked for when it is one byte of UTF-8, and no quote when it is longer or
// there is none. An escape character of its own hides the character after it, and a chosen record delimiter ends a
// record in place of a line ending. Those two are only looked for in an encoding of one-byte units. UTF-16 and UTF-32
// are searched for line endings and take no escape character, so a record there can be cut inside a value that holds
// either.
function constructRecordEndFinder(encodingId: string, readingConfig: DelimitedTextReadingConfig): (bytes: Uint8Array, position: number, searchFrom: number) => number | undefined {
    const decoderId = resolveDecoderId(encodingId);
    const unitByteCount = determineCodeUnitByteCount(decoderId);
    const lowByteOffset = decoderId === 'utf-16be' || decoderId === 'utf-32-be' ? unitByteCount - 1 : 0;
    const isOtherUnitByteZero = (bytes: Uint8Array, unitStart: number): boolean => {
        for (let offset = 0; offset < unitByteCount; offset++) if (offset !== lowByteOffset && bytes[unitStart + offset] !== 0) return false;
        return true;
    };
    const { escapeCharacter, quoteCharacter, recordDelimiter } = readingConfig;
    const quoteByte = findSingleByte(quoteCharacter);
    const escapeByte = unitByteCount === 1 && escapeCharacter !== undefined && escapeCharacter !== quoteCharacter ? findSingleByte(escapeCharacter) : undefined;
    const recordEndBytes = unitByteCount === 1 && recordDelimiter !== undefined && recordDelimiter !== '' ? new TextEncoder().encode(recordDelimiter) : undefined;
    const lastRecordEndByte = recordEndBytes?.at(-1);
    let quoteIsOpen = false;
    let isNextByteEscaped = false;

    // Whether a record ends at the byte at 'index', which is a line ending's or the last of the chosen delimiter's. A
    // carriage return ends a record unless a line feed follows it, which ends it instead.
    const isRecordEnd = (bytes: Uint8Array, index: number): boolean => {
        if (recordEndBytes === undefined) return bytes[index] === LINE_FEED_BYTE || bytes[index + unitByteCount] !== LINE_FEED_BYTE;
        const delimiterStart = index - recordEndBytes.length + 1;
        if (delimiterStart < 0) return false;
        for (let offset = 0; offset < recordEndBytes.length; offset++) if (bytes[delimiterStart + offset] !== recordEndBytes[offset]) return false;
        return true;
    };

    // Where the record ends if the byte at 'index' ends it, noting a quote that opens or closes on the way.
    const checkByte = (bytes: Uint8Array, index: number, position: number, searchFrom: number): number | undefined => {
        if (isNextByteEscaped) {
            isNextByteEscaped = false;
            return undefined;
        }
        const byte = bytes[index];
        const isQuote = byte === quoteByte;
        const isEscape = byte === escapeByte;
        const isRecordEndByte = recordEndBytes === undefined ? byte === LINE_FEED_BYTE || byte === CARRIAGE_RETURN_BYTE : byte === lastRecordEndByte;
        if (!isQuote && !isEscape && !isRecordEndByte) return undefined;
        if (unitByteCount > 1 && ((position + index) % unitByteCount !== lowByteOffset || !isOtherUnitByteZero(bytes, index - lowByteOffset))) return undefined;
        if (isEscape && quoteIsOpen) isNextByteEscaped = true;
        else if (isQuote) quoteIsOpen = !quoteIsOpen;
        else if (isRecordEndByte && !quoteIsOpen && index >= searchFrom && isRecordEnd(bytes, index)) return index + unitByteCount - lowByteOffset;
        return undefined;
    };

    return (bytes, position, searchFrom): number | undefined => {
        let index = 0;
        // A whole item is checked even when it is read to its end, because a stop can come at any byte. Before
        // 'searchFrom' no record can end, so all that matters there is whether a quote is left open, which an encoding of
        // one-byte units lets be worked out four bytes at a time. The bytes before the first whole word of the buffer are
        // checked one at a time, as are those from the word that holds 'searchFrom' on. An escape character of its own
        // has every byte checked, because the byte after one does not count.
        if (unitByteCount === 1 && quoteByte !== undefined && escapeByte === undefined) {
            const wordOfQuotes = quoteByte * WORD_OF_ONES;
            const headByteCount = Math.min(bytes.length, (BYTES_PER_WORD - (bytes.byteOffset % BYTES_PER_WORD)) % BYTES_PER_WORD);
            for (; index < headByteCount; index++) {
                const recordEnd = checkByte(bytes, index, position, searchFrom);
                if (recordEnd !== undefined) return recordEnd;
            }
            const words = new Uint32Array(bytes.buffer, bytes.byteOffset + headByteCount, Math.floor((bytes.length - headByteCount) / BYTES_PER_WORD));
            const wordCount = Math.min(words.length, Math.max(0, Math.floor((searchFrom - headByteCount) / BYTES_PER_WORD)));
            let quoteParity = 0;
            for (let wordIndex = 0; wordIndex < wordCount; wordIndex++) {
                const differences = (words[wordIndex] ?? 0) ^ wordOfQuotes; // A byte of zero where the word holds a quote.
                // The high bit of each byte that is zero, and of no other.
                const quoteMarks = ~(((differences & WORD_OF_LOW_BITS) + WORD_OF_LOW_BITS) | differences | WORD_OF_LOW_BITS);
                if (quoteMarks === 0) continue;
                const quoteBits = quoteMarks >>> 7; // One bit a byte, so folding the bytes together leaves whether the count is odd.
                quoteParity ^= quoteBits ^ (quoteBits >>> 8) ^ (quoteBits >>> 16) ^ (quoteBits >>> 24);
            }
            if ((quoteParity & 1) === 1) quoteIsOpen = !quoteIsOpen;
            index += wordCount * BYTES_PER_WORD;
        } else if (unitByteCount === 1 && quoteByte === undefined && escapeByte === undefined) {
            index = Math.max(0, Math.min(bytes.length, searchFrom)); // With no quote to follow, nothing before 'searchFrom' matters.
        }
        for (; index < bytes.length; index++) {
            const recordEnd = checkByte(bytes, index, position, searchFrom);
            if (recordEnd !== undefined) return recordEnd;
        }
        return undefined;
    };
}

// The byte of a character that is one byte of UTF-8. Undefined for a longer character, and for no character.
function findSingleByte(character: string): number | undefined {
    const bytes = new TextEncoder().encode(character);
    return bytes.length === 1 ? bytes[0] : undefined;
}

function determineCodeUnitByteCount(decoderId: string): number {
    if (decoderId.startsWith('utf-32')) return 4;
    return decoderId.startsWith('utf-16') ? 2 : 1;
}

// Passes the stream through, counting the bytes the parser has taken, for an audit's progress.
function countBytes(stream: ReadableStream<Uint8Array>): { byteCount: () => number; isComplete: () => boolean; stream: ReadableStream<Uint8Array> } {
    const reader = stream.getReader();
    let byteCount = 0;
    let isComplete = false;
    const countedStream = new ReadableStream<Uint8Array>(
        {
            async pull(controller): Promise<void> {
                const result = await reader.read();
                if (result.done) {
                    isComplete = true;
                    controller.close();
                    return;
                }
                byteCount += result.value.length;
                controller.enqueue(result.value);
            },
            cancel(reason): Promise<void> {
                return reader.cancel(reason);
            }
        },
        { highWaterMark: 0 }
    );
    return { byteCount: () => byteCount, isComplete: () => isComplete, stream: countedStream };
}

// Passes the stream through, adding up how long the parser waits for each chunk, so an audit can show how much of its
// time went on fetching the item rather than reading it. A chunk is only asked for when the parser wants one, so the
// wait is time the parser sat idle. The browser keeps receiving the item meanwhile, so this does not slow the fetch.
function timeSourceWaits(stream: ReadableStream<Uint8Array>): { stream: ReadableStream<Uint8Array>; waitDuration: () => number } {
    const reader = stream.getReader();
    let waitDuration = 0;
    const timedStream = new ReadableStream<Uint8Array>(
        {
            async pull(controller): Promise<void> {
                const startedAt = performance.now();
                const result = await reader.read();
                waitDuration += performance.now() - startedAt;
                if (result.done) controller.close();
                else controller.enqueue(result.value);
            },
            cancel(reason): Promise<void> {
                return reader.cancel(reason);
            }
        },
        { highWaterMark: 0 }
    );
    return { stream: timedStream, waitDuration: () => waitDuration };
}

// Loads the tool the user chose for the format, or the format's default. Returns the id of the tool actually used.
// Parses the preview's bytes in a data format, decoded as an audit and a load decode them, with the tool and value
// delimiter given, or else the format's default tool and the delimiter detected. Returns undefined when there is no
// text, or no tool reads the format yet. Delimited text
// with no delimiter found is parsed again with the default delimiter, so the records match the delimiter reported. A
// delimiter that was given is the only one tried. Whether the preview holds the whole item decides if a quote left open
// at its end is an error, or a value the preview cut off.
// A nested format whose structure was mapped is read from the part at 'structurePath'. With no part chosen or suggested,
// there are no records until the user chooses one. When its structure could not be read at all, such as in an encoding
// its parser does not read, the structure's issues are the sample's.
async function parsePreviewText(input: {
    bytes: Uint8Array;
    dataFormatId: DataFormatId | undefined;
    delimitedTextReadingConfig: DelimitedTextReadingConfig | undefined;
    encodingId: string;
    isComplete: boolean;
    parserId: string | undefined;
    parseTiming: { duration: number };
    startTiming: { duration: number };
    structureIndex: StructureIndex | undefined;
    structurePath: StructurePath | undefined;
    text: string | undefined;
    toolConfigs: ToolConfig[];
    valueDelimiterId: ValueDelimiterId | undefined;
}): Promise<{ parserId: string; parsePreviewResult: ParsePreviewResult; structurePath: StructurePath | undefined; valueDelimiterId: ValueDelimiterId | undefined } | undefined> {
    const { bytes, dataFormatId, delimitedTextReadingConfig, encodingId, isComplete, parserId, parseTiming, startTiming, structureIndex, structurePath, text, toolConfigs } = input;
    const { valueDelimiterId } = input;
    if (dataFormatId == null || text == null || listParserToolConfigs(toolConfigs, dataFormatId).length === 0) return undefined;

    const { parser, parserId: usedParserId } = await addDuration(startTiming, () => loadParser(toolConfigs, dataFormatId, parserId));
    if (structureIndex != null) {
        const isUnreadable = structureIndex.nodes.length === 0 && structureIndex.issues.length > 0;
        if (isUnreadable || structurePath == null) {
            const issues = isUnreadable ? structureIndex.issues : [];
            return {
                parserId: usedParserId,
                parsePreviewResult: { issues, parsedRecords: [], recordDelimiterId: '\n', valueDelimiterId: undefined },
                structurePath: undefined,
                valueDelimiterId: undefined
            };
        }
        const parsePreviewResult = await addDuration(parseTiming, () => parser.parsePreview(bytes, { dataFormatId, encodingId, isComplete, structurePath, valueDelimiterIds: [] }));
        return { parserId: usedParserId, parsePreviewResult, structurePath, valueDelimiterId: undefined };
    }
    const valueDelimiterIds = valueDelimiterId == null ? VALUE_DELIMITER_CONFIGS.map(({ id }) => id) : [valueDelimiterId];
    const firstParsePreviewResult = await addDuration(parseTiming, () =>
        parser.parsePreview(bytes, { dataFormatId, delimitedTextReadingConfig, encodingId, isComplete, valueDelimiterIds })
    );
    const isDelimitedText = dataFormatId === 'dtv';
    const parsePreviewResult =
        isDelimitedText && valueDelimiterId == null && firstParsePreviewResult.valueDelimiterId == null
            ? await addDuration(parseTiming, () =>
                  parser.parsePreview(bytes, { dataFormatId, delimitedTextReadingConfig, encodingId, isComplete, valueDelimiterIds: [DEFAULT_VALUE_DELIMITER_ID] })
              )
            : firstParsePreviewResult;
    const reportedValueDelimiterId = isDelimitedText
        ? (valueDelimiterId ?? parsePreviewResult.valueDelimiterId ?? DEFAULT_VALUE_DELIMITER_ID)
        : parsePreviewResult.valueDelimiterId;
    return { parserId: usedParserId, parsePreviewResult, structurePath: undefined, valueDelimiterId: reportedValueDelimiterId };
}

// Maps the structure of a nested item from the preview's bytes, with the tool that reads its format. Undefined for a
// format that does not nest, or when its tool does not map structure, which then reads the item its own way.
async function previewStructure(input: {
    dataFormatId: DataFormatId | undefined;
    filePreview: FilePreviewResult;
    parserId: string | undefined;
    parseTiming: { duration: number };
    startTiming: { duration: number };
    toolConfigs: ToolConfig[];
}): Promise<StructureIndex | undefined> {
    const { dataFormatId, filePreview, parserId, parseTiming, startTiming, toolConfigs } = input;
    const isMapped =
        dataFormatId != null &&
        STRUCTURED_DATA_FORMAT_IDS.has(dataFormatId) &&
        listParserToolConfigs(toolConfigs, dataFormatId).length > 0 &&
        resolveParserToolConfig(toolConfigs, dataFormatId, parserId).actionNames?.includes('buildStructureIndex') === true;
    if (!isMapped) return undefined;
    const parser = await addDuration(startTiming, () => loadStructuredParser(toolConfigs, dataFormatId, parserId));
    const stream = new Blob([filePreview.bytes as Uint8Array<ArrayBuffer>]).stream();
    const encodingId = filePreview.decodedEncodingId ?? 'utf-8';
    return await addDuration(parseTiming, () =>
        parser.buildStructureIndex(stream, {
            abortSignal: new AbortController().signal, // The bytes are already in memory, so there is nothing to cancel.
            dataFormatId,
            encodingId,
            isComplete: filePreview.isComplete,
            maxDepth: undefined,
            onProgress: undefined
        })
    );
}

// Reads a parser's chunks one at a time and adds up how long each read takes, so the parser's time is kept apart from
// what is done with each chunk once it is read. The total includes any wait for the item's bytes.
function timeParserReads<T, TReturn>(parsing: AsyncIterator<T, TReturn>): { duration: () => number; readNext: () => Promise<IteratorResult<T, TReturn>> } {
    let duration = 0;
    return {
        duration: () => duration,
        async readNext(): Promise<IteratorResult<T, TReturn>> {
            const startedAt = performance.now();
            const result = await parsing.next();
            duration += performance.now() - startedAt;
            return result;
        }
    };
}

// Adds the time a call takes to 'timing', so loading a parser's tool and the parser's own time are kept apart.
async function addDuration<T>(timing: { duration: number }, call: () => Promise<T>): Promise<T> {
    const startedAt = performance.now();
    try {
        return await call();
    } finally {
        timing.duration += performance.now() - startedAt;
    }
}

async function loadParser(toolConfigs: ToolConfig[], dataFormatId: DataFormatId, parserId: string | undefined): Promise<{ parser: ParserInterface; parserId: string }> {
    const parserToolConfig = resolveParserToolConfig(toolConfigs, dataFormatId, parserId);
    const parser = await loadTool<ParserInterface>(toolConfigs, parserToolConfig.id.slice(TOOL_NAME_PREFIX.length));
    return { parser, parserId: parserToolConfig.id };
}

// The tool for a nested format, which must also map structure.
async function loadStructuredParser(toolConfigs: ToolConfig[], dataFormatId: DataFormatId, parserId: string | undefined): Promise<StructuredParserInterface> {
    const { parser, parserId: usedParserId } = await loadParser(toolConfigs, dataFormatId, parserId);
    if (!('buildStructureIndex' in parser)) {
        throw new AppError(
            `Tool '${usedParserId}' does not map the structure of '${dataFormatId}' items.`,
            'dpuse-shared.component.module.connector.objectParsing.loadStructuredParser'
        );
    }
    return parser as StructuredParserInterface;
}
