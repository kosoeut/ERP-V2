import { Utils } from './utils.js';

const QUEUE_KEY = 'erp_v20_offline_queue';
let isFlushing = false;

export const OfflineQueue = {
  getAll() {
    try {
      const raw = localStorage.getItem(QUEUE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  },

  _persist(list) {
    try {
      localStorage.setItem(QUEUE_KEY, JSON.stringify(list));
    } catch (_) {}
    this.updateBadge();
  },

  count() {
    return this.getAll().length;
  },

  isNetworkError(err) {
    if (!navigator.onLine) return true;
    const code = String(err?.code || '').toLowerCase();
    const msg = String(err?.message || '').toLowerCase();
    return (
      code.includes('unavailable') ||
      code.includes('deadline-exceeded') ||
      code.includes('network-request-failed') ||
      msg.includes('failed to fetch') ||
      msg.includes('network') ||
      msg.includes('offline') ||
      msg.includes('connection')
    );
  },

  enqueue({ op, colName, docId, payload = null }) {
    const list = this.getAll();
    const keyMatch = (x) => x.colName === colName && String(x.docId) === String(docId);
    const idx = list.findIndex(keyMatch);
    const entry = {
      id: `q_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      op,
      colName,
      docId: String(docId),
      payload,
      ts: Date.now()
    };

    // Deduplicate writes to the same document so only the latest state is synced
    if (idx >= 0) list[idx] = entry;
    else list.push(entry);

    this._persist(list);
    return list.length;
  },

  updateBadge() {
    const el = document.getElementById('sync-badge');
    if (!el) return;
    const pending = this.count();
    if (!navigator.onLine) {
      el.textContent = pending > 0 ? `Offline (${pending} queued)` : 'Offline Mode';
    } else if (pending > 0) {
      el.textContent = `Syncing (${pending} pending)`;
    }
  },

  async flush(executor) {
    if (isFlushing || !navigator.onLine) return { synced: 0, remaining: this.count() };
    const queue = this.getAll();
    if (!queue.length) return { synced: 0, remaining: 0 };

    isFlushing = true;
    let synced = 0;
    const remaining = [];

    try {
      for (let i = 0; i < queue.length; i++) {
        const item = queue[i];
        try {
          await executor(item);
          synced++;
        } catch (err) {
          // Stop on network failure and keep current + remaining items in order
          remaining.push(...queue.slice(i));
          break;
        }
      }
      this._persist(remaining);
      if (synced > 0) {
        Utils.toast(`Synced ${synced} offline change(s) to Cloud!`, 'info');
      }
      return { synced, remaining: remaining.length };
    } finally {
      isFlushing = false;
    }
  },

  initAutoFlush(executor, onSynced = null) {
    const tryFlush = async () => {
      if (!navigator.onLine || this.count() === 0) {
        this.updateBadge();
        return;
      }
      const res = await this.flush(executor);
      if (res.synced > 0 && typeof onSynced === 'function') onSynced(res);
    };

    window.addEventListener('online', () => {
      Utils.toast('Internet restored — syncing offline queue...', 'info');
      tryFlush();
    });
    window.addEventListener('offline', () => {
      this.updateBadge();
      Utils.toast('Offline mode active — changes will queue locally.', 'info');
    });

    setInterval(tryFlush, 45 * 1000);
    setTimeout(tryFlush, 3000);
  }
};
// === END OF offline-queue.js ===
