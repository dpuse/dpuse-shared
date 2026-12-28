// ── External Dependencies & Registrations
import type { InferOutput } from 'valibot';

// ── DPUse Framework
import { AppError } from '@/errors';
import type { ReaderSharedInterface } from './readerShared';
import { type DataFormatId, MAX_KEPT_ISSUE_COUNT, type SampleIssue } from '@/component/dataView';
import type { DecoderInterface, TextDecoderLike } from './decoder';
import { DEFAULT_DELIMITED_TEXT_READING_CONFIG, type DelimitedTextReadingConfig, type DelimitedTextSettingId } from '@/component/dataView';
import { ENCODING_TYPE_CONFIG_MAP, isEncodingTypeId, resolveDecoderId } from '@/encoding';
import type { parserConfigSchema, toolConfigSchema } from './toolConfig.schema';

// ── Schemas ──────────────────────────────────────────────────────────────────────────────────────────────────────────

export { toolConfigSchema } from './toolConfig.schema';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// ── Configuration
export type ToolConfig = InferOutput<typeof toolConfigSchema>;

export type ParserConfig = InferOutput<typeof parserConfigSchema>;

// Why a parser cannot read with the value delimiters the user typed.
export type ValueDelimiterIssue =
    { character: string; delimiter: string; reasonId: 'disallowedCharacter' } | { delimiter: string; maxByteLength: number; reasonId: 'tooLong' } | { reasonId: 'tooMany' };

// ── Decoder
export type { DecoderInterface, TextDecoderLike } from './decoder';

// ── File Previewer
export type { FilePreviewerInterface, FilePreviewResult } from './filePreviewer';

// ── Markdown Parser
export type { HighlightingMarkdownParserInterface, MarkdownParserInterface, MarkdownRenderOptions, ReversibleMarkdownParserInterface } from './markdownParser';

// ── Parser
export type { AuditStreamOptions, BuildStructureIndexOptions, CompleteStreamAuditOptions, ListStructureEntriesOptions } from './parser';
export type { ArrowColumn, ArrowTypeId, ConvertedColumn, ConvertedRecordsChunk, ConvertStreamOptions } from './parser';
export type { ListStructureEntriesResult, ParserInterface } from './parser';
export type { ParsePreviewOptions, ParsePreviewResult, ParseStreamOptions, ParseStreamSummary, StructureCheckpoint } from './parser';
export type { StreamAudit, StreamAuditColumn, StreamAuditResult } from './parser';
export type { StructureContainerKindId, StructureEntry, StructureIndex, StructureKindId, StructureNode } from './parser';
export type { StructuredParserInterface, StructureLocator, StructurePath } from './parser';

// ── Reader Shared
export type { ReaderSharedInterface, StreamAuditor } from './readerShared';
export { type DelimitedPreview, parseDelimitedPreview, type ParsePreviewWithDelimiter } from './delimitedText';

// ── Visualiser
export type { BarChartData, BarChartSeries, BarChartVisualiserInterface, ChordDiagramData, ChordDiagramLink } from './visualiser';
export type { ChordDiagramNode, ChordDiagramOptions, ChordDiagramVisualiserInterface, ErdDiagramData } from './visualiser';
export type { ErdDiagramEdge, ErdDiagramNode, ErdDiagramNodeStyle, ErdDiagramNodeTypeId, ErdDiagramOptions } from './visualiser';
export type { ErdDiagramVisualiserInterface, InteractiveNetworkDiagramView, SankeyDiagramData, SankeyDiagramLink } from './visualiser';
export type { SankeyDiagramNode, SankeyDiagramOptions, SankeyDiagramVisualiserInterface, TreeDiagramNode } from './visualiser';
export type { TreeDiagramNodeRoleId, TreeDiagramOptions, TreeDiagramVisualiserInterface, VisualiserColorModeId } from './visualiser';
export type { CartesianChartOptions, CartesianChartVisualiserInterface, PeriodFlowBoundariesChartVisualiserInterface } from './visualiser';
export type { PolarChartOptions, PolarChartVisualiserInterface, RangeChartOptions, RangeChartVisualiserInterface } from './visualiser';
export type { ThemedVisualiserInterface, VendorOptionsVisualiserInterface } from './visualiser';
export type { NetworkDiagramActionNodeColors, NetworkDiagramBadgeId, NetworkDiagramData, NetworkDiagramFitAlignmentId } from './visualiser';
export type { NetworkDiagramLabelPlacementId, NetworkDiagramLink, NetworkDiagramNode, NetworkDiagramOptions } from './visualiser';
export type { NetworkDiagramVisualiserInterface, NetworkTopologyData, NetworkTopologyLink, NetworkTopologyNode } from './visualiser';
export type { NetworkTopologyNodeTypeId, NetworkTopologyOptions, NetworkTopologyPosition, NetworkTopologyStatusId } from './visualiser';
export type { NetworkTopologyVisualiserInterface, RenderVisual, VisualiserView } from './visualiser';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const LOAD_URL_PREFIX = 'https://engine-eu.dpuse.app/tools';

