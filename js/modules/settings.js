import { DB } from '../core/db.js';
import { Utils } from '../core/utils.js';
import { Audit } from '../core/audit.js';

const TABS = [
  { id: 'company', label: 'Company & Currencies' },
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

function createTabRenderer(tabKey) {
  return async function (container) {
    return renderSettings(container, tabKey);
  };
}

export async function renderSettings(container, initialTab = 'company') {
  let activeTab = TABS.some(t => t.id === initialTab) ? initialTab : 'company';

  container.innerHTML = `
    <div class="card p-3 mb-4 overflow-x-auto">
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
    const currencies = Array.isArray(s.currencies) && s.currencies.length
      ? s.currencies
      : [
          { code: 'MMK', rate: 1 },
          { code: 'USD', rate: 4500 },
          { code: 'THB', rate: 130 }
        ];

    box.innerHTML = `
      <div class="card p-4 max-w-3xl">
        <h3 class="text-sm font-bold text-slate-800 mb-3"><i class="fa-solid fa-building text-blue-600 mr-1.5"></i>Company Profile &amp; Currencies</h3>
        <form id="set-comp-form" class="space-y-3 text-xs">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div><label class="font-bold block mb-1">Company Name</label><input name="companyName" value="${s.companyName || 'SmartBiz ERP'}" class="input-field" required /></div>
            <div><label class="font-bold block mb-1">Phone / Contact</label><input name="phone" value="${s.phone || ''}" class="input-field" /></div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div><label class="font-bold block mb-1">Address</label><input name="address" value="${s.address || ''}" class="input-field" /></div>
            <div><label class="font-bold block mb-1">Logo URL (Optional)</label><input name="logoUrl" value="${s.logoUrl || ''}" class="input-field" placeholder="https://..." /></div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div><label class="font-bold block mb-1">Base Currency</label><input name="baseCurrency" value="${s.baseCurrency || 'MMK'}" class="input-field" /></div>
            <div><label class="font-bold block mb-1">Currencies JSON (code, rate)</label><input name="currenciesJson" value='${JSON.stringify(currencies)}' class="input-field font-mono" /></div>
          </div>
          <div class="flex justify-end pt-2">
            <button type="submit" class="btn-primary">Save Company Settings</button>
          </div>
        </form>
      </div>
    `;

    document.getElementById('set-comp-form').onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      let parsedCur = currencies;
      try {
        const raw = JSON.parse(String(fd.get('currenciesJson') || '[]'));
        if (Array.isArray(raw) && raw.length) parsedCur = raw;
      } catch (_) {}

      await DB.save('settings', {
        ...s,
        id: s.id || 'company_main',
        companyName: String(fd.get('companyName') || '').trim() || 'SmartBiz ERP',
        phone: String(fd.get('phone') || '').trim(),
        address: String(fd.get('address') || '').trim(),
        logoUrl: String(fd.get('logoUrl') || '').trim(),
        baseCurrency: String(fd.get('baseCurrency') || 'MMK').trim() || 'MMK',
        currencies: parsedCur
      });
      if (window.ERP?.refreshHeader) await window.ERP.refreshHeader();
      Utils.toast('Company settings saved!');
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
      <div class="card p-4 mb-4 flex flex-wrap justify-between items-center gap-3">
        <div>
          <h3 class="text-sm font-bold text-slate-800"><i class="fa-solid fa-database text-blue-600 mr-1.5"></i>Local Cache &amp; Sync Controls</h3>
          <p class="text-xs text-slate-500">Force sync latest records or clear local cache to reload fresh data.</p>
        </div>
        <div class="flex gap-2">
          <button type="button" id="set-force-sync" class="btn-primary text-xs">Force Sync All</button>
          <button type="button" id="set-clear-cache" class="btn-secondary text-xs">Clear Local Cache</button>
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
