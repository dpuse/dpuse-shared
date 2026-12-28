// ── External Dependencies & Registrations
import type { FileTypeResult } from 'file-type';

// ── DPUse Framework
import type { ComponentInstanceConfig } from '@/component';
import type { EncodingDetectionConfig } from '@/encoding';
import type { StructurePath } from '@/component/module/tool';
import type { ConnectionNodeConfig, ObjectColumnConfig } from '@/component/connection';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// ── Data View
export interface DataViewConfig extends ComponentInstanceConfig {
    typeId: 'dataView';
    connectionId: string;
    connectionNodeConfig: ConnectionNodeConfig | undefined;
    readingConfig: ReadingConfig | undefined;
    readingChoiceConfig?: ReadingChoiceConfig | undefined; // The user's own choices. Kept apart, so the detected reading is never overwritten.
    sampleConfig: SampleConfig | undefined;
    contentAuditConfig: ContentAuditConfig | undefined; // Replaced whole by each audit.
    columnChoiceConfigs: ColumnChoiceConfigs | undefined; // Kept across audits, so the user's choices survive a new one.
    storeConnectorId: string | undefined;
}

// ── Reading ─ How an item is read. Detected when the item is first opened, then reused by every audit and load.
export interface ReadingConfig {
    dataFormatId: DataFormatId;
    dataFormatSourceId?: DataFormatSourceId | undefined; // Undefined when the item has no format, such as an empty file or a PDF.
    encodingCandidates?: EncodingDetectionConfig[] | undefined; // Every encoding detected, best first, each with how sure detection was. Empty when the text is all ASCII. Undefined when no text was decoded.
    encodingConfidenceLevel: number | undefined; // From 0 to 1. Undefined when the encoding was assumed, not detected.
    encodingId: string | undefined;
    encodingSourceId?: EncodingSourceId | undefined; // Undefined when no text was decoded, such as from an empty or binary file.
    fileType: FileTypeResult | undefined;
    hasHeaders: boolean | undefined;
    isDeclared?: boolean | undefined; // The item's source says how it is read, such as a resource file beside it, so the user has nothing to choose.
    parserId: string | undefined; // The config id of the parser tool. Undefined when no tool parsed the item, such as an empty file or a format no tool reads yet.
    recordDelimiterId: RecordDelimiterId | undefined;
    structurePath?: StructurePath | undefined; // The part of a nested item read as the table, as its parser suggests. Undefined when there is none, or several to choose from.
    valueDelimiterId: ValueDelimiterId | undefined;

    // TODO: following are under review.
    // commentMarkId: string | undefined;
    // commentMarkOtherCharSeq: string | undefined;
    // linesToSkipAtStart: number | undefined;
    // quoteEscapeChar: string | undefined;
    // quoteMarkId: string | undefined;
    // quoteMarkOtherCharSeq: string | undefined;
    // recordDelimiterOtherCharSeq: string | undefined;
    // skipEmptyLines: boolean | undefined;
    // skipLinesWithEmptyValues: boolean | undefined;
    // skipLinesWithErrors: boolean | undefined;
    // valueDelimiterOtherCharSeq: string | undefined;
    // valueTrimMethodId: 'both' | 'left' | 'right' | 'none' | undefined;
}

export type DataFormatId = (typeof DATA_FORMAT_CONFIGS)[number]['id'];

// What the user chose in place of what was detected. Anything that decodes or parses the item uses a choice when there
// is one, and otherwise the detected reading.
export interface ReadingChoiceConfig {
    dataFormatId: DataFormatId | undefined;
    delimitedTextReadingConfig?: DelimitedTextReadingConfig | undefined; // Undefined when every setting is as 'DEFAULT_DELIMITED_TEXT_READING_CONFIG' has it.
    encodingId: string | undefined;
    hasHeaders: boolean | undefined;
    parserId: string | undefined;
    structurePath?: StructurePath | undefined;
    valueDelimiterId: ValueDelimiterId | undefined;
}

