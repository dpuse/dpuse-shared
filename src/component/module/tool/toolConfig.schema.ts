/**
 * Defines the configuration metadata for a tool. Used for validation of tool manifests.
 */

// ── External Dependencies & Registrations
import { array, boolean, integer, literal, minLength, minValue, number, optional, pipe, strictObject, string } from 'valibot';

// ── DPUse Framework
import { literalUnion } from '@/schema';
import { moduleConfigCoreFields } from '@/component/module/moduleConfig.schema';

// ── Schemas ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// ── Parser
// The data formats a parser may read: every data format except 'unknown', which has no records to read.
export const parserDataFormatIdSchema = literalUnion(['arrow', 'avro', 'dtv', 'json', 'jsonl', 'markdown', 'ods', 'parquet', 'sav', 'sqlite', 'xlsx', 'xml']);

// The value delimiters a parser of delimited text can read with, which limit what the user may type. They are written
// by hand, because only the tool's author knows what its library accepts.
const disallowedValueDelimiterCharactersSchema = array(pipe(string(), minLength(1)));
// The longest value delimiter, in bytes of UTF-8, so a limit of 1 allows only an ASCII character.
const maxValueDelimiterByteLengthSchema = pipe(number(), integer(), minValue(1));

export const parserConfigSchema = strictObject({
    allowsMultipleValueDelimiters: optional(boolean()), // Several delimiters can split values at once. One delimiter when undefined.
    dataFormatIds: pipe(array(parserDataFormatIdSchema), minLength(1)), // Written by hand, because only the tool's author knows which formats it reads.
    disallowedValueDelimiterCharacters: optional(disallowedValueDelimiterCharactersSchema), // Characters no value delimiter may hold. None when undefined.
    maxValueDelimiterByteLength: optional(maxValueDelimiterByteLengthSchema) // No limit when undefined.
});

// ── Configuration
const toolActionNamesSchema = array(string());

export const toolConfigSchema = strictObject({
    ...moduleConfigCoreFields,
    typeId: literal('tool'),
    actionNames: optional(toolActionNamesSchema), // Written by the build from the methods the tool's source implements.
    parser: optional(parserConfigSchema) // Only a tool that parses data records has one.
});
