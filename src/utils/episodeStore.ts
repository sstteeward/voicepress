import type { EpisodeRecord } from '../types/studio';

const METADATA_KEY = 'voicepress.episodes.v1';
const DB_NAME = 'voicepress_audio_store';
const DB_VERSION = 1;
const STORE_NAME = 'wav_blobs';

function isBrowser(): boolean {
  return typeof window !== 'undefined';
}

export function loadEpisodes(): EpisodeRecord[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(METADATA_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

export function saveEpisodes(episodes: EpisodeRecord[]): boolean {
  if (!isBrowser()) return false;
  try {
    const prior=window.localStorage.getItem(METADATA_KEY);
    if(prior!==null&&!Array.isArray(JSON.parse(prior)))throw Error('Unreadable project list');
    window.localStorage.setItem(METADATA_KEY, JSON.stringify(episodes));
    return true;
  } catch {
    window.dispatchEvent(new CustomEvent('vp-message',{detail:'Project not saved. Free browser storage and retry.'}));return false;
  }
}

function openAudioDb(): Promise<IDBDatabase | null> {
  if (!isBrowser() || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveEpisodeAudio(id: string, blob: Blob): Promise<boolean> {
  const db = await openAudioDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(blob, id);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export async function loadEpisodeAudio(id: string): Promise<Blob | null> {
  const db = await openAudioDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const request = tx.objectStore(STORE_NAME).get(id);
      request.onsuccess = () => {
        db.close();
        resolve(request.result instanceof Blob ? request.result : null);
      };
      request.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function deleteEpisodeAudio(id: string): Promise<void> {
  const db = await openAudioDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function assetKeys():Promise<string[]>{
 const db=await openAudioDb();
 if(!db)throw Error('Audio storage is unavailable.');
 try{return await new Promise<string[]>((resolve,reject)=>{
   const request=db.transaction(STORE_NAME).objectStore(STORE_NAME).getAllKeys();
   request.onsuccess=()=>resolve(request.result.map(String));
   request.onerror=()=>reject(request.error);
 })}finally{db.close()}
}