// ── Delimited Text Reading ─ How delimited text is read, apart from its encoding, value delimiter and headers. Nothing
// here is detected: each setting is what the user chose, or its default. The settings travel together, so a new one is
// added here and in the parsers, and nothing between them changes. A parser reads only the settings its config lists
// in 'delimitedTextSettingIds', and reads the others as their defaults.
export interface DelimitedTextReadingConfig {
    commentCharacter: string; // A line that starts with it is left out and counted as a comment line. '' for no comments.
    escapeCharacter: string | undefined; // Written before a quote character inside a quoted value. Undefined for the quote character itself, written twice.
    hasRelaxedQuotes: boolean; // A quote character inside a value that is not quoted is read as part of the value, not reported as an issue.
    maxRecordLength: number | undefined; // In characters. A longer record stops the read with an issue. No limit when undefined.
    quoteCharacter: string; // '' to read with no quote character, so one in the text is part of its value.
    recordDelimiter: string | undefined; // The characters that end a record. Undefined for the line endings the parser finds.
    recordLimit: number | undefined; // The read stops after this many records, a header record included. Every record when undefined.
    shouldSkipEmptyLines: boolean; // A line with nothing on it is left out, not read as a record of one empty value.
    shouldSkipEmptyRecords: boolean; // A record whose values are all empty is left out.
    skippedLineCount: number; // Lines left out at the start of the item, before its header or first record.
    trimSpacesId: TrimSpacesId;
    unevenRecordsId: UnevenRecordsId;
}

// The settings a parser can take. One id covers the settings that only make sense together: 'quotes' is the quote and
// escape characters, and 'emptyLines' is skipping both empty lines and records with no values.
export type DelimitedTextSettingId = (typeof DELIMITED_TEXT_SETTING_IDS)[number];

// Which spaces around a value are left out.
export type TrimSpacesId = 'both' | 'end' | 'none' | 'start';

// What is done with a record that has fewer or more values than the first. 'keep' reads it and counts it as uneven.
// The others leave out the shorter records, the longer ones or both, and report each as an issue.
export type UnevenRecordsId = 'keep' | 'skipBoth' | 'skipLonger' | 'skipShorter';

// How the data format was found.
export type DataFormatSourceId =
    | 'fileContent' // The file was recognised from its content, such as Parquet, Excel or XML.
    | 'jsonSyntax' // The text is JSON or JSON Lines.
    | 'mimeType' // Markdown, recognised from the MIME type.
    | 'extension' // Markdown, recognised from the file extension.
    | 'default'; // None of the above, so the text is treated as delimited text.

// How the encoding was found.
export type EncodingSourceId =
    | 'byteOrderMark' // The file starts with a byte order mark.
    | 'xmlDeclaration' // The XML declaration names it.
    | 'xmlDefault' // XML with no byte order mark or declaration, which XML defines as UTF-8.
    | 'utf8Validation' // The text is valid UTF-8 and contains characters other than ASCII.
    | 'detection' // jschardet's best guess that the browser can decode.
    | 'asciiAssumption' // The text is all ASCII, so UTF-8 is assumed.
    | 'fallback'; // jschardet found no encoding that the browser can decode, so UTF-8 is used.
export type RecordDelimiterId = '\n' | '\r' | '\r\n'; // TODO: We need a special value here (NOT '') for when a user specified delimiter is implemented.
// A value delimiter DPUse offers, what the user typed, or '' for a format with none.
export type ValueDelimiterId = OfferedValueDelimiterId | OtherValueDelimiterId | '';
export type OfferedValueDelimiterId = (typeof VALUE_DELIMITER_CONFIGS)[number]['id'];
// The typed text travels inside the id, so every connector, the engine and the saved data view pass it on unchanged.
// One delimiter is 'other:' and its text. Several delimiters, which split values at once, are 'others:' and their texts
// as a JSON array, because a delimiter can hold any character, so no character can separate them.
export type OtherValueDelimiterId = `${typeof OTHER_VALUE_DELIMITER_PREFIX}${string}` | `${typeof OTHER_VALUE_DELIMITERS_PREFIX}${string}`;

