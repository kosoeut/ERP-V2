import { USE_FIREBASE, firestore } from '../config/firebase-config.js';
import { collection, getDocs, doc, setDoc, deleteDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { OfflineQueue } from './offline-queue.js';
import { Utils } from './utils.js';

const CLOUD_SETUP_FALLBACKS = [
  'settings',
  'warehouses',
  'paymentMethods',
  'taxTiers',
  'paymentTerms',
  'customerTiers',
  'expenseCategories'
];

const DEFAULT_DATA = {
  settings: [{
    id: 'main',
    companyName: 'My Company',
    phone: '',
    email: '',
    address: '',
    taxId: '',
    bankInfo: '',
    logoUrl: '',
    baseCurrency: 'MMK',
    currencies: [
      { code: 'MMK', symbol: 'Ks', rate: 1 },
      { code: 'USD', symbol: '$', rate: 4500 },
      { code: 'THB', symbol: '฿', rate: 130 }
    ],
    printConfig: {
      layout: 'a4_modern',
      accentColor: '#1e40af',
      fontSize: 12,
      logoHeight: 54,
      showLogo: true,
      showTaxId: true,
      showBankInfo: true,
      showSignatures: true,
      headerNote: 'Thank you for your business!',
      footerNote: 'Thank you for your business.',
      termsText: '1. Please verify items upon delivery.\n2. Payment is due as per agreed payment terms.'
    },
    barcodeConfig: {
      labelWidthMm: 50,
      labelHeightMm: 30,
      columns: 3,
      gapXMm: 4,
      gapYMm: 4,
      pageMarginMm: 5,
      barcodeHeightPx: 32,
      fontSizePx: 10,
      showCompany: true,
      showPrice: true,
      showSku: true
    },
    telegramConfig: {
      enabled: false,
      botToken: '',
      chatId: '',
      alertLowStock: true,
      alertOverdueAR: true,
      alertExpiring: true
    }
  }],
  warehouses: [
    { id: 'wh_main', code: 'MAIN', name: 'Main Warehouse', location: '', phone: '' }
  ],
  productCategories: [],
  expenseCategories: [
    { id: 'ec_1', name: 'Rent & Warehouse', code: 'EXP-RENT', active: true },
    { id: 'ec_2', name: 'Salaries & Wages', code: 'EXP-SAL', active: true },
    { id: 'ec_3', name: 'Utilities & Internet', code: 'EXP-UTIL', active: true },
    { id: 'ec_4', name: 'Logistics & Fuel', code: 'EXP-LOG', active: true },
    { id: 'ec_5', name: 'Marketing & Promotion', code: 'EXP-MKT', active: true },
    { id: 'ec_6', name: 'Office & Maintenance', code: 'EXP-OFF', active: true }
  ],
  paymentMethods: [
    { id: 'pm_cash', name: 'Cash', type: 'Cash', accountNo: '-', active: true },
    { id: 'pm_kpay', name: 'KBZPay', type: 'Mobile Wallet', accountNo: '', active: true },
    { id: 'pm_wave', name: 'WavePay', type: 'Mobile Wallet', accountNo: '', active: true },
    { id: 'pm_bank', name: 'Bank Transfer', type: 'Bank', accountNo: '', active: true },
    { id: 'pm_cred', name: 'Credit Account', type: 'Credit', accountNo: 'A/R-A/P', active: true }
  ],
  taxTiers: [
    { id: 'tx_0', name: 'Tax Exempt (0%)', rate: 0, inclusive: false, active: true },
    { id: 'tx_5', name: 'Commercial Tax (5%)', rate: 5, inclusive: false, active: true }
  ],
  paymentTerms: [
    { id: 'pt_cod', name: 'Due on Receipt / COD', days: 0, note: 'Pay immediately upon delivery' },
    { id: 'pt_n7', name: 'Net 7 Days', days: 7, note: 'Payment due within 7 days' },
    { id: 'pt_n15', name: 'Net 15 Days', days: 15, note: 'Payment due within 15 days' },
    { id: 'pt_n30', name: 'Net 30 Days', days: 30, note: 'Payment due within 30 days' }
  ],
  customerTiers: [
    { id: 'ct_reg', name: 'Regular', discountPct: 0, minSpend: 0 },
    { id: 'ct_slv', name: 'Silver', discountPct: 5, minSpend: 500000 },
    { id: 'ct_gld', name: 'Gold', discountPct: 10, minSpend: 2000000 },
    { id: 'ct_vip', name: 'VIP Wholesale', discountPct: 15, minSpend: 5000000 }
  ],
  products: [],
  customers: [],
  suppliers: [],
  promotions: [],
  employees: [
    {
      id: 'e1', email: 'admin@smartbiz.com', name: 'Admin Owner', phone: '',
      tier: 'Owner / Admin', department: 'Management', commissionPct: 0, active: true,
      canEditDelete: true, viewCostPrice: true, viewPnL: true, viewGPMargin: true,
      permissions: ['all'], allowedWarehouses: ['all']
    }
  ],
  fifoLayers: [],
  serials: [],
  consignments: [],
  sales: [],
  purchases: [],
  quotations: [],
  deliveries: [],
  returns: [],
  productions: [],
  transfers: [],
  adjustments: [],
  payments: [],
  expenses: [],
  cashbookEntries: [],
  dailyClosings: [],
  auditLogs: []
};

function sanitizeForFirestore(val) {
  if (val === undefined) return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (Array.isArray(val)) return val.map(v => sanitizeForFirestore(v));
  if (val && typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) out[k] = sanitizeForFirestore(v);
    }
    return out;
  }
  return val;
}

