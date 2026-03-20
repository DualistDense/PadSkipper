(function () {
  const DB_NAME = 'padskipper';
  const DB_VERSION = 1;
  const STORE = 'buckets';

  function openDb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onerror = () => reject(req.error);
      req.onsuccess = () => resolve(req.result);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE, { keyPath: 'feedUrl' });
        }
      };
    });
  }

  window.PadSkipperPlaylistDB = {
    async save(feedUrl, bucketSize, episodes) {
      const db = await openDb();
      const rec = {
        feedUrl,
        bucketSize,
        episodes: episodes.map((e) => ({
          guid: e.guid,
          title: e.title,
          audioUrl: e.audioUrl,
          pubDate: e.pubDate,
        })),
        updatedAt: Date.now(),
      };
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(rec);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    },

    async load(feedUrl) {
      const db = await openDb();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readonly');
        const req = tx.objectStore(STORE).get(feedUrl);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    },
  };
})();