// ── Sample Configuration ─ The start of an item, as text and parsed records. Small enough to hold in memory and save
// with the data view, unlike the whole item an audit reads.
// The sample is read with the user's choices, so it records what it was actually read with. An audit or a load reads the
// item the same way.
export interface SampleConfig {
    dataFormatId?: DataFormatId | undefined; // The format the sample was read in: the chosen one, or the detected one when nothing was chosen.
    delimitedTextReadingConfig?: DelimitedTextReadingConfig | undefined; // The settings the sample was read with, when the user chose any.
    decodedEncodingId?: string | undefined; // The encoding the text was decoded with: the chosen one, or the detected one when nothing was chosen. UTF-8 when that encoding cannot be decoded.
    hasHeaders?: boolean | undefined; // Whether the sample's first record is a header record.
    issues: SampleIssue[]; // Problems found while sampling, such as an empty file or parse errors.
    parsedRecords?: ParsedRecord[] | undefined; // Saved only for an item with no text to parse them from again, such as a table. For any other item they are parsed from 'text' when needed, so the sample is not stored twice.
    parserId?: string | undefined; // The config id of the parser tool that read the sample. Undefined when no tool read it.
    recordDelimiterId?: RecordDelimiterId | undefined;
    replacementCharacterCount?: number | undefined; // How many '\uFFFD' characters decoding put in place of bytes the decoded encoding cannot read. Undefined when no text was decoded.
    size: number | undefined; // The bytes the text and records came from. Undefined when the item is not read as bytes.
    structurePath?: StructurePath | undefined; // The part of a nested item the records were read from. Undefined when none has been chosen, so there are no records.
    text: string | undefined;
    valueDelimiterId?: ValueDelimiterId | undefined;
}

// A sample as a preview returns it, which always has its records.
export type PreviewSampleConfig = SampleConfig & { parsedRecords: ParsedRecord[] };

// A problem found while sampling an item. The sample still holds whatever was read, so the item can be shown and read
// again with other settings.
export interface SampleIssue {
    columnNumber?: number | undefined; // Where on 'lineNumber' the problem is, counting characters from 1. Undefined when the parser does not say.
    endLineNumber: number | undefined; // Set when the issue spans several lines, such as an unclosed quote that runs on to where the parser stopped.
    fieldNumber: number | undefined; // The value's position in its record, counting from 1.
    id: string; // The parser's own code, such as 'CSV_QUOTE_NOT_CLOSED', or 'empty' for an item with no content.
    lineNumber: number | undefined; // The first line it covers, counting from 1. Undefined when the parser does not say.
    message: string; // The parser's own English text. The app shows its own wording for the ids it knows.
    severityId: SampleIssueSeverityId;
    value: string | undefined; // The value or character at fault, shortened when long.
}

export type SampleIssueSeverityId = 'error' | 'info' | 'warning'; // Only an error stops the item being read as data.

// The most issues a whole read of an item keeps, so an item with a problem on every line does not fill memory. Every
// issue is still counted.
export const MAX_KEPT_ISSUE_COUNT = 100;

// A record's values as written, spaces kept. A value with nothing written, such as ',,', is null, and an empty quoted
// value, '""', is an empty string. Quotes are not kept otherwise, because nothing else depends on them.
export type ParsedRecord = (string | null)[];

