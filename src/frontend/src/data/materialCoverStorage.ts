const databaseName = "lattenote-material-covers";
const storeName = "covers";

async function access<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const database = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(storeName, mode);
      const request = action(transaction.objectStore(storeName));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error ?? request.error);
      transaction.onerror = () => reject(transaction.error ?? request.error);
    });
  } finally {
    database.close();
  }
}

export function saveMaterialCover(id: string, file: File): Promise<IDBValidKey> {
  return access("readwrite", (store) => store.put(file, id));
}

export function loadMaterialCover(id: string): Promise<File | undefined> {
  return access("readonly", (store) => store.get(id));
}

export function deleteMaterialCover(id: string): Promise<undefined> {
  return access("readwrite", (store) => store.delete(id));
}

export async function clearMaterialCovers(): Promise<void> {
  await access("readwrite", (store) => store.clear());
}