const CACHE_PREFIX = USE_FIREBASE ? 'erp_v20_cloud_' : 'erp_v20_local_';
const TS_PREFIX = USE_FIREBASE ? 'erp_v20_cloud_ts_' : 'erp_v20_local_ts_';
const CACHE_TTL_MS = 1000 * 60 * 30;
const memCache = new Map();

// Auto-purge legacy v1.2 / v1.3 cache keys on v2.0 upgrade
if (USE_FIREBASE) {
  try {
    Object.keys(localStorage).forEach(k => {
      if (k.startsWith('erp_v12_') || k.startsWith('erp_v13_')) localStorage.removeItem(k);
    });
  } catch (_) {}
}

async function executeQueuedOp(item) {
  if (!USE_FIREBASE) return;
  if (item.op === 'save') {
    await setDoc(doc(firestore, item.colName, item.docId), item.payload, { merge: true });
  } else if (item.op === 'remove') {
    await deleteDoc(doc(firestore, item.colName, item.docId));
  }
}

export const DB = {
  stats: { serverReads: 0, cacheHits: 0 },
  _cacheKey(col) { return `${CACHE_PREFIX}${col}`; },
  _tsKey(col) { return `${TS_PREFIX}${col}`; },

  updateSyncBadge() {
    const el = document.getElementById('sync-badge');
    if (!el) return;
    const pending = OfflineQueue.count();
    if (!USE_FIREBASE) {
      el.textContent = 'Local Fast';
    } else if (!navigator.onLine) {
      el.textContent = pending > 0 ? `Offline (${pending} queued)` : 'Offline Mode';
    } else if (pending > 0) {
      el.textContent = `Reads: ${this.stats.serverReads} • ${pending} Queued`;
    } else {
      el.textContent = `Reads: ${this.stats.serverReads}`;
    }
  },

  async getAll(colName, forceRefresh = false) {
    if (!forceRefresh && memCache.has(colName)) {
      this.stats.cacheHits++;
      return JSON.parse(JSON.stringify(memCache.get(colName)));
    }

    const rawLocal = localStorage.getItem(this._cacheKey(colName));
    const ts = Number(localStorage.getItem(this._tsKey(colName)) || 0);

    if (!USE_FIREBASE) {
      let data = rawLocal ? JSON.parse(rawLocal) : JSON.parse(JSON.stringify(DEFAULT_DATA[colName] || []));
      if (!rawLocal) localStorage.setItem(this._cacheKey(colName), JSON.stringify(data));
      memCache.set(colName, data);
      return JSON.parse(JSON.stringify(data));
    }

    // Serve warm cache when offline or within TTL
    if ((!navigator.onLine || (!forceRefresh && (Date.now() - ts) < CACHE_TTL_MS)) && rawLocal) {
      const data = JSON.parse(rawLocal);
      memCache.set(colName, data);
      this.stats.cacheHits++;
      this.updateSyncBadge();
      return JSON.parse(JSON.stringify(data));
    }

    try {
      const snap = await getDocs(collection(firestore, colName));
      this.stats.serverReads += Math.max(1, snap.docs.length);
      let docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));

      if (docs.length === 0 && CLOUD_SETUP_FALLBACKS.includes(colName) && DEFAULT_DATA[colName]?.length) {
        docs = JSON.parse(JSON.stringify(DEFAULT_DATA[colName]));
      }

      memCache.set(colName, docs);
      try {
        localStorage.setItem(this._cacheKey(colName), JSON.stringify(docs));
        localStorage.setItem(this._tsKey(colName), String(Date.now()));
      } catch (_) {}
      this.updateSyncBadge();
      return JSON.parse(JSON.stringify(docs));
    } catch (err) {
      // Graceful fallback to local cache if network drops mid-fetch
      if (rawLocal) {
        const cached = JSON.parse(rawLocal);
        memCache.set(colName, cached);
        return JSON.parse(JSON.stringify(cached));
      }
      if (CLOUD_SETUP_FALLBACKS.includes(colName) && DEFAULT_DATA[colName]?.length) {
        return JSON.parse(JSON.stringify(DEFAULT_DATA[colName]));
      }
      throw err;
    }
  },

  async save(colName, item) {
    const cleanId = String(item.id || `${colName.slice(0, 3)}_${Date.now()}_${Math.floor(Math.random() * 1000)}`).replace(/[\/#?[\]]/g, '_');
    const copy = sanitizeForFirestore({ ...item, id: cleanId });

    // Update local memory & cache immediately so UI stays fast even offline
    const current = memCache.has(colName) ? memCache.get(colName) : await this.getAll(colName);
    const list = [...current];
    const idx = list.findIndex(x => x.id === copy.id);
    if (idx >= 0) list[idx] = copy; else list.push(copy);
    memCache.set(colName, list);
    try {
      localStorage.setItem(this._cacheKey(colName), JSON.stringify(list));
      localStorage.setItem(this._tsKey(colName), String(Date.now()));
    } catch (_) {}

    if (USE_FIREBASE) {
      if (!navigator.onLine) {
        OfflineQueue.enqueue({ op: 'save', colName, docId: copy.id, payload: copy });
        this.updateSyncBadge();
        Utils.toast('Offline: Saved locally & queued for Cloud Sync', 'info');
      } else {
        try {
          await setDoc(doc(firestore, colName, copy.id), copy, { merge: true });
        } catch (err) {
          if (OfflineQueue.isNetworkError(err)) {
            OfflineQueue.enqueue({ op: 'save', colName, docId: copy.id, payload: copy });
            this.updateSyncBadge();
            Utils.toast('Connection unstable: Queued for Cloud Sync', 'info');
          } else {
            throw err;
          }
        }
      }
    }
    return copy;
  },

  async remove(colName, id) {
    const strId = String(id);
    const current = memCache.has(colName) ? memCache.get(colName) : await this.getAll(colName);
    const list = current.filter(x => x.id !== id);
    memCache.set(colName, list);
    try {
      localStorage.setItem(this._cacheKey(colName), JSON.stringify(list));
      localStorage.setItem(this._tsKey(colName), String(Date.now()));
    } catch (_) {}

    if (USE_FIREBASE) {
      if (!navigator.onLine) {
        OfflineQueue.enqueue({ op: 'remove', colName, docId: strId });
        this.updateSyncBadge();
        Utils.toast('Offline: Deletion queued for Cloud Sync', 'info');
      } else {
        try {
          await deleteDoc(doc(firestore, colName, strId));
        } catch (err) {
          if (OfflineQueue.isNetworkError(err)) {
            OfflineQueue.enqueue({ op: 'remove', colName, docId: strId });
            this.updateSyncBadge();
            Utils.toast('Connection unstable: Deletion queued', 'info');
          } else {
            throw err;
          }
        }
      }
    }
  },

  async flushOfflineQueue() {
    if (!USE_FIREBASE) return { synced: 0, remaining: 0 };
    const res = await OfflineQueue.flush(executeQueuedOp);
    this.updateSyncBadge();
    return res;
  },

  clearCache() {
    memCache.clear();
    try {
      Object.keys(localStorage).forEach(k => {
        if (k.startsWith(CACHE_PREFIX) || k.startsWith(TS_PREFIX)) localStorage.removeItem(k);
      });
    } catch (_) {}
  },

  async forceSyncAll() {
    if (!USE_FIREBASE) return;
    // Always push pending offline writes FIRST before refreshing from Cloud
    await this.flushOfflineQueue();
    this.clearCache();
    await Promise.all(Object.keys(DEFAULT_DATA).map(c => this.getAll(c, true)));
    this.updateSyncBadge();
  }
};

if (USE_FIREBASE) {
  OfflineQueue.initAutoFlush(executeQueuedOp, () => DB.updateSyncBadge());
}
// === END OF db.js ===