// ── Content Audit ─ What an audit found in an item. The first audit covers only the preview read when the item is
// opened, and later audits read further from its start. A count is undefined when the audit did not take it, as in the
// first audit, which does not count lines.
export interface ContentAuditConfig {
    asAt: number; // When the audit started, in milliseconds since the epoch.
    byteCount: number; // 0 when the item is not read as bytes.
    columns: ColumnAuditConfig[];
    commentLineCount: number | undefined;
    emptyLineCount: number | undefined;
    invalidFieldLengthCount: number | undefined; // Records with a different number of values from the first record.
    issueCount: number | undefined; // Records the parser could not read, in all the audit read. Undefined when no parser read the item, such as a table.
    issues: SampleIssue[]; // The first 'MAX_KEPT_ISSUE_COUNT' of them, in the order found, each with the line it is on.
    replacementCharacterCount: number | undefined; // '\uFFFD' characters decoding put in place of bytes the encoding cannot read, in all the audit read. Undefined when no text was decoded.
    duration: number; // In milliseconds.
    isComplete: boolean; // Whether the audit reached the end of the item.
    lineCount: number | undefined;
    recordCount: number; // Data records only, without the header record.
    startDuration?: number | undefined; // The part of 'duration' spent getting ready to read, such as loading the parser. Undefined when the audit did not time it.
    sourceWaitDuration: number | undefined; // The part of 'duration' spent waiting for the item's bytes, such as while it downloads. Undefined when the audit did not time it.
    parseDuration?: number | undefined; // The part of 'duration' the parser spent reading records, without the wait for bytes. A first audit adds the previewer reading the text and counting its lines. Undefined when the audit did not time it.
    columnAuditDuration?: number | undefined; // The part of 'duration' spent auditing the parsed records' values. Undefined when the audit did not time it.
}

// ── Column Reading ─ How a column's values are read from an item's text, which a load needs as well as the column
// itself. A database or an API gives typed values, so it has none of these.
export interface ColumnReadingConfig extends ObjectColumnConfig {
    derivedFromColumnIndex?: number | undefined; // For a column the audit adds, such as a number column's units: the column it is worked out from, by position.
    decimalSeparatorId: DecimalSeparatorId | undefined; // How a number such as 1,234 is read in this column. Undefined when it holds no separator.
    dateOrderId: DateOrderId | undefined; // How a date such as 03/04/2024 is read in this column. Undefined when no date in it could be read either way.
    nullWordsAreEmpty?: boolean | undefined; // For a text column: whether null words such as 'NA' or 'NULL' load as no value. They are text unless the user chooses otherwise, because 'NA' can be data.
    blankValuesAreEmpty?: boolean | undefined; // For a text column: whether blank values, such as '""' or only spaces, load as no value. They load as written unless the user chooses otherwise, as databases keep them.
}

export type DateOrderId = 'dayFirst' | 'monthFirst';

export type DecimalSeparatorId = (typeof DECIMAL_SEPARATOR_IDS)[number];

// ── Column Audit ─ What an audit found in a column's values, with how the column is read.
export interface ColumnAuditConfig extends ColumnReadingConfig {
    // ── Inference ─ Each value read one by one, before the column settles its type.
    inferenceCounts: Record<string, number>;
    leadingInferenceCounts: Record<string, number>;
    isTypeDeclared?: boolean | undefined; // The item's source states the column's type, so it was taken rather than inferred.

    // ── Reading ─ What the values show about how they are read.
    numericReadings?: Partial<Record<DecimalSeparatorId, NumericReadingConfig>> | undefined; // A column's figures for each decimal separator, for a column whose values could be read with either.
    dateReadings?: Partial<Record<DateOrderId, DateReadingConfig>> | undefined; // A column's figures for each date order, for a column whose dates could be read either way.
    formatIssueIds: FormatIssueId[] | undefined; // Why the column's format is unclear. Empty when a number, date or yes/no column is clear. Undefined when the format was not checked.
    nullWordValueCount?: number | undefined; // For a text column: how many of its values are null words, counted as values.
    unitId?: string | undefined; // For a column of numbers: the one unit its values are written with, a currency as written, such as 'USD' or '€', or '%'. A value written without it is taken to have it. Undefined when no value has a unit, or when the values have more than one, which a unit column then holds for each.
    isCategorical?: boolean | undefined; // The column appears to hold categories: text with few distinct values for its many records, such as a status or a department, or values from a known list of codes, such as country codes. A guess the values support, never a proof. False when the values do not suggest categories. Undefined when a text column has too few values to tell.

