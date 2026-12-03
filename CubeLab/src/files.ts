/** Uploaded files, kept in IndexedDB on this device. */
const DB = "cubelab-files";
const STORE = "files";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

async function run<T>(
  mode: IDBTransactionMode,
  fn: (s: IDBObjectStore) => IDBRequest<T> | void
): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req ? req.result : (undefined as T));
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export const getFile = (id: string) =>
  run<Blob | undefined>("readonly", (s) => s.get(id));
export const deleteFile = (id: string) => run("readwrite", (s) => s.delete(id));

/** Stores all files or none. */
export async function putFiles(files: Map<string, Blob>): Promise<void> {
  await run("readwrite", (s) => {
    for (const [id, blob] of files) s.put(blob, id);
  });
  void navigator.storage?.persist?.();
}

/** Removes files that no library item uses. */
export async function pruneFiles(keep: string[]): Promise<void> {
  const ids = await run<IDBValidKey[]>("readonly", (s) => s.getAllKeys());
  const drop = ids.filter((id) => !keep.includes(String(id)));
  if (drop.length)
    await run("readwrite", (s) => drop.forEach((id) => s.delete(id)));
}

export async function isPdf(file: Blob): Promise<boolean> {
  return (await file.slice(0, 1024).text()).includes("%PDF-");
}
