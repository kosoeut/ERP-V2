import { DB } from '../core/db.js';
import { BranchGuard } from '../core/branch-guard.js';
import { SerialEngine } from '../core/serial-engine.js';
import { CashbookEngine } from '../core/cashbook-engine.js';
import { Utils } from '../core/utils.js';

const canPnL = () => window.ERP?.canViewPnL ? window.ERP.canViewPnL() : false;
const canMargin = () => window.ERP?.canViewMargin ? window.ERP.canViewMargin() : false;

let trendChart = null;
let catChart = null;

function destroyCharts() {
  if (trendChart) { try { trendChart.destroy(); } catch (_) {} trendChart = null; }
  if (catChart) { try { catChart.destroy(); } catch (_) {} catChart = null; }
}

function getPeriodRange(period) {
  const today = Utils.today();
  if (period === 'today') return { from: today, to: today };
  if (period === 'month') return { from: today.slice(0, 8) + '01', to: today };
  if (period === 'last30') return { from: Utils.addDays(today, -30), to: today };
  if (period === 'year') return { from: today.slice(0, 5) + '01-01', to: today };
  return { from: '', to: '' };
}

function renderFallbackBars(el, labels, values, colorCls = 'bg-blue-600') {
  const max = Math.max(1, ...values.map(v => Math.abs(Number(v) || 0)));
  if (!labels.length) {
    el.innerHTML = '<div class="text-center text-slate-400 text-xs py-10">No data in selected period.</div>';
    return;
  }
  el.innerHTML = `<div class="space-y-2 py-2">${labels.map((lb, i) => {
    const val = Number(values[i] || 0);
    const pct = Math.min(100, Math.round((Math.abs(val) / max) * 100));
    return `
      <div class="text-xs">
        <div class="flex justify-between mb-0.5"><span class="font-semibold text-slate-700 truncate">${lb}</span><span class="font-bold text-slate-800">${Utils.formatMoney(val)}</span></div>
        <div class="w-full h-2 bg-slate-100 rounded-full overflow-hidden"><div class="h-full ${colorCls}" style="width:${pct}%"></div></div>
      </div>`;
  }).join('')}</div>`;
}

