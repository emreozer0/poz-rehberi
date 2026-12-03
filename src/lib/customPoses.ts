// Kullanıcının yüklediği pozlar yalnızca kendi tarayıcısında (IndexedDB) saklanır.
export type StoredPose = { id: string; name: string; blob: Blob; createdAt: number };

const DB = 'poz-rehberi';
const STORE = 'custom-poses';

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore(STORE, { keyPath: 'id' }); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then((db) => new Promise<T>((res, rej) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  }));
}

export const listCustom = async (): Promise<StoredPose[]> =>
  ((await run('readonly', (s) => s.getAll())) as StoredPose[]).sort((a, b) => b.createdAt - a.createdAt);
export const saveCustom = (p: StoredPose) => run('readwrite', (s) => s.put(p));
export const deleteCustom = (id: string) => run('readwrite', (s) => s.delete(id));