    // ── Counts
    validValueCount: number | undefined;
    invalidValueCount: number | undefined; // Values that do not fit the column's type, and so are stored as null.
    // ── Missing Values ─ Blank, empty and null values together. Each loads as no value.
    blankValueCount: number | undefined; // Values written as an empty quoted value, or as only spaces.
    emptyValueCount: number | undefined; // Nothing between the delimiters, or a record too short to reach the column.
    nullValueCount: number | undefined; // Null words such as 'NULL', and 'NA' and the like where they are read as no value.
    hasMissingValues: boolean | undefined; // Any blank, empty or null value. Invalid values are counted apart.

    // ── Formats
    validFormats: Record<string, number>; // How many values that fit the column's type have each format, e.g. 'yyyy-MM-dd', '9,999.9' or 'Yes/No'.
    validMinSize: number | undefined;
    validMaxSize: number | undefined;
    validMinWholeDigits: number | undefined;
    validMaxWholeDigits: number | undefined;
    validMinDecimals: number | undefined;
    validMaxDecimals: number | undefined;

    // ── Distinct Values
    validCountsAreEstimated?: boolean | undefined; // The distinct count and the frequent values' counts are estimates, because the column holds more distinct values than are counted exactly. The counts of the lowest and highest values are still exact.
    validDistinctValueCount: number | undefined; // Distinct values that fit the column's type. An estimate when 'validCountsAreEstimated' is set, because counting them all would hold the whole column in memory. Undefined when it cannot be told.
    validSingleValueCount?: number | undefined; // Distinct values that fit the column's type and are seen only once. Undefined when there are too many values to count.
    invalidDistinctValueCount?: number | undefined; // Distinct values that do not fit the column's type. Undefined when there are too many values to count.
    validIsUnique: boolean | undefined; // Undefined when there are too many values to tell.

    // ── Frequent Values
    validFrequentValues: Record<string, number> | undefined; // The most frequent values that fit the column's type, with how often each is seen. A number or date is counted by its value, however it is written. Estimates when 'validCountsAreEstimated' is set. Empty when none stands out.
    validLeastFrequentValues?: Record<string, number> | undefined; // The least frequent values that fit the column's type and are not already in 'validFrequentValues', with how often each is seen. Empty when there are too many to count.
    invalidFrequentValues?: Record<string, number> | undefined; // The most frequent values that do not fit the column's type, with how often each is seen. Empty when there are too many to count.
    invalidValues: Record<string, string>; // A sample of the values that do not fit, each with the type it was read as.

    // ── Range
    validLowestValues?: [string, number][] | undefined; // The lowest values that fit the column's type, lowest first, with how often each is seen. Exact however many values there are.
    validHighestValues?: [string, number][] | undefined; // The highest values that fit the column's type, highest first, with how often each is seen. Exact however many values there are.
    validValueBins?: ValueBinConfig[] | undefined; // For a column of numbers, dates or times: how many of its valid values fall in each of up to 20 ranges with round edges, such as tens or months, lowest first. One range that starts and ends at the value when every value is the same.
    validValueBinScaleId?: ValueBinScaleId | undefined; // How 'validValueBins' divides the values. Absent for ranges of equal width.
    validValueBinOutliers?: ValueBinOutlierConfig | undefined; // When a few values lie far beyond the rest, 'validValueBins' covers only about the middle 98% of them, and this counts the values beyond its first and last ranges. Undefined when the ranges cover every value.
}

// ── Declared Columns ─ The columns an item's source states, as a database or an application does, or a schema file
// beside a data file. An audit then takes each column's type rather than inferring it, and only counts the values.
export interface DeclaredColumnConfig {
    name: string; // As the item's header record writes it.
    label: string | undefined; // Shown in place of the name. Undefined to show the name.
    dataTypeId: Exclude<DataTypeId, 'unknown'> | undefined; // Undefined when the source does not say, so the type is inferred.
    dataSubtypeId: DataSubtypeId | undefined; // Undefined to take the type's 'defaultSubtypeId'.
}

