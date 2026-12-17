// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

export type DurationUnit = 'day' | 'hour' | 'minute' | 'second' | 'millisecond';
export type UsageTypeId = 'boolean' | 'decimalNumber' | 'moment' | 'momentTime' | 'string' | 'unknown' | 'wholeNumber';
export interface StorageSizeParts {
    number: string;
    unit: string;
}
type StorageUnit = 'byte' | 'kilobyte' | 'megabyte' | 'gigabyte' | 'terabyte' | 'petabyte';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// ── MIME Types ─ Content types by file extension, for the connectors and the sample data upload alike, so a file is
// described the same way everywhere. Never with a charset: many sample files are deliberately not UTF-8, and a charset
// would tell browsers how to decode them. An extension missing here is 'application/octet-stream'.
const MIME_TYPES_BY_EXTENSION = new Map([
    ['arrow', 'application/vnd.apache.arrow.file'],
    ['avro', 'application/vnd.apache.avro'], // Not registered with IANA. Named as Apache's registered formats are.
    ['bin', 'application/octet-stream'],
    ['cfb', 'application/x-cfb'], // As 'file-type' reports a Compound File Binary container.
    ['csv', 'text/csv'],
    ['dat', 'application/octet-stream'], // The extension says nothing about the content.
    ['json', 'application/json'],
    ['jsonl', 'application/jsonl'], // Not registered with IANA. The type the JSON Lines site and OpenAPI use.
    ['md', 'text/markdown'],
    ['ods', 'application/vnd.oasis.opendocument.spreadsheet'],
    ['parquet', 'application/vnd.apache.parquet'],
    ['sav', 'application/x-spss-sav'], // Not registered with IANA. The type Apache Tika uses.
    ['sqlite', 'application/vnd.sqlite3'],
    ['tab', 'text/tab-separated-values'],
    ['tsv', 'text/tab-separated-values'],
    ['txt', 'text/plain'],
    ['xls', 'application/vnd.ms-excel'],
    ['xlsm', 'application/vnd.ms-excel.sheet.macroEnabled.12'],
    ['xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
    ['xml', 'application/xml']
]);

// ── Locale
const NUMBER_FORMATTER_DEFAULT_LOCALE = 'en';
const NUMBER_PART_TYPES = new Set<Intl.NumberFormatPartTypes>(['decimal', 'fraction', 'group', 'integer', 'minusSign']); // The parts of a formatted size that make up its number.

// ── Units ─ Each unit with its size. Durations run largest first and storage smallest first, the order each formatter
// searches. The names are 'Intl' unit identifiers, so 'Intl.NumberFormat' supplies the label in the requested locale.
// Storage sizes are decimal (1 kB is 1,000 bytes), as browsers and operating systems show them.
const DURATION_UNITS: [DurationUnit, number][] = [
    ['day', 86_400_000],
    ['hour', 3_600_000],
    ['minute', 60_000],
    ['second', 1000],
    ['millisecond', 1]
];
const STORAGE_UNITS: [StorageUnit, number][] = [
    ['byte', 1],
    ['kilobyte', 1000],
    ['megabyte', 1_000_000],
    ['gigabyte', 1_000_000_000],
    ['terabyte', 1_000_000_000_000],
    ['petabyte', 1_000_000_000_000_000]
];

// ── State ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const LIST_FORMATTER_MAP = new Map<string, Intl.ListFormat>();
const NUMBER_FORMATTER_MAP = new Map<string, Intl.NumberFormat>();

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// ── Number Formatting
export function formatNumberAsDecimalNumber(number?: number, decimalPlaces = 2, minimumFractionDigits = decimalPlaces, locale = NUMBER_FORMATTER_DEFAULT_LOCALE): string {
    if (number == null) return '';
    return getNumberFormatter(locale, {
        localeMatcher: 'best fit',
        maximumFractionDigits: decimalPlaces,
        minimumFractionDigits: Math.min(minimumFractionDigits, decimalPlaces), // 'Intl.NumberFormat' throws a 'RangeError' when the minimum is above the maximum.
        minimumIntegerDigits: 1,
        style: 'decimal',
        useGrouping: true
    }).format(number);
}

export function formatNumberAsWholeNumber(number?: number, locale = NUMBER_FORMATTER_DEFAULT_LOCALE): string {
    return formatNumberAsDecimalNumber(number, 0, 0, locale);
}

// Compact notation chooses the unit after rounding, so 999,999 shows as '1M' rather than '1,000K'.
export function formatNumberAsSize(number?: number, decimalPlaces = 1, locale = NUMBER_FORMATTER_DEFAULT_LOCALE): string {
    return number == null || !Number.isFinite(number) ? '' : getNumberFormatter(locale, { maximumFractionDigits: decimalPlaces, notation: 'compact' }).format(number);
}

// The unit is chosen after rounding, so 999,999 bytes shows as '1 MB' rather than '1,000 kB'.
export function formatNumberAsStorageSize(number?: number, decimalPlaces = 1, locale = NUMBER_FORMATTER_DEFAULT_LOCALE): string {
    if (number == null || !Number.isFinite(number)) return '';
    const [unit, size] = chooseStorageUnit(number, decimalPlaces);
    return size === 1
        ? getNumberFormatter(locale, { maximumFractionDigits: 0, style: 'unit', unit: 'byte', unitDisplay: 'long' }).format(number) // Long, because the short English label, 'byte', has no plural.
        : getNumberFormatter(locale, { maximumFractionDigits: decimalPlaces, style: 'unit', unit }).format(number / size);
}

// The number and its unit apart, for a column of sizes whose decimal points line up. Above bytes the number always has
// 'decimalPlaces' digits after the point, so '1 MB' is '1.0'. Undefined when there is no size to show.
export function formatNumberAsStorageSizeParts(number?: number, decimalPlaces = 1, locale = NUMBER_FORMATTER_DEFAULT_LOCALE): StorageSizeParts | undefined {
    if (number == null || !Number.isFinite(number)) return;
    const [unit, size] = chooseStorageUnit(number, decimalPlaces);
    const parts =
        size === 1
            ? getNumberFormatter(locale, { maximumFractionDigits: 0, style: 'unit', unit: 'byte', unitDisplay: 'long' }).formatToParts(number)
            : getNumberFormatter(locale, { maximumFractionDigits: decimalPlaces, minimumFractionDigits: decimalPlaces, style: 'unit', unit }).formatToParts(number / size);
    return {
        number: parts
            .filter((part) => NUMBER_PART_TYPES.has(part.type))
            .map((part) => part.value)
            .join(''),
        unit: parts
            .filter((part) => part.type === 'unit')
            .map((part) => part.value)
            .join('')
    };
}

export function formatNumberAsDuration(number?: number, stopAt: DurationUnit = 'millisecond', locale = NUMBER_FORMATTER_DEFAULT_LOCALE): string {
    if (number == null || !Number.isFinite(number)) return '';

    // Fractions are rounded away before the value is split into units, so the last unit cannot round up to '1,000 ms'.
    let remaining = Math.round(Math.abs(number));

    // Start at the largest unit the value actually fills, so a value below the requested level still reads sensibly
    // rather than as a run of zeroes.
    const startIndex = DURATION_UNITS.findIndex(([, unitSize]) => remaining >= unitSize);
    const firstIndex = startIndex === -1 ? DURATION_UNITS.length - 1 : startIndex;
    const stopIndex = DURATION_UNITS.findIndex(([unit]) => unit === stopAt);

    const durationUnits = DURATION_UNITS.slice(firstIndex, Math.max(stopIndex, firstIndex) + 1);
    const parts: string[] = [];
    for (const [unit, unitSize] of durationUnits) {
        const count = Math.floor(remaining / unitSize);
        if (count === 0 && parts.length > 0) continue;
        remaining -= count * unitSize;
        const signedCount = parts.length === 0 && number < 0 && count > 0 ? -count : count; // Only the first part carries the sign: '-1 min 30 sec'.
        parts.push(getNumberFormatter(locale, { style: 'unit', unit, unitDisplay: 'short' }).format(signedCount));
    }
    return getListFormatter(locale).format(parts);
}

// ── File Paths ─ A path splits into the part before its extension and the extension, and the two always rebuild the
// path. Dots in folder names, the leading dot of a dotfile such as '.gitignore' and a trailing dot do not start an
// extension.
export function extractPathWithoutExtension(itemPath: string): string | undefined {
    if (!itemPath) return undefined;
    const extensionSeparatorIndex = findExtensionSeparatorIndex(itemPath);
    return extensionSeparatorIndex === undefined ? itemPath : itemPath.slice(0, extensionSeparatorIndex);
}

export function extractExtensionFromPath(itemPath: string): string | undefined {
    if (!itemPath) return undefined;
    const extensionSeparatorIndex = findExtensionSeparatorIndex(itemPath);
    return extensionSeparatorIndex === undefined ? undefined : itemPath.slice(extensionSeparatorIndex + 1);
}

// ── Lookup
// Extensions arrive from file names as typed, so 'REPORT.PDF' must resolve the same as 'report.pdf'.
export function hasMimeTypeForExtension(extension?: string): boolean {
    return extension != null && MIME_TYPES_BY_EXTENSION.has(extension.toLowerCase());
}

export function lookupMimeTypeForExtension(extension?: string): string {
    return (extension == null ? undefined : MIME_TYPES_BY_EXTENSION.get(extension.toLowerCase())) ?? 'application/octet-stream';
}

// ── Data Type Conversion ─ Covers the primitive types of OData v2 and v4.
// See: https://www.odata.org/documentation/odata-version-2-0/overview/ and
// https://docs.oasis-open.org/odata/odata-csdl-xml/v4.01/odata-csdl-xml-v4.01.html#sec_PrimitiveTypes.
export function convertODataTypeIdToUsageTypeId(oDataTypeId: string): UsageTypeId {
    switch (oDataTypeId) {
        case 'Edm.Boolean':
            return 'boolean';
        case 'Edm.Byte':
        case 'Edm.Int16':
        case 'Edm.Int32':
        case 'Edm.Int64':
        case 'Edm.SByte':
            return 'wholeNumber';
        case 'Edm.Decimal':
        case 'Edm.Double':
        case 'Edm.Single':
            return 'decimalNumber';
        case 'Edm.Date':
        case 'Edm.DateTime':
        case 'Edm.DateTimeOffset':
            return 'moment';
        case 'Edm.Time':
        case 'Edm.TimeOfDay':
            return 'momentTime';
        case 'Edm.Guid':
        case 'Edm.String':
            return 'string';
        default:
            return 'unknown'; // 'Edm.Binary', 'Edm.Duration', 'Edm.Stream' and the geography types have no usage type.
    }
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Returns undefined when the last segment of the path has no extension.
function findExtensionSeparatorIndex(itemPath: string): number | undefined {
    const basenameStartIndex = itemPath.lastIndexOf('/') + 1;
    const extensionSeparatorIndex = itemPath.lastIndexOf('.');
    return extensionSeparatorIndex > basenameStartIndex && extensionSeparatorIndex < itemPath.length - 1 ? extensionSeparatorIndex : undefined;
}

// 'Intl' formatters are costly to create, so each one is created once per locale and set of options, then reused.
function getListFormatter(locale: string): Intl.ListFormat {
    let listFormatter = LIST_FORMATTER_MAP.get(locale);
    if (!listFormatter) {
        listFormatter = new Intl.ListFormat(locale, { style: 'narrow', type: 'unit' });
        LIST_FORMATTER_MAP.set(locale, listFormatter);
    }
    return listFormatter;
}

// The largest unit that keeps the rounded number below 1,000.
function chooseStorageUnit(number: number, decimalPlaces: number): [StorageUnit, number] {
    return STORAGE_UNITS.find(([, unitSize]) => roundNumber(Math.abs(number) / unitSize, unitSize === 1 ? 0 : decimalPlaces) < 1000) ?? ['petabyte', 1_000_000_000_000_000];
}

function getNumberFormatter(locale: string, options: Intl.NumberFormatOptions): Intl.NumberFormat {
    const formatterId = `${locale}|${JSON.stringify(options)}`;
    let numberFormatter = NUMBER_FORMATTER_MAP.get(formatterId);
    if (!numberFormatter) {
        numberFormatter = new Intl.NumberFormat(locale, options);
        NUMBER_FORMATTER_MAP.set(formatterId, numberFormatter);
    }
    return numberFormatter;
}

function roundNumber(number: number, decimalPlaces: number): number {
    const factor = 10 ** decimalPlaces;
    return Math.round(number * factor) / factor;
}

// TODO: Do we need this?
// // export const establishVendorAccessToken = async (item: Item, accountId: string, sessionAccessToken: string, vendorRefreshURI: string): Promise<string> => {
// export const establishVendorAccessToken = async (connectionConfig: ConnectionConfig, settings: ReadSettings, vendorRefreshURI: string): Promise<string> => {
//     let accessToken;
//
//     // If the current dropbox access token expires within 5 minutes then refresh it and return the new one, otherwise return the current one.
//     if (connectionConfig.authorisation[''].expires_at - Date.now() < 300000) {
//         // TODO: Above is WRONG 'item.authorization!['']'. We need to know what authorisation.
//         const headers: HeadersInit = {
//             'Account-Id': settings.accountId || '',
//             Authorization: settings.sessionAccessToken || '',
//             'Connection-Id': connectionConfig.id
//         };
//         const response = await fetch(vendorRefreshURI, { headers });
//         if (!response.ok) {
//             const data = {
//                 body: {
//                     context: 'establishVendorAccessToken',
//                     message: await response.text()
//                 },
//                 statusCode: response.status,
//                 statusText: response.statusText
//             };
//             throw new Error('Unable to establish access token.|' + JSON.stringify(data));
//         }
//         accessToken = await response.text();
//     } else {
//         accessToken = connectionConfig.authorisation[''].access_token; // TODO: This is WRONG 'item.authorization!['']'. We need to know what authorisation.
//     }
//
//     return accessToken;
// };
