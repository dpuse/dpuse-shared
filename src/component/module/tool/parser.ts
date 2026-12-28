// ── DPUse Framework
import type { DelimitedTextReadingConfig } from '@/component/dataView';
import type { ColumnAuditConfig, ColumnReadingConfig, DataFormatId, DateOrderId, DecimalSeparatorId } from '@/component/dataView';
import type { DeclaredColumnConfig, ParsedRecord, RecordDelimiterId, SampleIssue, ValueDelimiterId } from '@/component/dataView';
import type { ParsedRecordsChunk, RetrieveRecordsSummary } from '@/component/module/connector';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// What every parser tool implements. A tool reads one or more data formats and is told which one with each call, so a
// tool that reads both JSON and JSON Lines needs no second class. A parser that cannot read a format leaves it out of
// its config, so these methods are never called with one it does not list.
export interface ParserInterface {
    // Yields the records a chunk at a time, then returns the summary. The parser reads no further until the next chunk is
    // asked for, so a slow receiver, such as a store being written to, holds the read back rather than letting records
    // pile up in memory.
    parseStream: (stream: ReadableStream<Uint8Array>, options: ParseStreamOptions) => AsyncGenerator<ParsedRecordsChunk, ParseStreamSummary, undefined>;
    // Reads the bytes of a preview, decoded as 'parseStream' decodes them, so a preview reads an item the same way as an
    // audit and a load.
    parsePreview: (bytes: Uint8Array, options: ParsePreviewOptions) => Promise<ParsePreviewResult>;
    // Reads the records as 'parseStream' does and audits their values itself, so no record is handed over to be audited.
    // Yields the number of records each part of the stream held, then returns what the audit read. A parser written in
    // JavaScript audits with the shared reader library, 'dpuse-reader-shared', as it reads.
    auditStream: (stream: ReadableStream<Uint8Array>, options: AuditStreamOptions) => AsyncGenerator<{ recordCount: number }, StreamAudit, undefined>;
    // Reads the records as 'parseStream' does and reads each value as its column's type itself, so a load is handed
    // values a column at a time and no text to convert. Only a parser that can convert has it, and a load without it
    // reads the records with 'parseStream'.
    convertStream?: (stream: ReadableStream<Uint8Array>, options: ConvertStreamOptions) => AsyncGenerator<ConvertedRecordsChunk, ParseStreamSummary, undefined>;
}

// A parser for a nested format, such as JSON, XML or a workbook, also maps the item's structure. The user browses the map
// and chooses the part that becomes a data view's table, so one item can give several data views. Only the parser knows
// the format, so everything outside it moves through the structure by the locators it hands out.
export interface StructuredParserInterface extends ParserInterface {
    buildStructureIndex: (stream: ReadableStream<Uint8Array>, options: BuildStructureIndexOptions) => Promise<StructureIndex>;
    listStructureEntries: (stream: ReadableStream<Uint8Array>, options: ListStructureEntriesOptions) => Promise<ListStructureEntriesResult>;
}

// ── Parse Preview ─ Reads the bytes of a preview.
export interface ParsePreviewOptions {
    dataFormatId: DataFormatId;
    delimitedTextReadingConfig?: DelimitedTextReadingConfig | undefined; // The settings the user chose for delimited text. Its defaults when undefined. Other formats ignore them.
    encodingId: string; // The encoding the preview's text was decoded with.
    isComplete: boolean; // Whether the preview is the whole item. A quote left open at the end of a preview cut short is a value the preview stopped in, not an error.
    structurePath?: StructurePath | undefined; // The part to read as the table, in a nested format. The top of the item when undefined. Other formats ignore it.
    valueDelimiterIds: ValueDelimiterId[]; // Candidates for delimited text, tried in order. Other formats ignore them.
}

export interface ParsePreviewResult {
    hasHeaders?: boolean | undefined; // Set by a parser whose first record is always a header, such as column names taken from JSON keys. Undefined when the records must be inspected to tell.
    issues: SampleIssue[]; // Every record the parser could not read, in the order found. Empty when the preview parsed cleanly.
    parsedRecords: ParsedRecord[];
    recordDelimiterId: RecordDelimiterId;
    valueDelimiterId: ValueDelimiterId | undefined; // Undefined when the preview is not delimited text.
}

// ── Parse Stream ─ Reads a whole item, for retrieving records and for an audit.
export interface ParseStreamOptions {
    abortSignal: AbortSignal;
    byteLimit?: number | undefined; // A structured parser stops at the first item to end after this many bytes. Delimited text is cut by the caller instead.
    chunkSize: number | undefined; // Records per chunk. The parser's own default when undefined.
    dataFormatId: DataFormatId;
    delimitedTextReadingConfig?: DelimitedTextReadingConfig | undefined; // The settings the user chose for delimited text. Its defaults when undefined. Other formats ignore them.
    encodingId: string;
    stopSignal?: AbortSignal | undefined; // A structured parser stops at the end of the next item and keeps its counts, unlike an abort. Delimited text is cut by the caller instead.
    structurePath?: StructurePath | undefined; // The part to read as the table, in a nested format. The top of the item when undefined. Other formats ignore it.
    valueDelimiterId: ValueDelimiterId;
}