const DECODER_TOOL_ID = 'iconv-lite-decoder';

// The shared reader library is published as a tool is, but its id has no tool prefix and its module is the library
// itself, with no 'Tool' to construct.
const READER_SHARED_ID = 'dpuse-reader-shared';
const READER_SHARED_FOLDER_NAME = 'reader-shared';

const REPLACEMENT_CHARACTER = '\u{FFFD}';

const DEFAULT_PARSER_TOOL_IDS: Partial<Record<DataFormatId, string>> = { dtv: 'dpuse-tool-rust-core-csv-reader' }; // The tool used for a format with several, when the user has not chosen one.

export const TOOL_NAME_PREFIX = 'dpuse-tool-'; // A tool's config id is this followed by the id 'loadTool' takes.

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Whether the parser takes a setting for delimited text, from the list in its config. A parser with no config takes none.
export function canParserUseSetting(parserConfig: ParserConfig | undefined, settingId: DelimitedTextSettingId): boolean {
    return parserConfig?.delimitedTextSettingIds?.includes(settingId) === true;
}

// The settings as the parser reads them, for a request or a saved data view: a setting the parser does not take is put
// back to its default, so a choice made under another parser changes nothing. Undefined when every setting is then its
// default, so an item read as it always was carries no settings.
export function resolveDelimitedTextReadingConfig(parserConfig: ParserConfig | undefined, readingConfig: DelimitedTextReadingConfig): DelimitedTextReadingConfig | undefined {
    const defaults = DEFAULT_DELIMITED_TEXT_READING_CONFIG;
    const canUse = (settingId: DelimitedTextSettingId): boolean => canParserUseSetting(parserConfig, settingId);
    const resolvedConfig: DelimitedTextReadingConfig = {
        commentCharacter: canUse('commentCharacter') ? readingConfig.commentCharacter : defaults.commentCharacter,
        escapeCharacter: canUse('quotes') && readingConfig.quoteCharacter !== '' ? readingConfig.escapeCharacter : defaults.escapeCharacter,
        hasRelaxedQuotes: canUse('relaxedQuotes') && readingConfig.quoteCharacter !== '' ? readingConfig.hasRelaxedQuotes : defaults.hasRelaxedQuotes,
        maxRecordLength: canUse('recordLength') ? readingConfig.maxRecordLength : defaults.maxRecordLength,
        quoteCharacter: canUse('quotes') ? readingConfig.quoteCharacter : defaults.quoteCharacter,
        recordDelimiter: canUse('recordDelimiter') ? readingConfig.recordDelimiter : defaults.recordDelimiter,
        recordLimit: canUse('recordLimit') ? readingConfig.recordLimit : defaults.recordLimit,
        shouldSkipEmptyLines: canUse('emptyLines') ? readingConfig.shouldSkipEmptyLines : defaults.shouldSkipEmptyLines,
        shouldSkipEmptyRecords: canUse('emptyLines') ? readingConfig.shouldSkipEmptyRecords : defaults.shouldSkipEmptyRecords,
        skippedLineCount: canUse('skippedLines') ? readingConfig.skippedLineCount : defaults.skippedLineCount,
        trimSpacesId: canUse('trimSpaces') ? readingConfig.trimSpacesId : defaults.trimSpacesId,
        unevenRecordsId: canUse('unevenRecords') ? readingConfig.unevenRecordsId : defaults.unevenRecordsId
    };
    const isDefault = (Object.keys(defaults) as (keyof DelimitedTextReadingConfig)[]).every((key) => resolvedConfig[key] === defaults[key]);
    return isDefault ? undefined : resolvedConfig;
}

