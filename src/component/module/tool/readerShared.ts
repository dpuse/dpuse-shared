// ── DPUse Framework
import type { ColumnAuditor, InferenceSummary, ParsedRecordsChunk, PreviewValueStateId, StoreValue } from '@/component/module/connector';
import type { ColumnReadingConfig, DeclaredColumnConfig, ParsedRecord } from '@/component/dataView';
import type { ParseStreamSummary, StreamAudit } from './parser';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// What the shared reader library, 'dpuse-reader-shared', gives the engine, the connectors and the parser tools. It is
// one module loaded once, so all of them infer, audit and convert values with the same code at the same version.
// 'declaredColumnConfigs' are the columns the item's source states, matched to the item's columns by position. Each
// declared type is taken in place of the one the values suggest. 'isComplete' says the records are every record of the
// item, as for 'ColumnAuditor'. Without it they are taken to be the first part of the item. 'completeStreamAudit'
// describes the columns of an audit that a parser made itself, as 'ColumnAuditor.completeAudit' describes those it
// audited.
export interface ReaderSharedInterface {
    // Audits the records a parser's 'parseStream' hands over, for a parser's 'auditStream' to hand on.
    auditParsedStream: (
        parsing: AsyncIterator<ParsedRecordsChunk, ParseStreamSummary, undefined>,
        hasHeaders: boolean | undefined
    ) => AsyncGenerator<{ recordCount: number }, StreamAudit, undefined>;
    classifyRecordValues: (parsedRecords: ParsedRecord[], columnConfigs: ColumnReadingConfig[]) => PreviewValueStateId[][]; // Each value's state as its column reads it, for a preview.
    completeStreamAudit: (streamAudit: StreamAudit, hasHeaders: boolean | undefined, isComplete: boolean, declaredColumnConfigs?: DeclaredColumnConfig[]) => InferenceSummary;
    constructColumnAuditor: (hasHeaders: boolean | undefined, declaredColumnConfigs?: DeclaredColumnConfig[]) => ColumnAuditor;
    constructStreamAuditor: (hasHeaders: boolean | undefined) => StreamAuditor;
    convertValue: (value: string | null, columnConfig: ColumnReadingConfig) => StoreValue; // A value read as its column's type, for a load.
    deriveValue: (parsedRecord: ParsedRecord, columnConfig: ColumnReadingConfig) => StoreValue; // The value of a column worked out from another, such as a number's unit.
    inferDataTypes: (parsedRecords: ParsedRecord[], hasHeaders?: boolean, declaredColumnConfigs?: DeclaredColumnConfig[], isComplete?: boolean) => InferenceSummary;
    isVoidValue: (trimmedValue: string) => boolean; // No value in a column of any type but text, such as nothing written or 'NA'.
    setFormatLocale: (formatLocaleId: string) => void; // Set by the engine from each request, for every connector and tool, because all of them share the one module.
}

// Audits an item's columns inside a parser's 'auditStream', a record at a time as the parser reads it, so no chunk of
// records is built only to be audited. Unless 'hasHeaders' is false the first record is held back, for the caller to
// decide whether it is a header. The parser hands its summary over at the end and returns the audit it is given.
export interface StreamAuditor {
    auditRecord: (parsedRecord: ParsedRecord) => void;
    constructStreamAudit: (summary: ParseStreamSummary) => StreamAudit;
}