// What a parser counted while reading a whole item, for an audit or a load to report. A header record counts as a
// record. A record the parser cannot read is skipped and reported as an issue, so one bad record does not stop the read.
// A format that cannot be read past a problem, such as a JSON document with a syntax error, stops there, reports the
// issue and is not complete.
export interface ParseStreamSummary extends RetrieveRecordsSummary {
    auditDuration?: number | undefined; // In milliseconds, the part of the parser's time spent auditing the values. Only from 'auditStream', where the parser audits them itself.
    byteCount: number; // Bytes read.
    commentLineCount: number; // Lines that are wholly a comment.
    emptyLineCount: number; // Lines with nothing on them.
    isComplete?: boolean | undefined; // Set by a structured parser that stopped early at 'byteLimit', 'stopSignal' or a problem it cannot read past, and false from a delimited text parser that stopped at its record limit. Otherwise delimited text leaves the caller to tell.
    issueCount: number; // Records the parser could not read.
    issues: SampleIssue[]; // The first 'MAX_KEPT_ISSUE_COUNT' of them, in the order found.
    lineCount: number; // Lines read.
    nonUniformRecordCount: number; // Records with a different number of values from the first record.
    replacementCharacterCount: number | undefined; // '\uFFFD' characters decoding put in place of bytes the encoding cannot read. Undefined when the parser does not count them.
}

// ── Audit Stream ─ Reads a whole item and audits its columns inside the parser.
export interface AuditStreamOptions extends ParseStreamOptions {
    hasHeaders: boolean | undefined; // False counts the first record as data. Otherwise it is held back for the caller to decide.
}

// What an audit read, before its columns are completed. The caller decides whether the record held back is a header,
// from each column's counts by type key, then completes the columns or discards them. One of the two must be called,
// because a parser may hold the columns in memory it has to free.
export interface StreamAudit {
    complete: (options: CompleteStreamAuditOptions) => StreamAuditResult;
    discard: () => void;
    inferenceCounts: Record<string, number>[]; // Without the numbers whose decimal separator the column has yet to settle.
    leadingRecord: ParsedRecord | undefined; // The first record, when it was held back.
    summary: ParseStreamSummary;
}

export interface CompleteStreamAuditOptions {
    countsLeadingRecord: boolean; // The record held back is data, not a header.
    dateOrderId: DateOrderId; // The locale's, which settles a column whose dates prove neither order.
    decimalSeparatorId: DecimalSeparatorId; // The locale's, which settles a column whose numbers prove neither separator.
    declaredColumnConfigs: DeclaredColumnConfig[] | undefined; // The columns the item's source states, by position, whose types are taken in place of the ones the values suggest.
    labels: string[]; // The columns' names, by position, which can support a column's holding categories.
}

export interface StreamAuditResult {
    columns: StreamAuditColumn[];
    dataRecordCount: number;
}

// What the audit found in a column, under the names 'ColumnAuditConfig' gives them. The label, whether the column has
// missing values and the column of its units are left to the caller, which is handed what it needs to work them out.
export interface StreamAuditColumn extends Partial<Omit<ColumnAuditConfig, 'hasMissingValues' | 'label' | 'leadingInferenceCounts'>> {
    plainNumberValueCount: number; // Numbers with no percent sign.
    unitCounts: [string, number][]; // By unit, in the order each was first counted: a currency as written, or '%'.
    valueCount: number; // Values that are not void, valid or not.
}

// ── Convert Stream ─ Reads a whole item and reads each value as its column's type inside the parser.
export interface ConvertStreamOptions extends ParseStreamOptions {
    columnConfigs: ColumnReadingConfig[];
    hasHeaders: boolean; // The first record is a header, so it is left out.
    requiresArrowColumns?: boolean | undefined; // The store takes a column as Apache Arrow keeps it, so each column is handed over as an 'ArrowColumn'.
}

// The records read from one part of the stream, a column at a time, each value already read as its column's type.
export interface ConvertedRecordsChunk {
    columns: ConvertedColumn[]; // In the order of the column configs, the ones a load ignores included.
    headerRecord?: ParsedRecord; // The header left out, on the first chunk only, for the caller to check against the one it expects.
    invalidValueCounts: number[]; // By column, the values that hold something and do not fit the column's type, which are left out.
    recordCount: number;
}

// A column's values. 'states' has one entry for each record: 0 for no value and 1 for a value. A boolean is 1 for true
// and 2 for false. A number's 2 means a whole number too large to be exact as a number, held in 'bigInts', which has
// only those, in record order.
export type ConvertedColumn =
    | ArrowColumn
    | { states: Uint8Array; typeId: 'boolean' }
    | { bigInts: BigInt64Array; numbers: Float64Array; states: Uint8Array; typeId: 'numeric' }
    | { milliseconds: Float64Array; states: Uint8Array; typeId: 'temporal' }
    | { typeId: 'text'; values: (string | null)[] }
    | { typeId: 'unknown' };

