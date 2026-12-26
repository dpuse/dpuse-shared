// ── DPUse Framework
import { buildFetchError, ConnectorError } from '@/errors';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

export interface FetchObjectContentStreamOptions {
    headers?: Record<string, string>; // Sent with every request, such as an authorisation header.
    locator: string; // Names where a failure is raised, e.g. 'dpuse-connector-file-store-emulator.fetchObjectStream'.
    path: string; // The object's path, as the user sees it in a failure message.
    signal: AbortSignal;
}

// A range fetched for the reader: its bytes, none when it starts past the object's end, or why it could not be fetched.
type HeldRange = { bytes: Uint8Array | undefined } | { error: unknown };

// The part of the User-Agent Client Hints API that names the browser's engine. Only Chromium has it.
interface UserAgentData {
    brands: { brand: string }[];
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// An object is fetched 4 MiB at a time where the browser would otherwise hold all of it. Three ranges are fetched at
// once ahead of the reader, so a reader faster than one download is not left waiting for the next range. At most four
// ranges, 16 MiB, are held: the one being read and the three ahead of it. A range is only handed to the reader once all
// of it has arrived, so a small range reaches the reader sooner. The ranges fetched at once share the connection, so
// more of them make each one arrive later: on an iPhone, three halved the reader's wait and six made it longer.
const RANGE_BYTE_COUNT = 4_194_304;
const RANGES_AHEAD_COUNT = 3;
const RANGE_NOT_SATISFIABLE_STATUS = 416;

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Fetches an object's content as a stream that holds no more of it in memory than the reader is about to use. Chromium
// pauses a download while the page is not reading it, so there the object is fetched in one request. Firefox and WebKit,
// which every browser on iOS uses, download a response as fast as the network allows and hold the unread bytes in
// memory, about 1.5 times the size of a 200 MB file in Safari. Elsewhere, then, the object is fetched a range at a time.
// Once the reader takes the first range, the next three are fetched at once, and each range it takes after that starts
// the fetch of one more, so three download while the reader works. A range fetched only when asked for left the reader
// waiting for the whole download: 4.5 seconds of a 13 second audit of a 190 MB file on an iPhone. Nothing is fetched
// ahead of the first range, so an object that fits in it takes one request. The object ends at the first range that comes back short, or that starts past the end, so
// a server that does not let the page read 'Content-Range' still works. A server that ignores ranges sends the whole
// object in one response, which is read as it is. Aborting the signal stops the fetch and the reading of the stream it
// returns, and cancelling the stream stops the ranges being fetched ahead.
export async function fetchObjectContentStream(url: string, options: FetchObjectContentStreamOptions): Promise<ReadableStream<Uint8Array>> {
    if (doesFetchPauseUnreadDownloads()) {
        const response = await fetch(url, { headers: options.headers ?? {}, signal: options.signal });
        if (!response.ok) throw await buildFetchError(response, `Failed to fetch '${options.path}' file.`, options.locator);
        return establishResponseBody(response, options);
    }
    const readAhead = new AbortController();
    const rangeOptions = { ...options, signal: AbortSignal.any([options.signal, readAhead.signal]) };
    const firstResponse = await fetchObjectRange(url, 0, rangeOptions);
    if (firstResponse.status !== 206 && firstResponse.status !== RANGE_NOT_SATISFIABLE_STATUS) return establishResponseBody(firstResponse, options);
    let nextOffset = RANGE_BYTE_COUNT;
    const pendingRanges = [holdObjectRange(Promise.resolve(firstResponse), options)];
    return new ReadableStream<Uint8Array>(
        {
            pull: async (controller): Promise<void> => {
                const heldRange = await pendingRanges.shift();
                if (heldRange != null && 'error' in heldRange) {
                    readAhead.abort(); // The ranges after a failed one are never read.
                    throw heldRange.error;
                }
                const bytes = heldRange?.bytes;
                if (bytes != null && bytes.length > 0) controller.enqueue(bytes);
                if (bytes == null || bytes.length < RANGE_BYTE_COUNT) {
                    readAhead.abort(); // The ranges fetched ahead start past the object's end.
                    controller.close();
                    return;
                }
                // Each range starts where a full one before it ends. One that turns out to start past the end comes
                // back empty, and is never reached, because the short range before it ends the object.
                while (pendingRanges.length < RANGES_AHEAD_COUNT) {
                    pendingRanges.push(holdObjectRange(fetchObjectRange(url, nextOffset, rangeOptions), options));
                    nextOffset += RANGE_BYTE_COUNT;
                }
            },
            cancel: (): void => {
                readAhead.abort();
            }
        },
        { highWaterMark: 0 } // Takes a range only when the reader asks, so no more than three are fetched ahead.
    );
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Chromium's User-Agent Client Hints name it among the brands, in a page and in a worker alike. Firefox and WebKit have
// no 'userAgentData', and neither do Chrome and Edge on iOS, which are built on WebKit.
function doesFetchPauseUnreadDownloads(): boolean {
    // eslint-disable-next-line n/no-unsupported-features/node-builtins -- The browser's 'navigator', not Node's.
    const { userAgentData } = globalThis.navigator as { userAgentData?: UserAgentData };
    return userAgentData?.brands.some(({ brand }) => brand === 'Chromium') === true;
}

function establishResponseBody(response: Response, options: FetchObjectContentStreamOptions): ReadableStream<Uint8Array> {
    if (response.body == null) throw new ConnectorError('Readable streams are not supported in this runtime.', `${options.locator}.unsupported`);
    return response.body;
}

// A range's bytes once they have all arrived, or none for a range that starts past the end. A failure is held, not
// thrown, because a range fetched ahead fails before anything is waiting for it. It is raised when the reader asks for
// the range.
async function holdObjectRange(pendingResponse: Promise<Response>, options: FetchObjectContentStreamOptions): Promise<HeldRange> {
    try {
        const response = await pendingResponse;
        if (response.status === RANGE_NOT_SATISFIABLE_STATUS) return { bytes: undefined };
        if (response.status !== 206) throw new ConnectorError(`Failed to fetch part of '${options.path}' file.`, `${options.locator}.range`);
        return { bytes: new Uint8Array(await response.arrayBuffer()) };
    } catch (error) {
        return { error };
    }
}

// A range that starts past the end comes back as 'Range Not Satisfiable', which ends the object rather than failing. The
// browser cache is not used for ranges. A server may compress a whole file but not a range, and Chrome answers a later
// range from the compressed copy it keeps, which cannot be decoded.
async function fetchObjectRange(url: string, startOffset: number, options: FetchObjectContentStreamOptions): Promise<Response> {
    const range = `bytes=${String(startOffset)}-${String(startOffset + RANGE_BYTE_COUNT - 1)}`; // HTTP ranges include their last byte.
    const response = await fetch(url, { cache: 'no-store', headers: { ...options.headers, Range: range }, signal: options.signal });
    if (!response.ok && response.status !== RANGE_NOT_SATISFIABLE_STATUS) throw await buildFetchError(response, `Failed to fetch '${options.path}' file.`, options.locator);
    return response;
}
