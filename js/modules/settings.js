import { DB } from '../core/db.js';
import { Utils } from '../core/utils.js';
import { Audit } from '../core/audit.js';

const TABS = [
  { id: 'company', label: 'Company & Logo' },
  { id: 'categories', label: '3-Layer Categories' },
  { id: 'exp-categories', label: 'Expense Categories' },
  { id: 'pay-methods', label: 'Payment Methods' },
  { id: 'tax-tiers', label: 'Tax Tiers' },
  { id: 'pay-terms', label: 'Payment Terms' },
  { id: 'price-tiers', label: 'Price Tiers' },
  { id: 'warehouses', label: 'Warehouses' },
  { id: 'promotions', label: 'Promotions' },
  { id: 'backup', label: 'Backup & Audit Logs' }
];

const DEMO_COLLECTIONS = [
  'products', 'sales', 'salesReturns', 'quotations', 'deliveries',
  'purchases', 'purchaseReturns', 'customers', 'suppliers',
  'expenses', 'payments', 'cashbookEntries', 'cashClosings',
  'serials', 'bom', 'consignments', 'transfers', 'adjustments', 'auditLogs'
];

function createTabRenderer(tabKey) {
  return async function (container) {
    return renderSettings(container, tabKey);
  };
}

export async function renderSettings(container, initialTab = 'company') {
  let activeTab = TABS.some(t => t.id === initialTab) ? initialTab : 'company';

  container.innerHTML = `
    <div class="card p-2.5 mb-4 overflow-x-auto">
      <div id="set-tab-bar" class="flex gap-1.5 min-w-max"></div>
    </div>
    <div id="set-body"></div>
  `;

  const renderTabBar = () => {
    const bar = document.getElementById('set-tab-bar');
    if (!bar) return;
    bar.innerHTML = TABS.map(t => {
      const active = t.id === activeTab;
      return `<button type="button" data-set-tab="${t.id}" class="${active ? 'btn-primary' : 'btn-secondary'} text-xs py-1.5 px-3 whitespace-nowrap">${t.label}</button>`;
    }).join('');

    bar.querySelectorAll('[data-set-tab]').forEach(btn => {
      btn.onclick = () => {
        activeTab = btn.dataset.setTab;
        renderTabBar();
        renderActivePanel();
      };
    });
  };

  const renderCompanyPanel = async (box) => {
    const list = await DB.getAll('settings');
    const s = list[0] || {};
    let logoData = s.logoUrl || '';
    let currencies = Array.isArray(s.currencies) && s.currencies.length
      ? s.currencies.map(c => ({ code: String(c.code || 'MMK').toUpperCase(), rate: Number(c.rate || 1) }))
      : [
          { code: 'MMK', rate: 1 },
          { code: 'USD', rate: 4500 },
          { code: 'THB', rate: 130 }
        ];

    box.innerHTML = `
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div class="card p-4 lg:col-span-2">
          <h3 class="text-sm font-bold text-slate-800 mb-3"><i class="fa-solid fa-building text-blue-600 mr-1.5"></i>Company Profile &amp; Branding</h3>
          <form id="set-comp-form" class="space-y-3 text-xs">
            <div class="flex items-center gap-4 p-3 rounded-xl bg-slate-50 border">
              <div id="set-logo-preview" class="w-16 h-16 bg-white border rounded-xl p-1.5 flex items-center justify-center overflow-hidden shrink-0 shadow-sm">
                ${logoData ? `<img src="${logoData}" class="w-full h-full object-contain" />` : '<i class="fa-solid fa-image text-slate-300 text-2xl"></i>'}
              </div>
              <div class="flex-1 space-y-1.5">
                <label class="font-bold block text-slate-700">Company Logo (White Background)</label>
                <div class="flex flex-wrap gap-2 items-center">
                  <input id="set-logo-file" type="file" accept="image/*" class="text-[11px]" />
                  <button type="button" id="set-logo-clear" class="text-rose-600 hover:underline text-[11px] font-semibold">Remove Logo</button>
                </div>
                <input id="set-logo-url" name="logoUrl" value="${logoData}" class="input-field text-[11px]" placeholder="Or paste image URL..." />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><label class="font-bold block mb-1">Company Name</label><input name="companyName" value="${s.companyName || ''}" placeholder="e.g. Universal Tractor Co., Ltd." class="input-field" required /></div>
              <div><label class="font-bold block mb-1">Phone / Contact</label><input name="phone" value="${s.phone || ''}" class="input-field" /></div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><label class="font-bold block mb-1">Address</label><input name="address" value="${s.address || ''}" class="input-field" /></div>
              <div><label class="font-bold block mb-1">Base Currency</label><input name="baseCurrency" value="${s.baseCurrency || 'MMK'}" class="input-field uppercase" /></div>
            </div>
            <div><label class="font-bold block mb-1">Invoice Footer / Terms</label><input name="invoiceFooter" value="${s.invoiceFooter || ''}" placeholder="Thank you for your business!" class="input-field" /></div>
            <div class="flex justify-end pt-2">
              <button type="submit" class="btn-primary"><i class="fa-solid fa-floppy-disk mr-1"></i> Save Company &amp; Currencies</button>
            </div>
          </form>
        </div>

        <div class="card p-4">
          <div class="flex justify-between items-center mb-3">
            <h3 class="text-sm font-bold text-slate-800"><i class="fa-solid fa-coins text-amber-500 mr-1.5"></i>Currencies &amp; Rates</h3>
            <button type="button" id="set-cur-add" class="btn-secondary text-[11px] py-1 px-2"><i class="fa-solid fa-plus"></i> Add</button>
          </div>
          <div id="set-cur-list" class="space-y-2 text-xs"></div>
          <p class="text-[10px] text-slate-400 mt-3">Base currency rate = 1. Click "Save Company &amp; Currencies" after editing.</p>
        </div>
      </div>
    `;

    const paintLogo = () => {
      const prev = document.getElementById('set-logo-preview');
      prev.innerHTML = logoData
        ? `<img src="${logoData}" class="w-full h-full object-contain" />`
        : '<i class="fa-solid fa-image text-slate-300 text-2xl"></i>';
      document.getElementById('set-logo-url').value = logoData;
    };

    document.getElementById('set-logo-file').onchange = (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => { logoData = String(reader.result || ''); paintLogo(); };
      reader.readAsDataURL(file);
    };
    document.getElementById('set-logo-url').oninput = (e) => { logoData = e.target.value.trim(); paintLogo(); };
    document.getElementById('set-logo-clear').onclick = () => { logoData = ''; paintLogo(); };

    const paintCurrencies = () => {
      const wrap = document.getElementById('set-cur-list');
      wrap.innerHTML = currencies.map((c, idx) => `
        <div class="flex items-center gap-2">
          <input data-cur-code="${idx}" value="${c.code}" class="input-field w-20 uppercase font-bold" placeholder="USD" />
          <input data-cur-rate="${idx}" type="number" step="any" value="${c.rate}" class="input-field flex-1 text-right" placeholder="Rate" />
          <button type="button" data-cur-del="${idx}" class="text-rose-600 px-1.5 hover:bg-rose-50 rounded"><i class="fa-solid fa-trash"></i></button>
        </div>
      `).join('');

      wrap.querySelectorAll('[data-cur-code]').forEach(inp => {
        inp.oninput = () => { currencies[Number(inp.dataset.curCode)].code = inp.value.trim().toUpperCase(); };
      });
      wrap.querySelectorAll('[data-cur-rate]').forEach(inp => {
        inp.oninput = () => { currencies[Number(inp.dataset.curRate)].rate = Number(inp.value || 1); };
      });
      wrap.querySelectorAll('[data-cur-del]').forEach(btn => {
        btn.onclick = () => {
          if (currencies.length <= 1) return Utils.toast('At least 1 currency required', 'error');
          currencies.splice(Number(btn.dataset.curDel), 1);
          paintCurrencies();
        };
      });
    };

    document.getElementById('set-cur-add').onclick = () => {
      currencies.push({ code: 'SGD', rate: 3300 });
      paintCurrencies();
    };
    paintCurrencies();

    document.getElementById('set-comp-form').onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const cleanCur = currencies.filter(c => c.code).map(c => ({ code: c.code.toUpperCase(), rate: Number(c.rate) || 1 }));
      await DB.save('settings', {
        ...s,
        id: s.id || 'company_main',
        companyName: String(fd.get('companyName') || '').trim() || 'SmartBiz ERP',
        phone: String(fd.get('phone') || '').trim(),
        address: String(fd.get('address') || '').trim(),
        invoiceFooter: String(fd.get('invoiceFooter') || '').trim(),
        logoUrl: logoData,
        baseCurrency: String(fd.get('baseCurrency') || 'MMK').trim().toUpperCase() || 'MMK',
        currencies: cleanCur.length ? cleanCur : [{ code: 'MMK', rate: 1 }]
      });
      await Audit.log?.('SETTINGS_UPDATED', 'settings', 'Updated company profile & currencies');
      if (window.ERP?.refreshHeader) await window.ERP.refreshHeader();
      Utils.toast('Company settings & logo saved!');
    };
  };

  const renderSimpleCrudPanel = async (box, { title, collection, fields, extraBuilder }) => {
    const refresh = async () => {
      const items = await DB.getAll(collection);
      box.innerHTML = `
        <div class="card p-4">
          <div class="flex flex-wrap justify-between items-center gap-2 mb-3">
            <h3 class="text-sm font-bold text-slate-800">${title} (${items.length})</h3>
            <button type="button" id="set-crud-add" class="btn-primary text-xs"><i class="fa-solid fa-plus"></i> Add New</button>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-xs text-left">
              <thead class="bg-slate-50 border-b text-slate-500">
                <tr>
                  ${fields.map(f => `<th class="p-2.5 ${f.align === 'right' ? 'text-right' : ''}">${f.label}</th>`).join('')}
                  <th class="p-2.5 text-center">Action</th>
                </tr>
              </thead>
              <tbody class="divide-y">
                ${!items.length
                  ? `<tr><td colspan="${fields.length + 1}" class="p-6 text-center text-slate-400">No records yet.</td></tr>`
                  : items.map(it => `
                    <tr class="hover:bg-slate-50">
                      ${fields.map(f => `<td class="p-2.5 ${f.align === 'right' ? 'text-right font-semibold' : ''}">${it[f.key] ?? '-'}</td>`).join('')}
                      <td class="p-2.5 text-center space-x-2">
                        <button type="button" data-crud-edit="${it.id}" class="text-blue-600 hover:underline font-semibold">Edit</button>
                        <button type="button" data-crud-del="${it.id}" class="text-rose-600 hover:underline font-semibold">Delete</button>
                      </td>
                    </tr>
                  `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;

      const openForm = (existing = null) => {
        Utils.openModal(existing ? `Edit ${title}` : `Add ${title}`, `
          <form id="set-crud-form" class="space-y-3 text-xs">
            ${fields.map(f => `
              <div>
                <label class="font-bold block mb-1">${f.label}</label>
                <input name="${f.key}" type="${f.type || 'text'}" step="${f.step || 'any'}" value="${existing?.[f.key] ?? (f.defaultValue ?? '')}" class="input-field" ${f.required ? 'required' : ''} />
              </div>
            `).join('')}
            <div class="flex justify-end gap-2 pt-2">
              <button type="button" onclick="window.ERP.closeModal()" class="btn-secondary">Cancel</button>
              <button type="submit" class="btn-primary">Save</button>
            </div>
          </form>
        `, 'md');

        document.getElementById('set-crud-form').onsubmit = async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const rec = { ...(existing || {}) };
          for (const f of fields) {
            const val = fd.get(f.key);
            rec[f.key] = f.type === 'number' ? Number(val || 0) : String(val || '').trim();
          }
          if (extraBuilder) extraBuilder(rec, existing);
          await DB.save(collection, rec);
          Utils.closeModal();
          Utils.toast('Saved!');
          refresh();
        };
      };

      document.getElementById('set-crud-add').onclick = () => openForm(null);
      box.querySelectorAll('[data-crud-edit]').forEach(btn => {
        btn.onclick = () => {
          const found = items.find(x => x.id === btn.dataset.crudEdit);
          if (found) openForm(found);
        };
      });
      box.querySelectorAll('[data-crud-del]').forEach(btn => {
        btn.onclick = async () => {
          if (!confirm('Delete this item?')) return;
          await DB.remove(collection, btn.dataset.crudDel);
          Utils.toast('Deleted');
          refresh();
        };
      });
    };

    await refresh();
  };

  const renderBackupPanel = async (box) => {
    const logs = await DB.getAll('auditLogs').catch(() => []);
    box.innerHTML = `
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
        <div class="card p-4 space-y-3">
          <div>
            <h3 class="text-sm font-bold text-slate-800"><i class="fa-solid fa-database text-blue-600 mr-1.5"></i>Cloud Backup &amp; Cache</h3>
            <p class="text-xs text-slate-500">Download full JSON backup, restore from file, or force sync cloud records.</p>
          </div>
          <div class="flex flex-wrap gap-2">
            <button type="button" id="set-export-json" class="btn-primary text-xs"><i class="fa-solid fa-download mr-1"></i>Export JSON Backup</button>
            <label class="btn-secondary text-xs cursor-pointer inline-flex items-center">
              <i class="fa-solid fa-upload mr-1"></i>Import JSON
              <input id="set-import-json" type="file" accept=".json" class="hidden" />
            </label>
            <button type="button" id="set-force-sync" class="btn-secondary text-xs">Force Sync All</button>
            <button type="button" id="set-clear-cache" class="btn-secondary text-xs">Clear Cache</button>
          </div>
        </div>

        <div class="card p-4 border-rose-200 bg-rose-50/40 space-y-3">
          <div>
            <h3 class="text-sm font-bold text-rose-700"><i class="fa-solid fa-triangle-exclamation mr-1.5"></i>Delete All Demo Data (Reset Database)</h3>
            <p class="text-xs text-rose-600">Permanently removes all demo products, sales, purchases, customers, cashbook, and serial records. Your login account and company settings stay safe.</p>
          </div>
          <button type="button" id="set-purge-demo" class="bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs px-4 py-2 rounded-lg transition">
            <i class="fa-solid fa-trash-can mr-1.5"></i>Delete All Demo Data Permanently
          </button>
        </div>
      </div>

      <div class="card overflow-hidden">
        <div class="px-4 py-2.5 bg-slate-50 border-b text-xs font-bold text-slate-700">Recent Audit Logs (${logs.length})</div>
        <div class="divide-y text-xs max-h-96 overflow-y-auto">
          ${!logs.length
            ? '<div class="p-6 text-center text-slate-400">No audit logs recorded yet.</div>'
            : logs.slice().reverse().slice(0, 50).map(l => `
              <div class="p-2.5 flex justify-between items-center gap-2">
                <div>
                  <span class="font-mono font-bold text-slate-800">${l.action || 'EVENT'}</span>
                  <span class="text-slate-500 ml-2">${l.detail || l.message || ''}</span>
                </div>
                <span class="text-[10px] text-slate-400 shrink-0">${l.date || l.createdAt || ''}</span>
              </div>
            `).join('')}
        </div>
      </div>
    `;

    document.getElementById('set-export-json').onclick = async () => {
      const allCols = [...DEMO_COLLECTIONS, 'settings', 'employees', 'categories', 'expenseCategories', 'paymentMethods', 'taxTiers', 'paymentTerms', 'priceTiers', 'warehouses', 'promotions'];
      const payload = { exportedAt: new Date().toISOString(), collections: {} };
      for (const col of allCols) {
        payload.collections[col] = await DB.getAll(col).catch(() => []);
      }
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `smartbiz-erp-backup-${Utils.today()}.json`;
      a.click();
      Utils.toast('Backup JSON downloaded!');
    };

    document.getElementById('set-import-json').onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        const cols = data.collections || data;
        for (const [col, rows] of Object.entries(cols)) {
          if (!Array.isArray(rows)) continue;
          for (const row of rows) {
            await DB.save(col, row);
          }
        }
        Utils.toast('Backup restored successfully!');
        if (window.ERP?.refreshHeader) await window.ERP.refreshHeader();
        renderActivePanel();
      } catch (err) {
        Utils.toast('Import failed: ' + err.message, 'error');
      }
    };

    document.getElementById('set-force-sync').onclick = async () => {
      if (DB.forceSyncAll) await DB.forceSyncAll();
      Utils.toast('Sync completed!');
      renderActivePanel();
    };

    document.getElementById('set-clear-cache').onclick = () => {
      if (DB.clearCache) DB.clearCache();
      Utils.toast('Local cache cleared');
      renderActivePanel();
    };

    document.getElementById('set-purge-demo').onclick = async () => {
      const confirmText = prompt('Demo data အားလုံးကို အပြီးဖျက်ရန် DELETE ဟု စာလုံးအကြီးဖြင့် ရိုက်ထည့်ပါ:');
      if (confirmText !== 'DELETE') return Utils.toast('Cancelled', 'info');

      const btn = document.getElementById('set-purge-demo');
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-1.5"></i>Deleting Demo Data...';

      try {
        let deletedCount = 0;
        for (const col of DEMO_COLLECTIONS) {
          const rows = await DB.getAll(col).catch(() => []);
          for (const row of rows) {
            if (row?.id) {
              await DB.remove(col, row.id).catch(() => {});
              deletedCount++;
            }
          }
        }

        // Remove "Demo" company name if still set
        const settingsList = await DB.getAll('settings').catch(() => []);
        if (settingsList[0] && /^demo$/i.test(String(settingsList[0].companyName || '').trim())) {
          await DB.save('settings', { ...settingsList[0], companyName: 'SmartBiz ERP' });
        }

        localStorage.setItem('erp_demo_seeded', 'disabled');
        DB.clearCache?.();
        Utils.toast(`Deleted ${deletedCount} demo record(s)! Reloading...`);
        setTimeout(() => window.location.reload(), 900);
      } catch (err) {
        Utils.toast('Purge error: ' + err.message, 'error');
        btn.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-trash-can mr-1.5"></i>Delete All Demo Data Permanently';
      }
    };
  };

  const renderActivePanel = async () => {
    const box = document.getElementById('set-body');
    if (!box) return;
    box.innerHTML = '<div class="card p-6 text-center text-xs text-slate-400">Loading...</div>';

    switch (activeTab) {
      case 'categories':
        return renderSimpleCrudPanel(box, {
          title: '3-Layer Categories',
          collection: 'categories',
          fields: [
            { key: 'layer1', label: 'Layer 1 (Group)', required: true },
            { key: 'layer2', label: 'Layer 2 (Category)' },
            { key: 'layer3', label: 'Layer 3 (Sub-category)' }
          ],
          extraBuilder: (rec) => {
            rec.name = [rec.layer1, rec.layer2, rec.layer3].filter(Boolean).join(' / ');
          }
        });
      case 'exp-categories':
        return renderSimpleCrudPanel(box, {
          title: 'Expense Categories',
          collection: 'expenseCategories',
          fields: [
            { key: 'name', label: 'Category Name', required: true },
            { key: 'note', label: 'Note' }
          ]
        });
      case 'pay-methods':
        return renderSimpleCrudPanel(box, {
          title: 'Payment Methods',
          collection: 'paymentMethods',
          fields: [
            { key: 'name', label: 'Method Name (Cash, KBZ Pay, Bank, Credit)', required: true },
            { key: 'type', label: 'Account Type (cash / bank / wallet / credit)', defaultValue: 'cash' }
          ],
          extraBuilder: (rec) => {
            if (rec.active === undefined) rec.active = true;
          }
        });
      case 'tax-tiers':
        return renderSimpleCrudPanel(box, {
          title: 'Tax Tiers',
          collection: 'taxTiers',
          fields: [
            { key: 'name', label: 'Tax Tier Name', required: true },
            { key: 'rate', label: 'Rate (%)', type: 'number', step: '0.01', align: 'right', defaultValue: 0 }
          ]
        });
      case 'pay-terms':
        return renderSimpleCrudPanel(box, {
          title: 'Payment Terms',
          collection: 'paymentTerms',
          fields: [
            { key: 'name', label: 'Term Name (e.g. Net 30)', required: true },
            { key: 'days', label: 'Due Days', type: 'number', align: 'right', defaultValue: 0 }
          ]
        });
      case 'price-tiers':
        return renderSimpleCrudPanel(box, {
          title: 'Price Tiers',
          collection: 'priceTiers',
          fields: [
            { key: 'name', label: 'Tier Name (Retail, Wholesale, Dealer)', required: true },
            { key: 'discountPct', label: 'Discount (%)', type: 'number', step: '0.01', align: 'right', defaultValue: 0 }
          ]
        });
      case 'warehouses':
        return renderSimpleCrudPanel(box, {
          title: 'Warehouses / Branches',
          collection: 'warehouses',
          fields: [
            { key: 'name', label: 'Warehouse / Branch Name', required: true },
            { key: 'code', label: 'Branch Code' },
            { key: 'location', label: 'Location / Address' }
          ]
        });
      case 'promotions':
        return renderSimpleCrudPanel(box, {
          title: 'Promotions',
          collection: 'promotions',
          fields: [
            { key: 'name', label: 'Promotion Title', required: true },
            { key: 'discountPct', label: 'Discount (%)', type: 'number', step: '0.01', align: 'right', defaultValue: 0 },
            { key: 'note', label: 'Conditions / Note' }
          ]
        });
      case 'backup':
        return renderBackupPanel(box);
      case 'company':
      default:
        return renderCompanyPanel(box);
    }
  };

  renderTabBar();
  await renderActivePanel();
}

export const renderCompanySettings = createTabRenderer('company');
export const renderCategoriesSettings = createTabRenderer('categories');
export const renderExpenseCategories = createTabRenderer('exp-categories');
export const renderPaymentMethods = createTabRenderer('pay-methods');
export const renderTaxTiers = createTabRenderer('tax-tiers');
export const renderPaymentTerms = createTabRenderer('pay-terms');
export const renderPriceTiers = createTabRenderer('price-tiers');
export const renderWarehouses = createTabRenderer('warehouses');
export const renderPromotions = createTabRenderer('promotions');
export const renderBackupAudit = createTabRenderer('backup');
// === END OF settings.js ===
