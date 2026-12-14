// ── DPUse Framework
import { ConnectorError } from '@/errors';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// 'nameTaken' means a file or folder already has the path a write, rename or new folder asked for, so the app can ask the
// user whether to replace it or choose another name.
export type NodeErrorId = 'nameTaken';

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// The id travels in the error's data, which survives the trip from a connector through the engine to the app, so the
// app can ask the user what to do rather than show a failure.
export function constructNodeError(nodeErrorId: NodeErrorId, message: string, locator: string, options?: ErrorOptions): ConnectorError {
    return new ConnectorError(message, locator, { data: { nodeErrorId }, ...options });
}

// Looks through the error and its causes, because the engine and the app each wrap a connector's error in their own.
export function findNodeErrorId(error: unknown): NodeErrorId | undefined {
    const seenErrors = new Set<unknown>();
    for (let cause: unknown = error; cause instanceof Error && !seenErrors.has(cause); cause = cause.cause) {
        seenErrors.add(cause);
        const nodeErrorId = (cause as { data?: { nodeErrorId?: unknown } }).data?.nodeErrorId;
        if (nodeErrorId === 'nameTaken') return nodeErrorId;
    }
    return undefined;
}