// ── Declared Reading ─ How the source says its items are read, so it is not detected and the user has nothing to
// choose. A value left undefined is detected as usual.
export interface DeclaredReadingConfig {
    dataFormatId: DataFormatId;
    encodingId: string | undefined;
    hasHeaders: boolean | undefined;
    valueDelimiterId: ValueDelimiterId | undefined;
}

// What a column of numbers measures when read with one decimal separator. Choosing the other separator swaps these in.
export type NumericReadingConfig = Pick<ColumnAuditConfig, 'dataSubtypeId' | 'validMaxDecimals' | 'validMaxWholeDigits' | 'validMinDecimals' | 'validMinWholeDigits'> &
    ValueDistributionConfig;

// What a column of dates measures when read in one date order. Choosing the other order swaps these in.
export type DateReadingConfig = Pick<ColumnAuditConfig, 'validFormats'> & ValueDistributionConfig;

// How many of each valid value a column holds, and how they spread from lowest to highest. A number or date can read
// differently with each decimal separator or date order, such as '1,5' as 1.5 or 15, so each reading has its own.
export type ValueDistributionConfig = Pick<
    ColumnAuditConfig,
    | 'validCountsAreEstimated'
    | 'validDistinctValueCount'
    | 'validFrequentValues'
    | 'validHighestValues'
    | 'validIsUnique'
    | 'validLeastFrequentValues'
    | 'validLowestValues'
    | 'validSingleValueCount'
    | 'validValueBinOutliers'
    | 'validValueBinScaleId'
    | 'validValueBins'
>;

// Why a column's format is unclear. The decimal separator or date order is unproven when no value shows it, weakly
// proven when the values that show it are outnumbered by the values it decides, and mixed when values show both ways.
export type FormatIssueId =
    | 'booleanPairMixed'
    | 'currencyMixed'
    | 'dateOrderMixed'
    | 'dateOrderUnproven'
    | 'decimalSeparatorMixed'
    | 'decimalSeparatorUnproven'
    | 'decimalSeparatorWeaklyProven'
    | 'percentageMixed'
    | 'scientificNotationMixed';

// One range of a column's values, and how many valid values fall in it.
export interface ValueBinConfig {
    count: number;
    lowerValue: string; // Where the range starts: a number, or an ISO date, date-time or time.
    upperValue: string; // Where the range ends, and the next one starts.
}

// 'linear' ─ Ranges of equal width, such as tens or months.
// 'log' ─ One range for each power of ten, or a few together, mirrored for negative numbers, with zero as a range of its
// own. Used when the values span so many powers of ten that ranges of equal width would put nearly all of them in one.
export type ValueBinScaleId = 'linear' | 'log';

// The values beyond a column's ranges, when its ranges leave out a few far from the rest.
export interface ValueBinOutlierConfig {
    aboveCount: number; // Values at or above the end of the last range.
    belowCount: number; // Values below the start of the first range.
    isEstimated: boolean; // The counts, the ranges' own included, are estimated from a sample, because the column held more values than the sample keeps.
}

// ── Column Choices ─ What the user chose for each column, keyed by the column's position as a string. Anything not
// chosen keeps what the audit detected.
export type ColumnChoiceConfigs = Partial<Record<string, ColumnChoiceConfig>>;

// A type chosen without a subtype keeps the detected subtype when it matches the detected type, and otherwise takes the
// type's 'defaultSubtypeId'.
export interface ColumnChoiceConfig {
    dataTypeId: DataTypeId | undefined;
    dataSubtypeId: DataSubtypeId | undefined;
    dateOrderId: DateOrderId | undefined; // For a date column whose values fit more than one order, such as 03/04/2024.
    decimalSeparatorId: DecimalSeparatorId | undefined; // For a number column whose values fit either separator, such as 1,234.
    isIgnored: boolean | undefined; // Whether the column is left out when the data view loads.
    nullWordsAreEmpty: boolean | undefined; // For a text column: whether words such as 'NA' mean no value.
    blankValuesAreEmpty?: boolean | undefined; // For a text column: whether blank values, such as '""' or only spaces, mean no value.
}

