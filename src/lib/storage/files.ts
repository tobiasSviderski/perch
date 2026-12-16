const DB_NAME = 'perch';
const STORE = 'files';

function openDb(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, 1);
        request.onupgradeneeded = () => request.result.createObjectStore(STORE);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

async function run<T>(
    mode: IDBTransactionMode,
    action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
    const db = await openDb();
    return new Promise((resolve, reject) => {
        const request = action(db.transaction(STORE, mode).objectStore(STORE));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

export const saveFile = (key: string, file: Blob) => run('readwrite', (s) => s.put(file, key));
export const loadFile = (key: string) => run<Blob | undefined>('readonly', (s) => s.get(key));
export const deleteFile = (key: string) => run('readwrite', (s) => s.delete(key));