// Whether a quote, escape or comment character is longer than the parser reads, from the limit in its config.
export function isCharacterTooLong(parserConfig: ParserConfig | undefined, character: string): boolean {
    const maxByteLength = parserConfig?.maxCharacterByteLength;
    return maxByteLength !== undefined && new TextEncoder().encode(character).length > maxByteLength;
}

// The tools that read the data format, sorted by id. The sort means the first is the same wherever the list came from.
export function listParserToolConfigs(toolConfigs: ToolConfig[], dataFormatId: DataFormatId): ToolConfig[] {
    return toolConfigs
        .filter((config) => config.parser?.dataFormatIds.some((id) => id === dataFormatId) === true)
        .toSorted((first, second) => first.id.localeCompare(second.id, 'en'));
}

// The first reason the parser cannot read with the typed value delimiters, from the limits in its config. Undefined
// when it can read with them all. A parser with no config has no limits.
export function findValueDelimiterIssue(parserConfig: ParserConfig | undefined, delimiters: string[]): ValueDelimiterIssue | undefined {
    if (delimiters.length > 1 && parserConfig?.allowsMultipleValueDelimiters !== true) return { reasonId: 'tooMany' };
    const maxByteLength = parserConfig?.maxValueDelimiterByteLength;
    const textEncoder = new TextEncoder();
    for (const delimiter of delimiters) {
        const character = parserConfig?.disallowedValueDelimiterCharacters?.find((disallowedCharacter) => delimiter.includes(disallowedCharacter));
        if (character !== undefined) return { character, delimiter, reasonId: 'disallowedCharacter' };
        if (maxByteLength !== undefined && textEncoder.encode(delimiter).length > maxByteLength) return { delimiter, maxByteLength, reasonId: 'tooLong' };
    }
    return undefined;
}

// The tool that reads the data format: the one the user chose, or the format's default when none is chosen or the chosen
// one no longer reads it, or else the first that reads it. 'parserId' is the tool's config id, e.g.
// 'dpuse-tool-adaltas-csv-reader'.
export function resolveParserToolConfig(toolConfigs: ToolConfig[], dataFormatId: DataFormatId, parserId?: string): ToolConfig {
    const parserToolConfigs = listParserToolConfigs(toolConfigs, dataFormatId);
    const [firstParserToolConfig] = parserToolConfigs;
    if (firstParserToolConfig === undefined) {
        const data = { availableToolIds: toolConfigs.map((config) => config.id), dataFormatId };
        throw new AppError(`No tool reads the '${dataFormatId}' data format.`, 'dpuse-shared.component.module.tool.resolveParserToolConfig', { data });
    }
    const defaultParserId = DEFAULT_PARSER_TOOL_IDS[dataFormatId];
    return parserToolConfigs.find((config) => config.id === parserId) ?? parserToolConfigs.find((config) => config.id === defaultParserId) ?? firstParserToolConfig;
}

// A decoder for an encoding id: the browser's 'TextDecoder' where it reads the encoding, otherwise one from the decoder
// tool, which is loaded only then. The tool is its own module, not part of this library, because every tool and
// connector carries its own copy of this library, and the browser loads one module URL once however many of them ask
// for it. An id the table does not know goes to 'TextDecoder', which throws a 'RangeError' if it cannot read it either.
export async function constructTextDecoder(encodingId: string, toolConfigs: ToolConfig[]): Promise<TextDecoderLike> {
    const encodingTypeConfig = isEncodingTypeId(encodingId) ? ENCODING_TYPE_CONFIG_MAP[encodingId] : undefined;
    if (encodingTypeConfig?.textDecoderId != null || encodingTypeConfig?.iconvLiteDecoderId == null) return new TextDecoder(resolveDecoderId(encodingId));
    const decoderTool = await loadTool<DecoderInterface>(toolConfigs, DECODER_TOOL_ID);
    return decoderTool.constructDecoder(encodingId);
}

