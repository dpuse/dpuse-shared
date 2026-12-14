// ── External Dependencies & Registrations
import { describe, expect, it } from 'vitest';

// ── DPUse Framework
import { AppError, EngineError, serialiseError, unserialiseError } from '@/errors';
import { constructNodeError, findNodeErrorId } from '@/component/module/connector';

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

// A connector is built with its own copy of the shared code, so its 'ConnectorError' is a different class from this one.
class ConnectorCopyError extends Error {
    readonly data: Record<string, unknown>;
    readonly locator: string;
    constructor(message: string, locator: string, data: Record<string, unknown>) {
        super(message);
        this.name = 'ConnectorError';
        this.data = data;
        this.locator = locator;
    }
}

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('node errors', () => {
    it('finds the id on a node error', () => {
        expect(findNodeErrorId(constructNodeError('nameTaken', "'/sales.csv' already exists.", 'test'))).toBe('nameTaken');
    });

    it('finds the id of an access needed error', () => {
        expect(findNodeErrorId(constructNodeError('accessNeeded', "Allow DPUse to read 'sales' again.", 'test'))).toBe('accessNeeded');
    });

    it('keeps the cause given', () => {
        const cause = new Error('The browser refused.');

        expect(constructNodeError('nameTaken', "'/sales.csv' already exists.", 'test', { cause }).cause).toBe(cause);
    });

    it('finds the id through the errors the engine and the app wrap it in, after the trip from the worker', () => {
        const engineError = new EngineError('Engine failed to complete write object content request.', 'test.engine', {
            cause: constructNodeError('nameTaken', "'/sales.csv' already exists.", 'test.connector')
        });
        const appError = new AppError('Failed to add the file.', 'test.app', { cause: unserialiseError(serialiseError(engineError)) });

        expect(findNodeErrorId(appError)).toBe('nameTaken');
    });

    it("finds the id on an error from a connector's own copy of the shared code, after the trip through the engine", () => {
        const engineError = new EngineError('Engine failed to complete rename node request.', 'test.engine', {
            cause: new ConnectorCopyError("'/sales.csv' already exists.", 'test.connector', { nodeErrorId: 'nameTaken' })
        });

        const errorInApp = unserialiseError(serialiseError(engineError));

        expect(findNodeErrorId(errorInApp)).toBe('nameTaken');
    });

    it('finds no id on any other error, or on a value that is not an error', () => {
        expect(findNodeErrorId(new AppError('Failed.', 'test', { data: { nodeErrorId: 'other' } }))).toBeUndefined();
        expect(findNodeErrorId(new Error('Failed.'))).toBeUndefined();
        expect(findNodeErrorId('Failed.')).toBeUndefined();
    });
});