// ── Data Types

type DataTypeConfig = (typeof DATA_TYPE_CONFIGS)[number];
export type DataTypeId = DataTypeConfig['id'];
export type DataSubtypeId = DataTypeConfig['subtypeIds'][number];
export type NumericSubtypeId = Extract<DataTypeConfig, { id: 'numeric' }>['subtypeIds'][number];
export type StringSubtypeId = Extract<DataTypeConfig, { id: 'string' }>['subtypeIds'][number];
export type TemporalSubtypeId = Extract<DataTypeConfig, { id: 'temporal' }>['subtypeIds'][number];

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// ── Data Formats ─ What DPUse can do with each format. 'supportId' says whether the format is read as data now, is
// planned, or is not data. 'isText' means it can be shown as text, and 'isTable' as a table of records. 'isStructured'
// means it nests, so the user chooses the part read as the table, and it has no value delimiter.
export const DATA_FORMAT_CONFIGS = [
    { id: 'arrow', isStructured: false, isTable: false, isText: false, supportId: 'planned' },
    { id: 'avro', isStructured: false, isTable: false, isText: false, supportId: 'planned' },
    { id: 'dtv', isStructured: false, isTable: true, isText: true, supportId: 'supported' }, // Delimited text, such as CSV or TSV.
    { id: 'json', isStructured: true, isTable: true, isText: true, supportId: 'supported' },
    { id: 'jsonl', isStructured: true, isTable: true, isText: true, supportId: 'supported' },
    { id: 'markdown', isStructured: false, isTable: false, isText: true, supportId: 'unsupported' }, // A document, so it is shown as text but not read as data.
    { id: 'ods', isStructured: true, isTable: false, isText: false, supportId: 'planned' },
    { id: 'parquet', isStructured: false, isTable: false, isText: false, supportId: 'planned' },
    { id: 'sav', isStructured: false, isTable: false, isText: false, supportId: 'planned' },
    { id: 'sqlite', isStructured: false, isTable: false, isText: false, supportId: 'planned' },
    { id: 'xlsx', isStructured: true, isTable: false, isText: false, supportId: 'planned' },
    { id: 'xml', isStructured: true, isTable: false, isText: false, supportId: 'planned' },
    { id: 'unknown', isStructured: false, isTable: false, isText: false, supportId: 'unsupported' }
] as const satisfies readonly { id: string; isStructured: boolean; isTable: boolean; isText: boolean; supportId: 'planned' | 'supported' | 'unsupported' }[];

// ── Value Delimiters ─ In the order detection tries them, most common first. The unit separator is invisible, so its
// id names it and 'character' holds the character itself. The record separator is not one of them: it ends a record,
// so it belongs with the record delimiters.
const UNIT_SEPARATOR = '\u{1F}';
const OTHER_VALUE_DELIMITER_PREFIX = 'other:';
const OTHER_VALUE_DELIMITERS_PREFIX = 'others:';
export const VALUE_DELIMITER_CONFIGS = [
    { id: ',', character: ',' },
    { id: ';', character: ';' },
    { id: '\t', character: '\t' },
    { id: '|', character: '|' },
    { id: ' ', character: ' ' },
    { id: ':', character: ':' },
    { id: '_', character: '_' },
    { id: '!', character: '!' },
    { id: '0x1F', character: UNIT_SEPARATOR }
] as const satisfies readonly { character: string; id: string }[];