export async function renderDashboard(container) {
  destroyCharts();

  const [allSales, products, allWarehouses, expenses, deliveries, categories, cbData, serialAlerts] = await Promise.all([
    DB.getAll('sales'),
    DB.getAll('products'),
    DB.getAll('warehouses'),
    DB.getAll('expenses'),
    DB.getAll('deliveries'),
    DB.getAll('productCategories'),
    CashbookEngine.loadLedger().catch(() => ({ summary: { grandBalance: 0 } })),
    SerialEngine.getAlerts(30).catch(() => ({ expiringStock: [], expiredStock: [] }))
  ]);

  const warehouses = BranchGuard.filterWarehouses(allWarehouses);
  const branchSales = BranchGuard.filterRecords(allSales);

  container.innerHTML = `
    <div class="card p-3.5 mb-4 flex flex-wrap gap-3 justify-between items-center">
      <div class="flex flex-wrap gap-2.5 items-center">
        <div>
          <label class="text-[10px] font-bold uppercase text-slate-400 block">Period</label>
          <select id="db-period" class="input-field text-xs py-1.5 w-36">
            <option value="all">All Time</option>
            <option value="today">Today</option>
            <option value="month">This Month</option>
            <option value="last30">Last 30 Days</option>
            <option value="year">This Year</option>
          </select>
        </div>
        <div>
          <label class="text-[10px] font-bold uppercase text-slate-400 block">Location / Branch</label>
          <select id="db-wh" class="input-field text-xs py-1.5 w-44">
            <option value="">All Allowed Locations</option>
            ${warehouses.map(w => `<option value="${w.id}">${w.name} (${w.code || w.id})</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="flex flex-wrap gap-2">
        <button id="db-qa-so" class="btn-primary text-xs"><i class="fa-solid fa-plus"></i> New Sales</button>
        <button id="db-qa-cb" class="btn-secondary text-xs"><i class="fa-solid fa-book-open text-blue-600"></i> Cashbook</button>
        <button id="db-qa-sn" class="btn-secondary text-xs"><i class="fa-solid fa-barcode text-indigo-600"></i> Serials</button>
        <button id="db-qa-tg" class="btn-secondary text-xs"><i class="fa-solid fa-paper-plane text-sky-600"></i> Telegram</button>
      </div>
    </div>

    <div id="db-kpis" class="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 mb-4"></div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
      <div class="card p-4">
        <div class="flex justify-between items-center mb-2">
          <h3 class="text-xs font-bold text-slate-800"><i class="fa-solid fa-chart-column text-blue-600 mr-1.5"></i>Revenue &amp; Profit Trend</h3>
          <span class="text-[10px] text-slate-400">Monthly Summary</span>
        </div>
        <div id="db-trend-wrap" class="h-64 relative"><canvas id="db-trend-canvas"></canvas></div>
      </div>
      <div class="card p-4">
        <div class="flex justify-between items-center mb-2">
          <h3 class="text-xs font-bold text-slate-800"><i class="fa-solid fa-chart-pie text-indigo-600 mr-1.5"></i>Sales by Category</h3>
          <span class="text-[10px] text-slate-400">Top Categories</span>
        </div>
        <div id="db-cat-wrap" class="h-64 relative"><canvas id="db-cat-canvas"></canvas></div>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div class="card overflow-hidden lg:col-span-2">
        <div class="px-4 py-2.5 bg-slate-50 border-b flex justify-between items-center">
          <span class="text-xs font-bold text-slate-700"><i class="fa-solid fa-clock-rotate-left text-blue-600 mr-1.5"></i>Recent Sales Orders</span>
          <button id="db-go-sales" class="text-[11px] font-semibold text-blue-600 hover:underline">View All</button>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-xs text-left">
            <thead class="bg-slate-50/70 border-b text-slate-500">
              <tr><th class="p-2.5">Invoice</th><th class="p-2.5">Customer</th><th class="p-2.5">Delivery</th><th class="p-2.5">Payment</th><th class="p-2.5 text-right">Total</th></tr>
            </thead>
            <tbody id="db-recent-sales" class="divide-y"></tbody>
          </table>
        </div>
      </div>

      <div class="space-y-4">
        <div class="card overflow-hidden">
          <div class="px-4 py-2.5 bg-slate-50 border-b flex justify-between items-center">
            <span class="text-xs font-bold text-rose-700"><i class="fa-solid fa-triangle-exclamation mr-1.5"></i>Low Stock Alerts</span>
            <button id="db-go-stock" class="text-[11px] font-semibold text-blue-600 hover:underline">Stock List</button>
          </div>
          <div id="db-low-stock" class="divide-y text-xs max-h-52 overflow-y-auto"></div>
        </div>

        <div class="card overflow-hidden">
          <div class="px-4 py-2.5 bg-slate-50 border-b flex justify-between items-center">
            <span class="text-xs font-bold text-amber-700"><i class="fa-solid fa-hourglass-half mr-1.5"></i>Expiring / Expired Serials</span>
            <button id="db-go-sn" class="text-[11px] font-semibold text-blue-600 hover:underline">Open</button>
          </div>
          <div id="db-exp-serials" class="divide-y text-xs max-h-44 overflow-y-auto"></div>
        </div>
      </div>
    </div>
  `;

  const catNameOf = (prod) => {
    if (!prod) return 'General';
    const cId = prod.categoryId || prod.category;
    const hit = categories.find(c => c.id === cId || c.name === cId);
    return hit?.name || prod.categoryName || prod.category || 'General';
  };

  const draw = () => {
    const period = document.getElementById('db-period').value;
    const whId = document.getElementById('db-wh').value;
    const { from, to } = getPeriodRange(period);

    const sales = branchSales.filter(s => {
      if (from && (s.date || '') < from) return false;
      if (to && (s.date || '') > to) return false;
      if (whId) {
        const hasWh = s.warehouseId === whId || (s.items || []).some(i => i.warehouseId === whId);
        if (!hasWh) return false;
      }
      return true;
    });

    const periodExpenses = expenses.filter(ex => {
      if (from && (ex.date || '') < from) return false;
      if (to && (ex.date || '') > to) return false;
      return true;
    });

    const netRevenue = sales.reduce((a, s) => a + Number(s.grandTotal || 0), 0);
    const totalCogs = sales.reduce((a, s) => a + Number(s.fifoCogs || 0), 0);
    const totalExp = periodExpenses.reduce((a, e) => a + Number(e.amount || 0), 0);
    const grossProfit = netRevenue - totalCogs;
    const netProfit = grossProfit - totalExp;
    const totalDue = sales.reduce((a, s) => a + Math.max(0, Number(s.dueAmount || 0)), 0);
    const pendingDel = deliveries.filter(d => d.status !== 'Delivered' && d.status !== 'Failed').length;

    const lowStockItems = products.filter(p => {
      const stk = whId
        ? Number(p.stock?.[whId] || 0)
        : BranchGuard.getVisibleProductStock(p, allWarehouses);
      return stk <= Number(p.minStock || 5);
    });

    const expAll = [...(serialAlerts.expiredStock || []), ...(serialAlerts.expiringStock || [])];

    // 1. KPI Cards
    const kpiCards = [
      { label: 'Net Revenue', val: Utils.formatMoney(netRevenue), sub: `${sales.length} order(s)`, cls: 'text-blue-600', route: 'sales' },
      ...(canPnL() || canMargin()
        ? [{ label: 'FIFO Net Profit', val: Utils.formatMoney(netProfit), sub: `GP: ${Utils.formatMoney(grossProfit)}`, cls: netProfit >= 0 ? 'text-emerald-600' : 'text-rose-600', route: 'reports' }]
        : [{ label: 'Pending Deliveries', val: `${pendingDel}`, sub: 'Open waybills', cls: 'text-indigo-600', route: 'deliveries' }]),
      { label: 'Cash & Bank', val: Utils.formatMoney(cbData?.summary?.grandBalance || 0), sub: 'Cashbook total', cls: 'text-slate-800', route: 'cashbook' },
      { label: 'A/R Due', val: Utils.formatMoney(totalDue), sub: 'Unpaid invoices', cls: totalDue > 0 ? 'text-amber-600' : 'text-emerald-600', route: 'payments' },
      { label: 'Low Stock SKUs', val: `${lowStockItems.length}`, sub: 'At or below min', cls: lowStockItems.length > 0 ? 'text-rose-600' : 'text-emerald-600', route: 'stock-list' },
      { label: 'Expiry Alerts', val: `${expAll.length}`, sub: `${serialAlerts.expiredStock.length} exp / ${serialAlerts.expiringStock.length} soon`, cls: expAll.length > 0 ? 'text-amber-700' : 'text-emerald-600', route: 'serials' }
    ];

    const kpiBox = document.getElementById('db-kpis');
    kpiBox.innerHTML = kpiCards.map(k => `
      <button type="button" data-kpi-go="${k.route}" class="kpi-card text-left hover:border-blue-300 transition cursor-pointer">
        <p class="text-[11px] text-slate-500 font-semibold">${k.label}</p>
        <p class="text-lg font-extrabold ${k.cls} mt-0.5 truncate">${k.val}</p>
        <p class="text-[10px] text-slate-400 mt-0.5 truncate">${k.sub}</p>
      </button>`).join('');
    kpiBox.querySelectorAll('[data-kpi-go]').forEach(b => b.onclick = () => window.ERP.navigate(b.dataset.kpiGo));

    // 2. Charts Data
    const monthMap = {};
    sales.forEach(s => {
      const m = (s.date || Utils.today()).slice(0, 7);
      if (!monthMap[m]) monthMap[m] = { rev: 0, gp: 0 };
      const rev = Number(s.grandTotal || 0);
      monthMap[m].rev += rev;
      monthMap[m].gp += (rev - Number(s.fifoCogs || 0));
    });
    const mLabels = Object.keys(monthMap).sort();
    const mRev = mLabels.map(m => Math.round(monthMap[m].rev));
    const mGp = mLabels.map(m => Math.round(monthMap[m].gp));

    const catMap = {};
    sales.forEach(s => {
      (s.items || []).forEach(it => {
        const prod = products.find(p => p.id === it.productId);
        const cname = catNameOf(prod);
        const lineAmt = Math.max(0, (Number(it.qty || 0) * Number(it.price || 0)) - Number(it.discAmt || 0));
        catMap[cname] = (catMap[cname] || 0) + lineAmt;
      });
    });
    const catSorted = Object.entries(catMap).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const cLabels = catSorted.map(x => x[0]);
    const cVals = catSorted.map(x => Math.round(x[1]));

    destroyCharts();
    const trendWrap = document.getElementById('db-trend-wrap');
    const catWrap = document.getElementById('db-cat-wrap');

    if (typeof window.Chart !== 'undefined' && mLabels.length) {
      trendWrap.innerHTML = '<canvas id="db-trend-canvas"></canvas>';
      const datasets = [{ label: 'Revenue', data: mRev, backgroundColor: '#2563eb', borderRadius: 6 }];
      if (canMargin() || canPnL()) {
        datasets.push({ label: 'Gross Profit', data: mGp, backgroundColor: '#10b981', borderRadius: 6 });
      }
      trendChart = new window.Chart(document.getElementById('db-trend-canvas'), {
        type: 'bar',
        data: { labels: mLabels, datasets },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }
      });
    } else {
      renderFallbackBars(trendWrap, mLabels, mRev, 'bg-blue-600');
    }

    if (typeof window.Chart !== 'undefined' && cLabels.length) {
      catWrap.innerHTML = '<canvas id="db-cat-canvas"></canvas>';
      catChart = new window.Chart(document.getElementById('db-cat-canvas'), {
        type: 'bar',
        data: {
          labels: cLabels,
          datasets: [{ label: 'Sales', data: cVals, backgroundColor: ['#6366f1', '#3b82f6', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899'], borderRadius: 6 }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
      });
    } else {
      renderFallbackBars(catWrap, cLabels, cVals, 'bg-indigo-600');
    }

    // 3. Recent Sales Table
    const recent = sales.slice().reverse().slice(0, 8);
    document.getElementById('db-recent-sales').innerHTML = !recent.length
      ? '<tr><td colspan="5" class="p-6 text-center text-slate-400">No sales orders in this period.</td></tr>'
      : recent.map(s => `
          <tr class="hover:bg-slate-50 cursor-pointer" data-db-so="${s.id}">
            <td class="p-2.5"><div class="font-mono font-bold text-slate-800">${s.invoiceNo}</div><div class="text-[10px] text-slate-400">${s.date}</div></td>
            <td class="p-2.5 font-semibold">${s.customerName || '-'}</td>
            <td class="p-2.5"><span class="badge ${s.deliveryStatus === 'Delivered' ? 'bg-emerald-100 text-emerald-700' : s.deliveryStatus === 'Partial' ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-800'}">${s.deliveryStatus || 'Pending'}</span></td>
            <td class="p-2.5"><span class="badge ${Number(s.dueAmount) > 0 ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}">${s.paymentStatus || 'Paid'}</span></td>
            <td class="p-2.5 text-right font-bold text-blue-600">${Utils.formatMoney(s.grandTotal)}</td>
          </tr>`).join('');
    document.querySelectorAll('[data-db-so]').forEach(tr => tr.onclick = () => window.ERP.navigate('sales'));

    // 4. Low Stock Alerts
    document.getElementById('db-low-stock').innerHTML = !lowStockItems.length
      ? '<div class="p-4 text-center text-emerald-600 font-semibold">All stock levels look healthy.</div>'
      : lowStockItems.slice(0, 8).map(p => {
          const stk = whId ? Number(p.stock?.[whId] || 0) : BranchGuard.getVisibleProductStock(p, allWarehouses);
          return `<div class="px-3.5 py-2 flex justify-between items-center gap-2"><div class="truncate"><div class="font-semibold text-slate-800 truncate">${p.name}</div><div class="text-[10px] text-slate-400">${p.sku}</div></div><span class="badge bg-rose-100 text-rose-700 shrink-0">${stk} ${p.unit || ''}</span></div>`;
        }).join('');

    // 5. Expiring Serials
    document.getElementById('db-exp-serials').innerHTML = !expAll.length
      ? '<div class="p-4 text-center text-slate-400">No expiring or expired serials.</div>'
      : expAll.slice(0, 6).map(r => `
          <div class="px-3.5 py-2 flex justify-between items-center gap-2">
            <div class="truncate"><div class="font-mono font-bold text-slate-800">${r.serialNo}</div><div class="text-[10px] text-slate-400 truncate">${r.productName}</div></div>
            <span class="badge ${r.daysLeft < 0 ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-800'} shrink-0">${r.daysLeft < 0 ? 'Expired' : r.daysLeft + 'd left'}</span>
          </div>`).join('');
  };

  document.getElementById('db-period').onchange = draw;
  document.getElementById('db-wh').onchange = draw;
  document.getElementById('db-qa-so').onclick = () => window.ERP.navigate('sales');
  document.getElementById('db-qa-cb').onclick = () => window.ERP.navigate('cashbook');
  document.getElementById('db-qa-sn').onclick = () => window.ERP.navigate('serials');
  document.getElementById('db-qa-tg').onclick = () => window.ERP.openTelegramConfig();
  document.getElementById('db-go-sales').onclick = () => window.ERP.navigate('sales');
  document.getElementById('db-go-stock').onclick = () => window.ERP.navigate('stock-list');
  document.getElementById('db-go-sn').onclick = () => window.ERP.navigate('serials');

  draw();
}
// === END OF dashboard.js ===
