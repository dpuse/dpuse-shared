// ── External Dependencies & Registrations
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// ── DPUse Framework
import { addLocalFolder, findLocalFolder, isLocalFolderAccessSupported, listLocalFolders } from '@/component/module/connector';
import { pickLocalFolder, queryLocalFolderAccess, removeLocalFolder, requestLocalFolderAccess } from '@/component/module/connector';

// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

interface FakeFolderHandle {
    isSameEntry: (other: FakeFolderHandle) => Promise<boolean>;
    kind: 'directory';
    name: string;
    path: string;
    queryPermission: ReturnType<typeof vi.fn>;
    requestPermission: ReturnType<typeof vi.fn>;
}

// ── Tests ────────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('local folders', () => {
    beforeEach(() => {
        vi.stubGlobal('indexedDB', new IDBFactory());
        // A browser keeps a folder handle's methods when IndexedDB clones it, but Node's clone cannot copy functions.
        vi.stubGlobal('structuredClone', (value: unknown) => (typeof value === 'object' && value !== null ? { ...value } : value));
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('adds folders and lists them by name', async () => {
        await addLocalFolder(asHandle(buildFakeFolderHandle('sales', '/home/sales')));
        await addLocalFolder(asHandle(buildFakeFolderHandle('accounts', '/home/accounts')));

        const localFolders = await listLocalFolders();

        expect(localFolders.map((localFolder) => localFolder.name)).toStrictEqual(['accounts', 'sales']);
        expect(localFolders[0]?.handle.name).toBe('accounts');
    });

    it('returns the name of a folder already added rather than adding it twice', async () => {
        const name = await addLocalFolder(asHandle(buildFakeFolderHandle('sales', '/home/sales')));
        const sameHandle = asHandle(buildFakeFolderHandle('sales', '/home/sales'));

        await expect(addLocalFolder(sameHandle)).resolves.toBe(name);
        await expect(listLocalFolders()).resolves.toHaveLength(1);
    });

    it('numbers a different folder whose name is in use', async () => {
        await addLocalFolder(asHandle(buildFakeFolderHandle('data', '/home/one/data')));
        const secondHandle = asHandle(buildFakeFolderHandle('data', '/home/two/data'));
        const thirdHandle = asHandle(buildFakeFolderHandle('data', '/home/three/data'));

        await expect(addLocalFolder(secondHandle)).resolves.toBe('data (2)');
        await expect(addLocalFolder(thirdHandle)).resolves.toBe('data (3)');
    });

    it('finds a folder by name, and nothing for a name not added', async () => {
        await addLocalFolder(asHandle(buildFakeFolderHandle('sales', '/home/sales')));

        await expect(findLocalFolder('sales')).resolves.toMatchObject({ name: 'sales' });
        await expect(findLocalFolder('accounts')).resolves.toBeUndefined();
    });

    it('removes a folder from the list', async () => {
        await addLocalFolder(asHandle(buildFakeFolderHandle('sales', '/home/sales')));

        await removeLocalFolder('sales');

        await expect(listLocalFolders()).resolves.toStrictEqual([]);
    });

    it('rejects when the database cannot be opened', async () => {
        vi.stubGlobal('indexedDB', {
            open: () => {
                const request = new EventTarget() as IDBOpenDBRequest & { error: DOMException };
                request.error = new DOMException('Storage is blocked.', 'SecurityError');
                setTimeout(() => request.dispatchEvent(new Event('error')));
                return request;
            }
        });

        await expect(listLocalFolders()).rejects.toThrow('Storage is blocked.');
    });

    it('rejects when a request fails, as when two tabs add folders with the same name at once', async () => {
        const firstAddition = addLocalFolder(asHandle(buildFakeFolderHandle('data', '/home/one/data')));
        const secondAddition = addLocalFolder(asHandle(buildFakeFolderHandle('data', '/home/two/data')));

        const results = await Promise.allSettled([firstAddition, secondAddition]);

        expect(results.map((result) => result.status)).toStrictEqual(expect.arrayContaining(['fulfilled', 'rejected']));
        await expect(listLocalFolders()).resolves.toHaveLength(1);
    });

    it('asks the handle for read access, both to check it and to request it', async () => {
        const handle = buildFakeFolderHandle('sales', '/home/sales');
        handle.queryPermission.mockResolvedValue('prompt');
        handle.requestPermission.mockResolvedValue('granted');

        await expect(queryLocalFolderAccess(asHandle(handle))).resolves.toBe('prompt');
        await expect(requestLocalFolderAccess(asHandle(handle))).resolves.toBe('granted');
        expect(handle.queryPermission).toHaveBeenCalledWith({ mode: 'read' });
        expect(handle.requestPermission).toHaveBeenCalledWith({ mode: 'read' });
    });

    it('is supported only where the browser has a folder picker, which it opens for reading', async () => {
        expect(isLocalFolderAccessSupported()).toBe(false);
        const handle = buildFakeFolderHandle('sales', '/home/sales');
        const showDirectoryPicker = vi.fn().mockResolvedValue(handle);
        vi.stubGlobal('showDirectoryPicker', showDirectoryPicker);

        expect(isLocalFolderAccessSupported()).toBe(true);
        await expect(pickLocalFolder()).resolves.toBe(handle);
        expect(showDirectoryPicker).toHaveBeenCalledWith({ id: 'dpuse-local-folders', mode: 'read' });
    });
});

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function asHandle(handle: FakeFolderHandle): FileSystemDirectoryHandle {
    return handle as unknown as FileSystemDirectoryHandle;
}

// The path stands in for where the folder is on disk, so two folders with the same name are still different entries.
function buildFakeFolderHandle(name: string, path: string): FakeFolderHandle {
    return {
        isSameEntry: (other) => Promise.resolve(other.path === path),
        kind: 'directory',
        name,
        path,
        queryPermission: vi.fn(),
        requestPermission: vi.fn()
    };
}