// ── Data Types ─ In the order the type list shows them. A type stored without a subtype is read as its
// 'defaultSubtypeId'. 'unknown' is only ever detected, so it cannot be chosen.
export const DATA_TYPE_CONFIGS = [
    {
        id: 'string',
        defaultSubtypeId: 'plain',
        isChoosable: true,
        subtypeIds: [
            'plain',
            'email',
            'url',
            'uuid',
            'ulid',
            'ipv4',
            'ipv6',
            'ipRange',
            'macAddress',
            'iban',
            'isbn',
            'paymentCard',
            'hexColor',
            'json',
            'countryCode',
            'currencyCode',
            'languageCode'
        ]
    },
    { id: 'numeric', defaultSubtypeId: 'integer', isChoosable: true, subtypeIds: ['integer', 'decimal', 'bigint'] },
    { id: 'temporal', defaultSubtypeId: 'dateTime', isChoosable: true, subtypeIds: ['date', 'dateTime', 'time'] },
    { id: 'boolean', defaultSubtypeId: undefined, isChoosable: true, subtypeIds: [] },
    { id: 'unknown', defaultSubtypeId: undefined, isChoosable: false, subtypeIds: [] }
] as const satisfies readonly { defaultSubtypeId: string | undefined; id: string; isChoosable: boolean; subtypeIds: readonly string[] }[];

// ── Decimal Separators
export const DECIMAL_SEPARATOR_IDS = [',', '.'] as const;

// ── Delimited Text Reading
export const DELIMITED_TEXT_SETTING_IDS = [
    'commentCharacter',
    'emptyLines',
    'quotes',
    'recordDelimiter',
    'recordLength',
    'recordLimit',
    'relaxedQuotes',
    'skippedLines',
    'trimSpaces',
    'unevenRecords'
] as const;

// How every parser reads delimited text when the user has chosen nothing.
export const DEFAULT_DELIMITED_TEXT_READING_CONFIG: DelimitedTextReadingConfig = {
    commentCharacter: '',
    escapeCharacter: undefined,
    hasRelaxedQuotes: false,
    maxRecordLength: undefined,
    quoteCharacter: '"',
    recordDelimiter: undefined,
    recordLimit: undefined,
    shouldSkipEmptyLines: false,
    shouldSkipEmptyRecords: false,
    skippedLineCount: 0,
    trimSpacesId: 'none',
    unevenRecordsId: 'keep'
};

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The one delimiter a parser splits values with. A typed delimiter gives its text. The '' placeholder has no character,
// so it comes back unchanged. Several typed delimiters throw, so a parser that reads with one delimiter says why it
// cannot read the item, rather than reading it with the first of them.
export function getValueDelimiterCharacter(valueDelimiterId: ValueDelimiterId): string {
    const characters = listValueDelimiterCharacters(valueDelimiterId);
    const [character] = characters;
    if (character === undefined || characters.length > 1) throw new Error(`The parser reads with one value delimiter, and ${String(characters.length)} were chosen.`);
    return character;
}

// Every delimiter the id holds, for a parser that can split values with several at once. An offered delimiter, one
// typed delimiter and the '' placeholder each give a list of one.
export function listValueDelimiterCharacters(valueDelimiterId: ValueDelimiterId): string[] {
    if (valueDelimiterId.startsWith(OTHER_VALUE_DELIMITERS_PREFIX)) return JSON.parse(valueDelimiterId.slice(OTHER_VALUE_DELIMITERS_PREFIX.length)) as string[];
    if (valueDelimiterId.startsWith(OTHER_VALUE_DELIMITER_PREFIX)) return [valueDelimiterId.slice(OTHER_VALUE_DELIMITER_PREFIX.length)];
    return [VALUE_DELIMITER_CONFIGS.find(({ id }) => id === valueDelimiterId)?.character ?? valueDelimiterId];
}

// The id for what the user typed. One text keeps the 'other:' form, so one delimiter has one id however it was typed.
export function constructOtherValueDelimiterId(...texts: string[]): OtherValueDelimiterId {
    const [text] = texts;
    return text !== undefined && texts.length === 1 ? `${OTHER_VALUE_DELIMITER_PREFIX}${text}` : `${OTHER_VALUE_DELIMITERS_PREFIX}${JSON.stringify(texts)}`;
}

export function isOtherValueDelimiterId(valueDelimiterId: ValueDelimiterId): valueDelimiterId is OtherValueDelimiterId {
    return valueDelimiterId.startsWith(OTHER_VALUE_DELIMITER_PREFIX) || valueDelimiterId.startsWith(OTHER_VALUE_DELIMITERS_PREFIX);
}
