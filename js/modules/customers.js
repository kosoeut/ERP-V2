import { DB } from '../core/db.js';
import { Utils } from '../core/utils.js';
import { ExcelTool } from '../core/excel.js';

export async function renderCustomers(container) {
  let query = '';
  let latestCustomers = [];

  container.innerHTML = `
    <div id="cus-kpis" class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4"></div>

    <div class="card p-3.5 mb-4 flex flex-wrap gap-3 justify-between items-center">
      <input id="cus-search" class="input-field text-xs py-1.5 w-64" placeholder="Search customer name, phone, email, address..." />
      <div class="flex flex-wrap gap-2">
        <button id="cus-exp-btn" class="btn-secondary text-xs"><i class="fa-solid fa-file-excel text-emerald-600"></i> Export</button>
        <label class="btn-secondary text-xs cursor-pointer"><i class="fa-solid fa-file-import text-blue-600"></i> Import<input type="file" id="cus-imp-file" accept=".xlsx,.csv" class="hidden" /></label>
        <button id="cus-add-btn" class="btn-primary text-xs"><i class="fa-solid fa-user-plus"></i> Add Customer</button>
      </div>
    </div>

    <div class="card overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-xs text-left">
          <thead class="bg-slate-50 border-b text-slate-500">
            <tr>
              <th class="p-2.5">Customer &amp; Address</th>
              <th class="p-2.5">Contact</th>
              <th class="p-2.5">Price Tier</th>
              <th class="p-2.5 text-right">Credit Limit</th>
              <th class="p-2.5 text-right">Current Due (A/R)</th>
              <th class="p-2.5 text-center">Actions</th>
            </tr>
          </thead>
          <tbody id="cus-tbody" class="divide-y"></tbody>
        </table>
      </div>
    </div>
  `;

  const openEditor = async (existing = null) => {
    const tiers = await DB.getAll('customerTiers').catch(() => []);
    const fallbackTiers = tiers.length ? tiers : await DB.getAll('priceTiers').catch(() => []);
    const tierOpts = `<option value="">Standard / Default</option>` +
      fallbackTiers.map(t => `<option value="${t.name}" ${existing?.priceTier === t.name ? 'selected' : ''}>${t.name}</option>`).join('');

    Utils.openModal(existing ? 'Edit Customer' : 'Add New Customer', `
      <form id="cus-form" class="space-y-3 text-xs">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div><label class="font-bold block mb-1">Customer Name *</label><input name="name" value="${existing?.name || ''}" class="input-field" required /></div>
          <div><label class="font-bold block mb-1">Phone</label><input name="phone" value="${existing?.phone || ''}" class="input-field" /></div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div><label class="font-bold block mb-1">Email</label><input name="email" type="email" value="${existing?.email || ''}" class="input-field" /></div>
          <div><label class="font-bold block mb-1">Price Tier</label><select name="priceTier" class="input-field">${tierOpts}</select></div>
        </div>
        <div>
          <label class="font-bold block mb-1">Credit Limit (0 = Unlimited)</label>
          <input name="creditLimit" type="number" min="0" step="any" value="${existing?.creditLimit ?? 0}" class="input-field" />
        </div>
        <div>
          <label class="font-bold block mb-1">Full Address (Paragraph)</label>
          <textarea name="address" rows="3" class="input-field" placeholder="No., Street, Township, City...">${existing?.address || ''}</textarea>
        </div>
        <div>
          <label class="font-bold block mb-1">Note / Remarks</label>
          <textarea name="note" rows="2" class="input-field" placeholder="Optional delivery or payment notes...">${existing?.note || ''}</textarea>
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" onclick="window.ERP.closeModal()" class="btn-secondary">Cancel</button>
          <button type="submit" class="btn-primary">Save Customer</button>
        </div>
      </form>
    `, 'md');

    document.getElementById('cus-form').onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const payload = {
        ...(existing || {}),
        name: String(fd.get('name') || '').trim(),
        phone: String(fd.get('phone') || '').trim(),
        email: String(fd.get('email') || '').trim(),
        priceTier: String(fd.get('priceTier') || '').trim(),
        creditLimit: Math.max(0, Number(fd.get('creditLimit') || 0)),
        address: String(fd.get('address') || '').trim(),
        note: String(fd.get('note') || '').trim()
      };
      await DB.save('customers', payload);
      Utils.closeModal();
      Utils.toast('Customer saved!');
      refresh();
    };
  };

  const refresh = async () => {
    const [customers, sales] = await Promise.all([DB.getAll('customers'), DB.getAll('sales')]);
    latestCustomers = customers;

    const dueByCus = {};
    sales.forEach(s => {
      const due = Math.max(0, Number(s.dueAmount || 0));
      if (!due) return;
      if (s.customerId) dueByCus[s.customerId] = (dueByCus[s.customerId] || 0) + due;
      if (s.customerName) dueByCus['name:' + s.customerName.toLowerCase()] = (dueByCus['name:' + s.customerName.toLowerCase()] || 0) + due;
    });

    const getDue = (c) => Number(dueByCus[c.id] || dueByCus['name:' + String(c.name || '').toLowerCase()] || 0);

    const totalDue = customers.reduce((s, c) => s + getDue(c), 0);
    const withDue = customers.filter(c => getDue(c) > 0).length;

    document.getElementById('cus-kpis').innerHTML = `
      <div class="kpi-card"><p class="text-[11px] text-slate-500 font-semibold">Total Customers</p><p class="text-lg font-extrabold text-slate-800 mt-0.5">${customers.length}</p></div>
      <div class="kpi-card"><p class="text-[11px] text-slate-500 font-semibold">Total A/R Receivable</p><p class="text-lg font-extrabold text-amber-600 mt-0.5">${Utils.formatMoney(totalDue)}</p></div>
      <div class="kpi-card"><p class="text-[11px] text-slate-500 font-semibold">Customers with Due</p><p class="text-lg font-extrabold text-rose-600 mt-0.5">${withDue}</p></div>
      <div class="kpi-card"><p class="text-[11px] text-slate-500 font-semibold">Total Sales Invoices</p><p class="text-lg font-extrabold text-blue-600 mt-0.5">${sales.length}</p></div>
    `;

    const q = query.trim().toLowerCase();
    const list = customers.filter(c => !q || [c.name, c.phone, c.email, c.address].join(' ').toLowerCase().includes(q));

    document.getElementById('cus-tbody').innerHTML = !list.length
      ? '<tr><td colspan="6" class="p-8 text-center text-slate-400">No customers found.</td></tr>'
      : list.map(c => {
          const due = getDue(c);
          const limit = Number(c.creditLimit || 0);
          const overLimit = limit > 0 && due > limit;
          return `
            <tr class="hover:bg-slate-50">
              <td class="p-2.5 max-w-xs"><div class="font-bold text-slate-800">${c.name}</div><div class="text-[11px] text-slate-500 whitespace-pre-line mt-0.5">${c.address || ''}</div></td>
              <td class="p-2.5"><div class="text-slate-700">${c.phone || '-'}</div><div class="text-[10px] text-slate-400">${c.email || ''}</div></td>
              <td class="p-2.5"><span class="badge bg-slate-100 text-slate-700">${c.priceTier || 'Standard'}</span></td>
              <td class="p-2.5 text-right font-semibold text-slate-700">${limit > 0 ? Utils.formatMoney(limit) : 'Unlimited'}</td>
              <td class="p-2.5 text-right font-bold ${overLimit ? 'text-rose-600' : due > 0 ? 'text-amber-600' : 'text-emerald-600'}">${Utils.formatMoney(due)}</td>
              <td class="p-2.5 text-center space-x-2 whitespace-nowrap">
                <button type="button" data-cus-edit="${c.id}" class="text-blue-600 hover:underline font-semibold">Edit</button>
                <button type="button" data-cus-del="${c.id}" class="text-rose-600 hover:underline font-semibold">Delete</button>
              </td>
            </tr>`;
        }).join('');

    document.querySelectorAll('[data-cus-edit]').forEach(btn => {
      btn.onclick = () => {
        const hit = customers.find(x => x.id === btn.dataset.cusEdit);
        if (hit) openEditor(hit);
      };
    });

    document.querySelectorAll('[data-cus-del]').forEach(btn => {
      btn.onclick = async () => {
        if (!confirm('Delete this customer?')) return;
        await DB.remove('customers', btn.dataset.cusDel);
        Utils.toast('Customer deleted');
        refresh();
      };
    });
  };

  document.getElementById('cus-search').oninput = (e) => { query = e.target.value; refresh(); };
  document.getElementById('cus-add-btn').onclick = () => openEditor(null);
  document.getElementById('cus-exp-btn').onclick = () => ExcelTool.exportJSON(latestCustomers, `Customers_${Utils.today()}.xlsx`, 'Customers');
  document.getElementById('cus-imp-file').onchange = (e) => ExcelTool.importFile(e.target.files[0], async (rows) => {
    for (const r of rows) {
      const name = String(r.Name || r.name || '').trim();
      if (!name) continue;
      await DB.save('customers', {
        name,
        phone: String(r.Phone || r.phone || '').trim(),
        email: String(r.Email || r.email || '').trim(),
        priceTier: String(r.PriceTier || r.priceTier || '').trim(),
        creditLimit: Math.max(0, Number(r.CreditLimit || r.creditLimit || 0)),
        address: String(r.Address || r.address || '').trim(),
        note: String(r.Note || r.note || '').trim()
      });
    }
    Utils.toast('Customers imported!');
    refresh();
  });

  await refresh();
}
// === END OF customers.js ===
