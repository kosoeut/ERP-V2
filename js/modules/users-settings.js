import { DB } from '../core/db.js';
import { Auth } from '../core/auth.js';
import { Utils } from '../core/utils.js';

const ALL_PERMS = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'reports', label: 'Reports' },
  { id: 'sales', label: 'Sales & Returns' },
  { id: 'quotations', label: 'Quotations' },
  { id: 'deliveries', label: 'Deliveries' },
  { id: 'customers', label: 'Customers' },
  { id: 'purchases', label: 'Purchases & Returns' },
  { id: 'suppliers', label: 'Suppliers' },
  { id: 'inventory', label: 'Inventory & Serials' },
  { id: 'bom', label: 'BOM' },
  { id: 'consignment', label: 'Consignment' },
  { id: 'accounts', label: 'Cashbook, A/R-A/P & Expenses' },
  { id: 'settings', label: 'Settings & Admin' }
];

export async function renderUsersSettings(container) {
  container.innerHTML = `
    <div class="card p-4 mb-4 flex flex-wrap justify-between items-center gap-3">
      <div>
        <h2 class="text-sm font-bold text-slate-800"><i class="fa-solid fa-user-shield text-blue-600 mr-1.5"></i>Users, Branch Access &amp; Rights</h2>
        <p class="text-xs text-slate-500">Manage employee roles, module permissions, allowed branch/warehouse access, and Firebase login accounts.</p>
      </div>
      <button id="usr-add-btn" class="btn-primary text-xs"><i class="fa-solid fa-user-plus"></i> Add Employee / User</button>
    </div>

    <div class="card overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-xs text-left">
          <thead class="bg-slate-50 border-b text-slate-500">
            <tr>
              <th class="p-2.5">Name / Email</th>
              <th class="p-2.5">Role / Tier</th>
              <th class="p-2.5">Branch Access</th>
              <th class="p-2.5">Permissions &amp; Flags</th>
              <th class="p-2.5">Status</th>
              <th class="p-2.5 text-center">Actions</th>
            </tr>
          </thead>
          <tbody id="usr-tbody" class="divide-y"></tbody>
        </table>
      </div>
    </div>
  `;

  const warehouses = await DB.getAll('warehouses');

  const openEmpModal = (emp = null) => {
    const perms = emp?.permissions || ['dashboard', 'sales', 'customers'];
    const isAllPerm = perms.includes('all');
    const allowedWh = emp?.allowedWarehouses || ['all'];
    const isAllWh = allowedWh.includes('all') || allowedWh.length === 0;

    Utils.openModal(emp ? 'Edit Employee Access' : 'Add Employee & Login Account', `
      <form id="usr-form" class="space-y-3 text-xs">
        <div class="grid grid-cols-2 gap-2.5">
          <div><label class="font-bold block mb-1">Full Name</label><input name="name" value="${emp?.name || ''}" class="input-field" required /></div>
          <div><label class="font-bold block mb-1">Email (Login ID)</label><input name="email" type="email" value="${emp?.email || ''}" class="input-field" required /></div>
        </div>
        <div class="grid grid-cols-2 gap-2.5">
          <div><label class="font-bold block mb-1">Role / Tier</label>
            <select name="tier" class="input-field">
              ${['Owner / Admin', 'Manager', 'Sales / Cashier', 'Warehouse Staff', 'Accountant'].map(r => `<option value="${r}" ${emp?.tier === r ? 'selected' : ''}>${r}</option>`).join('')}
            </select>
          </div>
          <div><label class="font-bold block mb-1">Initial Password ${emp ? '(leave blank to keep)' : '(for new login)'}</label><input name="password" type="password" class="input-field" placeholder="Min 6 chars" /></div>
        </div>

        <div class="border rounded-lg p-2.5 bg-slate-50">
          <div class="flex justify-between items-center mb-1.5">
            <span class="font-bold text-slate-700">Allowed Warehouses / Branches</span>
            <label class="inline-flex items-center gap-1.5 font-semibold text-blue-700">
              <input id="usr-wh-all" type="checkbox" ${isAllWh ? 'checked' : ''} /> All Branches
            </label>
          </div>
          <div id="usr-wh-list" class="grid grid-cols-2 sm:grid-cols-3 gap-1.5 ${isAllWh ? 'opacity-50' : ''}">
            ${warehouses.map(w => `
              <label class="inline-flex items-center gap-1.5 bg-white border rounded px-2 py-1">
                <input type="checkbox" name="wh" value="${w.id}" ${!isAllWh && allowedWh.includes(String(w.id)) ? 'checked' : ''} ${isAllWh ? 'disabled' : ''} />
                <span class="truncate">${w.name}</span>
              </label>
            `).join('')}
          </div>
        </div>

        <div class="border rounded-lg p-2.5 bg-slate-50">
          <div class="flex justify-between items-center mb-1.5">
            <span class="font-bold text-slate-700">Module Permissions</span>
            <label class="inline-flex items-center gap-1.5 font-semibold text-blue-700">
              <input id="usr-perm-all" type="checkbox" ${isAllPerm ? 'checked' : ''} /> Full Access (All)
            </label>
          </div>
          <div id="usr-perm-list" class="grid grid-cols-2 sm:grid-cols-3 gap-1.5 ${isAllPerm ? 'opacity-50' : ''}">
            ${ALL_PERMS.map(p => `
              <label class="inline-flex items-center gap-1.5 bg-white border rounded px-2 py-1">
                <input type="checkbox" name="perm" value="${p.id}" ${!isAllPerm && perms.includes(p.id) ? 'checked' : ''} ${isAllPerm ? 'disabled' : ''} />
                <span class="truncate">${p.label}</span>
              </label>
            `).join('')}
          </div>
        </div>

        <div class="flex flex-wrap gap-4 pt-1">
          <label class="inline-flex items-center gap-1.5"><input type="checkbox" name="canEditDelete" ${emp?.canEditDelete !== false ? 'checked' : ''} /> Can Edit / Delete</label>
          <label class="inline-flex items-center gap-1.5"><input type="checkbox" name="viewCostPrice" ${emp?.viewCostPrice ? 'checked' : ''} /> View Cost Price</label>
          <label class="inline-flex items-center gap-1.5"><input type="checkbox" name="viewGPMargin" ${emp?.viewGPMargin ? 'checked' : ''} /> View GP Margin</label>
          <label class="inline-flex items-center gap-1.5"><input type="checkbox" name="viewPnL" ${emp?.viewPnL ? 'checked' : ''} /> View P&amp;L</label>
          <label class="inline-flex items-center gap-1.5"><input type="checkbox" name="active" ${emp?.active !== false ? 'checked' : ''} /> Active Account</label>
        </div>

        <div class="flex justify-end gap-2 pt-2">
          <button type="button" onclick="window.ERP.closeModal()" class="btn-secondary">Cancel</button>
          <button type="submit" class="btn-primary">Save User</button>
        </div>
      </form>
    `, 'lg');

    const whAllBox = document.getElementById('usr-wh-all');
    const whListBox = document.getElementById('usr-wh-list');
    whAllBox.onchange = () => {
      const dis = whAllBox.checked;
      whListBox.classList.toggle('opacity-50', dis);
      whListBox.querySelectorAll('input[name="wh"]').forEach(cb => { cb.disabled = dis; });
    };

    const permAllBox = document.getElementById('usr-perm-all');
    const permListBox = document.getElementById('usr-perm-list');
    permAllBox.onchange = () => {
      const dis = permAllBox.checked;
      permListBox.classList.toggle('opacity-50', dis);
      permListBox.querySelectorAll('input[name="perm"]').forEach(cb => { cb.disabled = dis; });
    };

    document.getElementById('usr-form').onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const email = String(fd.get('email') || '').trim();
      const pw = String(fd.get('password') || '');

      const selectedPerms = permAllBox.checked
        ? ['all']
        : [...e.target.querySelectorAll('input[name="perm"]:checked')].map(x => x.value);

      const selectedWh = whAllBox.checked
        ? ['all']
        : [...e.target.querySelectorAll('input[name="wh"]:checked')].map(x => x.value);

      if (!emp && pw && pw.length >= 6 && Auth.provisionUser) {
        try {
          await Auth.provisionUser(email, pw);
          Utils.toast('Firebase login account provisioned!');
        } catch (err) {
          Utils.toast('Auth note: ' + err.message, 'info');
        }
      }

      await DB.save('employees', {
        ...(emp || {}),
        name: String(fd.get('name') || '').trim(),
        email,
        tier: String(fd.get('tier') || 'Manager'),
        permissions: selectedPerms.length ? selectedPerms : ['dashboard'],
        allowedWarehouses: selectedWh.length ? selectedWh : ['all'],
        canEditDelete: fd.get('canEditDelete') === 'on',
        viewCostPrice: fd.get('viewCostPrice') === 'on',
        viewGPMargin: fd.get('viewGPMargin') === 'on',
        viewPnL: fd.get('viewPnL') === 'on',
        active: fd.get('active') === 'on'
      });

      Utils.closeModal();
      Utils.toast('Employee profile saved!');
      refresh();
    };
  };

  const refresh = async () => {
    const emps = await DB.getAll('employees');
    document.getElementById('usr-tbody').innerHTML = !emps.length
      ? '<tr><td colspan="6" class="p-8 text-center text-slate-400">No employee profiles saved yet. You are signed in with default Admin access.</td></tr>'
      : emps.map(e => {
          const isAllWh = !Array.isArray(e.allowedWarehouses) || e.allowedWarehouses.includes('all') || !e.allowedWarehouses.length;
          const whLabel = isAllWh
            ? 'All Branches'
            : e.allowedWarehouses.map(id => warehouses.find(w => w.id === id)?.name || id).join(', ');
          const permLabel = (e.permissions || []).includes('all') ? 'ALL ACCESS' : (e.permissions || []).join(', ');
          return `
            <tr class="hover:bg-slate-50">
              <td class="p-2.5"><div class="font-bold text-slate-800">${e.name || '-'}</div><div class="text-[10px] text-slate-400">${e.email || '-'}</div></td>
              <td class="p-2.5"><span class="badge bg-blue-50 text-blue-700">${e.tier || 'Staff'}</span></td>
              <td class="p-2.5 text-slate-700">${whLabel}</td>
              <td class="p-2.5"><div class="text-[11px] text-slate-700 truncate max-w-xs">${permLabel}</div></td>
              <td class="p-2.5"><span class="badge ${e.active !== false ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}">${e.active !== false ? 'Active' : 'Disabled'}</span></td>
              <td class="p-2.5 text-center space-x-2">
                <button type="button" data-usr-edit="${e.id}" class="text-blue-600 hover:underline font-semibold">Edit</button>
                <button type="button" data-usr-del="${e.id}" class="text-rose-600 hover:underline font-semibold">Delete</button>
              </td>
            </tr>`;
        }).join('');

    document.querySelectorAll('[data-usr-edit]').forEach(btn => {
      btn.onclick = () => {
        const hit = emps.find(x => x.id === btn.dataset.usrEdit);
        if (hit) openEmpModal(hit);
      };
    });

    document.querySelectorAll('[data-usr-del]').forEach(btn => {
      btn.onclick = async () => {
        if (!confirm('Remove this employee profile?')) return;
        await DB.remove('employees', btn.dataset.usrDel);
        Utils.toast('Employee profile removed');
        refresh();
      };
    });
  };

  document.getElementById('usr-add-btn').onclick = () => openEmpModal(null);

  await refresh();
}
// === END OF users-settings.js ===
