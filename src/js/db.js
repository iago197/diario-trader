// Banco local (IndexedDB do WebView). Funciona igual no Windows e no Android.
const DB_NAME = 'diario-trader';
const DB_VERSION = 3;
export const STORES = ['trades', 'studies', 'images', 'chats', 'settings', 'days', 'students'];

let dbPromise = null;

function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('trades')) {
        const s = db.createObjectStore('trades', { keyPath: 'id' });
        s.createIndex('entryAt', 'entryAt');
        s.createIndex('importKey', 'importKey');
      }
      if (!db.objectStoreNames.contains('studies')) {
        db.createObjectStore('studies', { keyPath: 'id' }).createIndex('createdAt', 'createdAt');
      }
      if (!db.objectStoreNames.contains('images')) {
        db.createObjectStore('images', { keyPath: 'id' }).createIndex('ownerId', 'ownerId');
      }
      if (!db.objectStoreNames.contains('chats')) {
        db.createObjectStore('chats', { keyPath: 'id' }).createIndex('updatedAt', 'updatedAt');
      }
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'key' });
      }
      // v2: dias sem operar
      if (!db.objectStoreNames.contains('days')) {
        db.createObjectStore('days', { keyPath: 'id' }).createIndex('date', 'date');
      }
      // v3: mentorados (painel do mentor)
      if (!db.objectStoreNames.contains('students')) {
        db.createObjectStore('students', { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function done(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function store(name, mode = 'readonly') {
  const db = await open();
  return db.transaction(name, mode).objectStore(name);
}

export async function getAll(name) {
  return done((await store(name)).getAll());
}

export async function get(name, id) {
  return done((await store(name)).get(id));
}

export async function put(name, value) {
  return done((await store(name, 'readwrite')).put(value));
}

export async function del(name, id) {
  return done((await store(name, 'readwrite')).delete(id));
}

export async function byIndex(name, index, value) {
  return done((await store(name)).index(index).getAll(value));
}

export async function putMany(name, values) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(name, 'readwrite');
    const s = tx.objectStore(name);
    values.forEach((v) => s.put(v));
    tx.oncomplete = () => resolve(values.length);
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearAll() {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORES, 'readwrite');
    STORES.forEach((n) => tx.objectStore(n).clear());
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getSetting(key, fallback = null) {
  const row = await get('settings', key);
  return row ? row.value : fallback;
}

export async function setSetting(key, value) {
  return put('settings', { key, value });
}

// Imagens: guardadas como Blob, ligadas a um trade, estudo ou conversa.
export async function addImage(ownerId, blob, moment = 'estudo', caption = '') {
  const img = { id: uid(), ownerId, blob, moment, caption, createdAt: Date.now() };
  await put('images', img);
  return img;
}

export async function imagesOf(ownerId) {
  const list = await byIndex('images', 'ownerId', ownerId);
  return list.sort((a, b) => a.createdAt - b.createdAt);
}

export async function deleteImagesOf(ownerId) {
  const list = await imagesOf(ownerId);
  for (const i of list) await del('images', i.id);
}

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
