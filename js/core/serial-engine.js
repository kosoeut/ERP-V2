import { DB } from './db.js';
import { Utils } from './utils.js';
import { Audit } from './audit.js';

export const SerialEngine = {
  addMonths(dateStr, months = 0) {
    const m = Number(months || 0);
    if (!dateStr || m <= 0) return '';
    const d = new Date(dateStr + 'T00:00:00');
    if (isNaN(d.getTime())) return '';
    d.setMonth(d.getMonth() + m);
    return d.toISOString().slice(0, 10);
  },

  daysUntil(dateStr) {
    if (!dateStr) return null;
    const target = new Date(dateStr + 'T00:00:00');
    const now = new Date(Utils.today() + 'T00:00:00');
    if (isNaN(target.getTime())) return null;
    return Math.ceil((target - now) / (1000 * 60 * 60 * 24));
  },

  getWarrantyState(rec) {
    if (!rec.warrantyEnd) return { label: 'No Warranty', cls: 'bg-slate-100 text-slate-500', active: false };
    const left = this.daysUntil(rec.warrantyEnd);
    if (left < 0) return { label: `Expired (${Math.abs(left)}d ago)`, cls: 'bg-rose-100 text-rose-700', active: false };
    if (left <= 30) return { label: `Expiring (${left}d left)`, cls: 'bg-amber-100 text-amber-800', active: true };
    return { label: `Active (${left}d left)`, cls: 'bg-emerald-100 text-emerald-700', active: true };
  },

  getExpiryState(rec) {
    if (!rec.expiryDate) return { label: '-', cls: 'text-slate-400', level: 'none' };
    const left = this.daysUntil(rec.expiryDate);
    if (left < 0) return { label: `Expired (${rec.expiryDate})`, cls: 'bg-rose-100 text-rose-700', level: 'expired' };
    if (left <= 30) return { label: `${left}d left (${rec.expiryDate})`, cls: 'bg-amber-100 text-amber-800', level: 'soon' };
    return { label: rec.expiryDate, cls: 'bg-slate-100 text-slate-700', level: 'ok' };
  },

  async registerBatch({ productId, warehouseId, serialNumbers = [], batchNo = '', mfgDate = '', expiryDate = '', warrantyMonths = 12, purchaseRef = '', note = '' }) {
    const [products, warehouses, existing] = await Promise.all([
      DB.getAll('products'), DB.getAll('warehouses'), DB.getAll('serials')
    ]);
    const prod = products.find(p => p.id === productId);
    const wh = warehouses.find(w => w.id === warehouseId);
    if (!prod) throw new Error('Product not found');

    const cleanList = [...new Set(
      serialNumbers.map(s => String(s || '').trim()).filter(Boolean)
    )];
    if (!cleanList.length) throw new Error('Enter at least one Serial Number');

    const dupes = cleanList.filter(sn => existing.some(e => String(e.serialNo || '').toLowerCase() === sn.toLowerCase()));
    if (dupes.length) throw new Error(`Duplicate Serial(s) already exist: ${dupes.slice(0, 3).join(', ')}`);

    const created = [];
    for (const sn of cleanList) {
      const rec = await DB.save('serials', {
        serialNo: sn,
        productId: prod.id,
        sku: prod.sku || '',
        productName: prod.name || '',
        warehouseId: wh?.id || warehouseId || '',
        warehouseName: wh?.name || warehouseId || '-',
        batchNo: batchNo.trim(),
        mfgDate: mfgDate || '',
        expiryDate: expiryDate || '',
        warrantyMonths: Math.max(0, Number(warrantyMonths || 0)),
        status: 'In Stock',
        purchaseRef: purchaseRef.trim(),
        saleInvoiceNo: '',
        customerName: '',
        soldDate: '',
        warrantyStart: '',
        warrantyEnd: '',
        claimHistory: [],
        note: note.trim(),
        createdAt: Utils.today()
      });
      created.push(rec);
    }

    await Audit.log('SERIAL_REGISTERED', 'inventory', `Registered ${created.length} serial(s) for ${prod.sku}`);
    return created;
  },

  async assignToSale({ serialId, invoiceNo, customerName, soldDate, warrantyMonths }) {
    const list = await DB.getAll('serials');
    const rec = list.find(x => x.id === serialId);
    if (!rec) throw new Error('Serial record not found');

    const sDate = soldDate || Utils.today();
    const wMonths = warrantyMonths !== undefined ? Number(warrantyMonths) : Number(rec.warrantyMonths || 0);
    rec.status = 'Sold';
    rec.saleInvoiceNo = (invoiceNo || '').trim();
    rec.customerName = (customerName || '').trim();
    rec.soldDate = sDate;
    rec.warrantyMonths = wMonths;
    rec.warrantyStart = wMonths > 0 ? sDate : '';
    rec.warrantyEnd = wMonths > 0 ? this.addMonths(sDate, wMonths) : '';

    await DB.save('serials', rec);
    await Audit.log('SERIAL_SOLD', 'sales', `${rec.serialNo} -> ${rec.saleInvoiceNo || rec.customerName}`);
    return rec;
  },

  async logWarrantyClaim({ serialId, issue, resolution = 'Under Inspection', status = 'Claimed' }) {
    const list = await DB.getAll('serials');
    const rec = list.find(x => x.id === serialId);
    if (!rec) throw new Error('Serial record not found');

    rec.claimHistory = Array.isArray(rec.claimHistory) ? rec.claimHistory : [];
    rec.claimHistory.push({
      date: Utils.today(),
      issue: (issue || '').trim(),
      resolution: (resolution || '').trim(),
      handledBy: window.ERP?.currentEmployee?.name || 'Admin'
    });
    if (status) rec.status = status;

    await DB.save('serials', rec);
    await Audit.log('WARRANTY_CLAIM', 'inventory', `${rec.serialNo}: ${issue}`);
    return rec;
  },

  async getAlerts(withinDays = 30) {
    const list = await DB.getAll('serials');
    const expiringStock = [];
    const expiredStock = [];
    for (const r of list) {
      if (r.status !== 'In Stock' || !r.expiryDate) continue;
      const d = this.daysUntil(r.expiryDate);
      if (d < 0) expiredStock.push({ ...r, daysLeft: d });
      else if (d <= withinDays) expiringStock.push({ ...r, daysLeft: d });
    }
    return { expiringStock, expiredStock };
  }
};
// === END OF serial-engine.js ===
