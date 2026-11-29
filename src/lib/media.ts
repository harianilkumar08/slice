/** Tiny IndexedDB blob store so captured photos/clips don't blow the localStorage quota. */
import { useEffect, useState } from "react";

const DB = "slice-media";
const STORE = "blobs";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function putMedia(blob: Blob): Promise<string> {
  const key = `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(blob, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  return `idb:${key}`;
}

export async function getMedia(url: string): Promise<Blob | null> {
  if (!url.startsWith("idb:")) return null;
  const db = await open();
  return new Promise((resolve) => {
    const req = db.transaction(STORE).objectStore(STORE).get(url.slice(4));
    req.onsuccess = () => resolve((req.result as Blob) ?? null);
    req.onerror = () => resolve(null);
  });
}

const cache = new Map<string, string>();

/** Resolve idb: URLs to object URLs; pass other URLs straight through. */
export function useMediaUrl(url: string | undefined): string | undefined {
  const [resolved, setResolved] = useState<string | undefined>(() =>
    url && url.startsWith("idb:") ? cache.get(url) : url,
  );
  useEffect(() => {
    let alive = true;
    if (!url || !url.startsWith("idb:")) {
      setResolved(url);
      return;
    }
    if (cache.has(url)) {
      setResolved(cache.get(url));
      return;
    }
    getMedia(url).then((b) => {
      if (!alive || !b) return;
      const o = URL.createObjectURL(b);
      cache.set(url, o);
      setResolved(o);
    });
    return () => {
      alive = false;
    };
  }, [url]);
  return resolved;
}