// Loads the shared reader library, which the engine, the connectors and the parser tools infer, audit and convert
// values with. It is its own module, not part of this library, for the same reason the decoder tool is: the browser
// loads one module URL once, so every caller reads values with the same code at the same version.
export async function loadReaderShared(toolConfigs: ToolConfig[]): Promise<ReaderSharedInterface> {
    const moduleConfig = toolConfigs.find((config) => config.id === READER_SHARED_ID);
    // Carries a locator and the ids that were available, because the caller can only report what the error says.
    if (!moduleConfig) {
        const data = { availableToolIds: toolConfigs.map((config) => config.id) };
        throw new AppError(`Module '${READER_SHARED_ID}' not found.`, 'dpuse-shared.component.module.tool.loadReaderShared', { data });
    }

    const url = `${LOAD_URL_PREFIX}/${READER_SHARED_FOLDER_NAME}_v${moduleConfig.version}/${READER_SHARED_ID}.es.js`;
    try {
        return (await import(/* @vite-ignore */ url)) as ReaderSharedInterface;
    } catch (error) {
        // A bare import rejection names neither the module nor the version, so both are attached here.
        const data = { url, version: moduleConfig.version };
        throw new AppError(`Failed to load module '${READER_SHARED_ID}' v${moduleConfig.version}.`, 'dpuse-shared.component.module.tool.loadReaderShared', { data, cause: error });
    }
}

// Collects the issues of a whole read of an item for its parser's summary: every issue is counted, and the first
// 'MAX_KEPT_ISSUE_COUNT' are kept, so an item with a problem on every line does not fill memory.
export function constructIssueCollector(): { addIssue: (issue: SampleIssue) => void; summariseIssues: () => { issueCount: number; issues: SampleIssue[] } } {
    const issues: SampleIssue[] = [];
    let issueCount = 0;
    return {
        addIssue: (issue): void => {
            issueCount++;
            if (issues.length < MAX_KEPT_ISSUE_COUNT) issues.push(issue);
        },
        summariseIssues: () => ({ issueCount, issues })
    };
}

// How many '\uFFFD' characters the text holds, which a decoder puts in place of bytes its encoding cannot read. Parsers
// count them in each piece of text they decode, so every parser reports unreadable characters the same way.
export function countReplacementCharacters(text: string): number {
    let count = 0;
    for (let index = text.indexOf(REPLACEMENT_CHARACTER); index !== -1; index = text.indexOf(REPLACEMENT_CHARACTER, index + 1)) count++;
    return count;
}

// Loads a tool's module and constructs the tool with the tool configs, as the engine constructs a connector, so a tool
// can load another tool.
export async function loadTool<T>(toolConfigs: ToolConfig[], toolId: string): Promise<T> {
    const toolName = `${TOOL_NAME_PREFIX}${toolId}`;
    const toolModuleConfig = toolConfigs.find((config) => config.id === toolName);
    // Carries a locator and the ids that were available for the same reason the import failure below does: this is
    // thrown out of a shared module into a caller that can only report what the error itself says.
    if (!toolModuleConfig) {
        const data = { availableToolIds: toolConfigs.map((config) => config.id), toolName };
        throw new AppError(`Tool '${toolId}' not found.`, 'dpuse-shared.component.module.tool.loadTool', { data });
    }

    const url = `${LOAD_URL_PREFIX}/${toolId}_v${toolModuleConfig.version}/${toolName}.es.js`;
    try {
        const toolModule = (await import(/* @vite-ignore */ url)) as { Tool: new (toolConfigs: ToolConfig[]) => T };
        return new toolModule.Tool(toolConfigs);
    } catch (error) {
        // A bare import rejection says only 'Failed to fetch dynamically imported module', which names neither the
        // tool nor the version. The caller reports and displays this error but has no other way to identify the
        // module that went missing, so the identifying detail has to be attached here.
        const data = { toolName, url, version: toolModuleConfig.version };
        throw new AppError(`Failed to load tool '${toolName}' v${toolModuleConfig.version}.`, 'dpuse-shared.component.module.tool.loadTool', { data, cause: error });
    }
}
