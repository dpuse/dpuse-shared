// ── Types ────────────────────────────────────────────────────────────────────────────────────────────────────────────

// A folder on the user's computer that they have let DPUse read. The handle is kept in IndexedDB, so the app (which
// picks the folder) and the local files connector (which reads it in the engine's worker) share it.
export interface LocalFolder {
    handle: FileSystemDirectoryHandle;
    name: string; // Unique among the folders, because it is the first segment of every path under the folder.
}

// 'granted' means the folder can be read now. 'prompt' means the browser must ask the user again, which only the app can
// do, because the request needs a click in a window.
export type LocalFolderAccess = 'denied' | 'granted' | 'prompt';

// TypeScript's DOM types leave out the permission methods and the folder picker, which only Chromium browsers have.
interface PermittedHandle {
    queryPermission(descriptor: { mode: 'read' }): Promise<LocalFolderAccess>;
    requestPermission(descriptor: { mode: 'read' }): Promise<LocalFolderAccess>;
}
interface FolderPickerWindow {
    showDirectoryPicker(options: { id?: string; mode: 'read' }): Promise<FileSystemDirectoryHandle>;
}

// ── Constants ────────────────────────────────────────────────────────────────────────────────────────────────────────

const DATABASE_NAME = 'dpuse-local-folders';
const STORE_NAME = 'folders';

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Only Chromium browsers (Chrome, Edge) can open a folder on the user's computer. Firefox and Safari have no picker.
export function isLocalFolderAccessSupported(): boolean {
    return typeof globalThis === 'object' && 'showDirectoryPicker' in globalThis;
}

// Opens the browser's folder picker. Rejects with an 'AbortError' when the user closes it without choosing.
export async function pickLocalFolder(): Promise<FileSystemDirectoryHandle> {
    return (globalThis as unknown as FolderPickerWindow).showDirectoryPicker({ id: 'dpuse-local-folders', mode: 'read' });
}

// Adding a folder already in the list returns its name rather than adding it twice. A different folder with a name in
// use is given a number, e.g. 'data (2)', because the name begins the path of everything inside it.
export async function addLocalFolder(handle: FileSystemDirectoryHandle): Promise<string> {
    const localFolders = await listLocalFolders();
    for (const localFolder of localFolders) {
        if (await localFolder.handle.isSameEntry(handle)) return localFolder.name;
    }
    const names = new Set(localFolders.map((localFolder) => localFolder.name));
    let name = handle.name;
    for (let number = 2; names.has(name); number++) name = `${handle.name} (${String(number)})`;
    await runRequest('readwrite', (store) => store.add({ handle, name } satisfies LocalFolder));
    return name;
}

export async function findLocalFolder(name: string): Promise<LocalFolder | undefined> {
    return runRequest('readonly', (store) => store.get(name) as IDBRequest<LocalFolder | undefined>);
}

export async function listLocalFolders(): Promise<LocalFolder[]> {
    const localFolders = await runRequest('readonly', (store) => store.getAll() as IDBRequest<LocalFolder[]>);
    return localFolders.toSorted((left, right) => left.name.localeCompare(right.name));
}

// Removes the folder from DPUse's list only. Nothing on the user's computer changes.
export async function removeLocalFolder(name: string): Promise<void> {
    await runRequest('readwrite', (store) => store.delete(name));
}

// Works in the engine's worker as well as the app, so a connector can tell the app that access must be asked for again.
export async function queryLocalFolderAccess(handle: FileSystemDirectoryHandle): Promise<LocalFolderAccess> {
    return (handle as unknown as PermittedHandle).queryPermission({ mode: 'read' });
}

// Works only in the app, straight after the user clicks, because the browser asks the user. Chrome 122 and later also
// offer to allow the folder on every visit.
export async function requestLocalFolderAccess(handle: FileSystemDirectoryHandle): Promise<LocalFolderAccess> {
    return (handle as unknown as PermittedHandle).requestPermission({ mode: 'read' });
}

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────────────────────────

// Opens the database for one request and closes it afterwards, so a connection held open never blocks a later upgrade.
async function runRequest<T>(mode: IDBTransactionMode, makeRequest: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const database = await openDatabase();
    try {
        return await new Promise<T>((resolve, reject) => {
            const transaction = database.transaction(STORE_NAME, mode);
            const request = makeRequest(transaction.objectStore(STORE_NAME));
            transaction.addEventListener('complete', () => {
                resolve(request.result);
            });
            transaction.addEventListener('error', () => {
                reject(transaction.error ?? new Error('The local folders request failed.'));
            });
            transaction.addEventListener('abort', () => {
                reject(transaction.error ?? new Error('The local folders request was aborted.'));
            });
        });
    } finally {
        database.close();
    }
}

async function openDatabase(): Promise<IDBDatabase> {
    return new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(DATABASE_NAME, 1);
        request.addEventListener('upgradeneeded', () => {
            request.result.createObjectStore(STORE_NAME, { keyPath: 'name' });
        });
        request.addEventListener('success', () => {
            resolve(request.result);
        });
        request.addEventListener('error', () => {
            reject(request.error ?? new Error('The local folders database could not be opened.'));
        });
    });
}