// A column's values as Apache Arrow keeps them, for a store that takes Arrow, as DuckDB does: one block of values in
// the column's Arrow type, with a bit for each value that says whether it is present. The store takes the blocks as
// they are, so no value is read or copied one at a time. A date is its day number since 1970, a time the milliseconds
// of its day, and a date and time the milliseconds since 1970. Text is one run of UTF-8 bytes, and 'valueOffsets'
// says where each value starts and the last one ends.
export type ArrowColumn = { nullCount: number; typeId: 'arrow'; validity: Uint8Array } & (
    | { arrowTypeId: 'bool'; data: Uint8Array } // A bit for each value, lowest bit first, set for true.
    | { arrowTypeId: 'dateDay' | 'timeMillisecond'; data: Int32Array }
    | { arrowTypeId: 'float64'; data: Float64Array }
    | { arrowTypeId: 'int64' | 'timestampMillisecond'; data: BigInt64Array }
    | { arrowTypeId: 'utf-8'; data: Uint8Array; valueOffsets: Int32Array }
);
export type ArrowTypeId = ArrowColumn['arrowTypeId'];

// ── Structure ─ How an item is built, read from its start. A preview reads only the start, so its index covers only what
// it read, and a viewer reads further one page at a time.
export interface BuildStructureIndexOptions {
    abortSignal: AbortSignal;
    dataFormatId: DataFormatId;
    encodingId: string; // A parser that cannot read the encoding reports an issue rather than reading the item.
    isComplete: boolean; // Whether the stream holds the whole item. A preview stops part way, which is not an error.
    maxDepth: number | undefined; // Parts nested deeper are counted in their parent but not indexed. The parser's own default when undefined.
    onProgress: ((byteCount: number) => void) | undefined; // Bytes read so far, for a progress bar.
}

export interface StructureIndex {
    byteCount: number; // Bytes read.
    isComplete: boolean; // Whether the whole item was read.
    issues: SampleIssue[]; // Why reading stopped early, such as a syntax error. The nodes read before it are kept.
    nodes: StructureNode[]; // In the order they start, so a parent comes before its children. Only a list's first items are indexed, to show its shape.
    suggestedStructurePath: StructurePath | undefined; // The part to read as the table when only one reads naturally as rows. Undefined when there is none, or several to choose from.
    tableCandidateCount: number;
}

export interface StructureNode {
    checkpoints: StructureCheckpoint[]; // Where every so many items of a list start, so a later page can be read without the items before it. Empty for an object.
    childCount: number; // Those read so far, when the node is not complete.
    isComplete: boolean; // Whether the node ended within what was read.
    isTableCandidate: boolean; // A list whose items are all objects, which reads naturally as rows.
    keys: string[]; // An object's keys, or the keys found in a list's object items, in the order first found. Capped by the parser.
    kindId: StructureContainerKindId;
    locator: StructureLocator;
    path: StructurePath;
}

export interface StructureCheckpoint {
    itemIndex: number;
    locator: StructureLocator;
}

// Where to start reading a part of the item, made by the parser and handed back to it unchanged. A caller only fetches
// the bytes it names, so formats that need more than a byte range to carry on, such as XML namespaces or a workbook's
// shared strings, keep it in 'state'.
export interface StructureLocator {
    endOffset: number | undefined; // The byte after the part. Undefined when it did not end within what was read, so reading goes on to the end of the item.
    startOffset: number;
    state: string | undefined; // The parser's own context for carrying on from 'startOffset'. Undefined when the bytes alone are enough.
}

export type StructureContainerKindId = 'list' | 'object';
export type StructureKindId = StructureContainerKindId | 'boolean' | 'null' | 'number' | 'string';

// The keys and item indexes from the top of the item down to a part. An empty path is the top. Segments are kept apart
// rather than joined, because a key can hold any character, including a dot.
export type StructurePath = (number | string)[];

// Lists one page of the entries of a list or an object, for a viewer that opens one level at a time.
export interface ListStructureEntriesOptions {
    abortSignal: AbortSignal;
    dataFormatId: DataFormatId;
    entryCount: number; // The most entries to list.
    locator: StructureLocator; // The node's own locator, a checkpoint's, or the 'nextLocator' of the page before.
    maxValueLength: number | undefined; // Longer text values are cut short. The parser's own default when undefined.
    path: StructurePath; // The node being listed.
}

export interface ListStructureEntriesResult {
    entries: StructureEntry[];
    issues: SampleIssue[]; // Why listing stopped early, such as a syntax error. The entries read before it are kept.
    nextLocator: StructureLocator | undefined; // Where the next page starts. Undefined when the node has no more entries.
}

export interface StructureEntry {
    childCount: number | undefined; // For a list or an object only.
    isValueCut: boolean; // Whether 'value' was cut short at 'maxValueLength'.
    key: number | string; // An object entry's key, or a list item's index.
    kindId: StructureKindId;
    locator: StructureLocator;
    value: string | undefined; // A number as written, so a long one keeps every digit, and a string as decoded. Undefined for a list, an object or null.
}
