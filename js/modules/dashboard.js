import { DB } from '../core/db.js';
import { Utils } from '../core/utils.js';
import { BranchGuard } from '../core/branch-guard.js';
import { CashbookEngine } from '../core/cashbook-engine.js';
import { SerialEngine } from '../core/serial-engine.js';

const canPnL = () => window.ERP?.canViewPnL ? window.ERP.canViewPnL() : false;
const canMargin = () => window.ERP?.canViewMargin ? window.ERP.canViewMargin() : false;

let biCharts = {};
function destroyCharts() {
  Object.values(biCharts).forEach(ch => { try { ch?.destroy(); } catch (_) {} });
  biCharts = {};
}

function getFiscalRange(fyStartYear, quarter) {
  const y = Number(fyStartYear);
  const ranges = {
    ALL: [`${y}-04-01`, `${y + 1}-03-31`],
    Q1: [`${y}-04-01`, `${y}-06-30`],
    Q2: [`${y}-07-01`, `${y}-09-30`],
    Q3: [`${y}-10-01`, `${y}-12-31`],
    Q4: [`${y + 1}-01-01`, `${y + 1}-03-31`]
  };
  return ranges[quarter] || ranges.ALL;
}

export async function renderDashboard(container) {
  destroyCharts();
  const [
    rawSales, products, rawWarehouses, categories, employees,
    deliveries, expenses, returns, consignments, cashData, serialAlerts
  ] = await Promise.all([
    DB.getAll('sales'), DB.getAll('products'), DB.getAll('warehouses'),
    DB.getAll('productCategories'), DB.getAll('employees'), DB.getAll('deliveries'),
    DB.getAll('expenses'), DB.getAll('returns'), DB.getAll('consignments'),
    CashbookEngine.loadLedger().catch(() => ({ summary: { grandBalance: 0 } })),
    SerialEngine.getAlerts(30).catch(() => ({ expiredStock: [], expiringStock: [] }))
  ]);

  const warehouses = BranchGuard.filterWarehouses ? BranchGuard.filterWarehouses(rawWarehouses) : rawWarehouses;
  const sales = BranchGuard.filterRecords ? BranchGuard.filterRecords(rawSales) : rawSales;
  const cashBalance = Number(cashData?.summary?.grandBalance || 0);
  const expiryAlertCount = (serialAlerts?.expiredStock?.length || 0) + (serialAlerts?.expiringStock?.length || 0);

  const l1Cats = categories.filter(c => c.level === 1);
  const now = new Date();
  const defaultFY = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;

  const biState = {
    period: 'ALL', start: `${now.getFullYear()}-01-01`, end: Utils.today(),
    warehouseId: '', catL1: '', employeeId: '', paymentMethod: '',
    month: '', payStatus: '', productId: '', customerId: ''
  };

  container.innerHTML = `
    <div class="card p-3.5 mb-3 space-y-2.5">
      <div class="flex flex-wrap gap-2 items-end justify-between">
        <div class="flex flex-wrap gap-2 items-end">
          <div><label class="text-[10px] font-bold uppercase text-slate-400 block">Period</label>
            <select id="bi-per" class="input-field text-xs w-36">
              <option value="ALL">All Time</option>
              <option value="30">Last 30 Days</option>
              <option value="90">Last 90 Days</option>
              <option value="FY_${defaultFY}">FY ${defaultFY}-${defaultFY + 1}</option>
              <option value="CUSTOM">Custom Range</option>
            </select>
          </div>
          <div id="bi-cust-dates" class="hidden flex gap-1.5">
            <div><label class="text-[10px] font-bold uppercase text-slate-400 block">Start</label><input id="bi-st" type="date" class="input-field text-xs w-32" value="${biState.start}"></div>
            <div><label class="text-[10px] font-bold uppercase text-slate-400 block">End</label><input id="bi-en" type="date" class="input-field text-xs w-32" value="${biState.end}"></div>
          </div>
          <div><label class="text-[10px] font-bold uppercase text-slate-400 block">Location / Branch</label>
            <select id="bi-wh" class="input-field text-xs w-36"><option value="">All Allowed Locations</option>${warehouses.map(w => `<option value="${w.id}">${w.name}</option>`).join('')}</select>
          </div>
          <div><label class="text-[10px] font-bold uppercase text-slate-400 block">Category (L1)</label>
            <select id="bi-cat" class="input-field text-xs w-36"><option value="">All Categories</option>${l1Cats.map(c => `<option value="${c.id}">${c.name}</option>`).join('')}</select>
          </div>
          <div><label class="text-[10px] font-bold uppercase text-slate-400 block">Staff</label>
            <select id="bi-emp" class="input-field text-xs w-32"><option value="">All Staff</option>${employees.map(e => `<option value="${e.id}">${e.name}</option>`).join('')}</select>
          </div>
        </div>
        <div class="flex flex-wrap gap-1.5">
          <button id="bi-reset" class="btn-secondary text-xs py-1.5"><i class="fa-solid fa-rotate-left"></i> Reset</button>
          <button onclick="window.ERP.navigate('sales')" class="btn-primary text-xs py-1.5"><i class="fa-solid fa-plus"></i> New Sales</button>
          <button onclick="window.ERP.navigate('cashbook')" class="btn-secondary text-xs py-1.5"><i class="fa-solid fa-book-open text-blue-600"></i> Cashbook</button>
          <button onclick="window.ERP.navigate('serials')" class="btn-secondary text-xs py-1.5"><i class="fa-solid fa-barcode text-indigo-600"></i> Serials</button>
          <button onclick="window.ERP.navigate('telegram')" class="btn-secondary text-xs py-1.5"><i class="fa-solid fa-paper-plane text-sky-600"></i> Telegram</button>
        </div>
      </div>

      <div id="bi-chips" class="flex flex-wrap gap-1.5 items-center text-[11px]"></div>
    </div>

    <div id="bi-kpis" class="grid grid-cols-2 md:grid-cols-4 gap-2.5 mb-4"></div>

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
      <div class="card p-4 lg:col-span-2">
        <div class="flex justify-between items-center mb-2">
          <h3 class="font-bold text-sm">Revenue &amp; Profit Trend <span class="text-[11px] font-normal text-slate-400">(Click bar to filter month)</span></h3>
          <span class="badge bg-blue-50 text-blue-700">${Utils.activeCurrency?.code || 'MMK'}</span>
        </div>
        <div class="h-60"><canvas id="bi-ch-trend"></canvas></div>
      </div>
      <div class="card p-4">
        <h3 class="font-bold text-sm mb-2">Payment Methods <span class="text-[11px] font-normal text-slate-400">(Click slice)</span></h3>
        <div class="h-60"><canvas id="bi-ch-pay"></canvas></div>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
      <div class="card p-4">
        <h3 class="font-bold text-sm mb-2">Sales by Category <span class="text-[11px] font-normal text-slate-400">(Click bar to drill down)</span></h3>
        <div class="h-52"><canvas id="bi-ch-cat"></canvas></div>
      </div>
      <div class="card p-4">
        <h3 class="font-bold text-sm mb-2">Sales by Location / Warehouse <span class="text-[11px] font-normal text-slate-400">(Click bar)</span></h3>
        <div class="h-52"><canvas id="bi-ch-wh"></canvas></div>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div class="card p-4">
        <h3 class="font-bold text-sm mb-2.5">Top Products <span class="text-[10px] font-normal text-slate-400">(Click to filter)</span></h3>
        <div id="bi-top-prod" class="space-y-1.5 text-xs max-h-60 overflow-y-auto"></div>
      </div>
      <div class="card p-4">
        <h3 class="font-bold text-sm mb-2.5">Top Customers <span class="text-[10px] font-normal text-slate-400">(Click to filter)</span></h3>
        <div id="bi-top-cust" class="space-y-1.5 text-xs max-h-60 overflow-y-auto"></div>
      </div>
      <div class="card p-4">
        <h3 class="font-bold text-sm mb-2.5">Filtered Live Orders (<span id="bi-ord-cnt">0</span>)</h3>
        <div id="bi-live-ord" class="space-y-1.5 text-xs max-h-60 overflow-y-auto"></div>
      </div>
    </div>
  `;

  const prodMap = new Map(products.map(p => [p.id, p]));
  const catMap = new Map(categories.map(c => [c.id, c]));

  const toggleCross = (key, val) => {
    biState[key] = biState[key] === val ? '' : val;
    renderBI();
  };

  const renderBI = () => {
    let start = '', end = '';
    if (biState.period === '30' || biState.period === '90') {
      start = Utils.addDays(Utils.today(), -Number(biState.period));
      end = Utils.today();
    } else if (biState.period.startsWith('FY_')) {
      [start, end] = getFiscalRange(biState.period.slice(3), 'ALL');
    } else if (biState.period === 'CUSTOM') {
      start = biState.start; end = biState.end;
    }

    const fSales = sales.filter(s => {
      if (start && (s.date < start || s.date > end)) return false;
      if (biState.month && !(s.date || '').startsWith(biState.month)) return false;
      if (biState.warehouseId && s.warehouseId !== biState.warehouseId && !(s.items || []).some(i => i.warehouseId === biState.warehouseId)) return false;
      if (biState.employeeId && s.employeeId !== biState.employeeId) return false;
      if (biState.paymentMethod && s.paymentMethod !== biState.paymentMethod) return false;
      if (biState.payStatus === 'DUE' && Number(s.dueAmount || 0) <= 0) return false;
      if (biState.payStatus === 'PAID' && Number(s.dueAmount || 0) > 0) return false;
      if (biState.customerId && s.customerId !== biState.customerId) return false;
      if (biState.productId && !(s.items || []).some(i => i.productId === biState.productId)) return false;
      if (biState.catL1 && !(s.items || []).some(i => prodMap.get(i.productId)?.catL1 === biState.catL1)) return false;
      return true;
    });

    const fExp = expenses.filter(e => (!start || (e.date >= start && e.date <= end)) && (!biState.month || (e.date || '').startsWith(biState.month)));
    const fRet = returns.filter(r => r.type === 'SALE_RETURN' && (!start || (r.date >= start && r.date <= end)) && (!biState.month || (r.date || '').startsWith(biState.month)));

    const chips = [];
    if (biState.month) chips.push({ k: 'month', lbl: `Month: ${biState.month}` });
    if (biState.paymentMethod) chips.push({ k: 'paymentMethod', lbl: `Payment: ${biState.paymentMethod}` });
    if (biState.payStatus) chips.push({ k: 'payStatus', lbl: `Status: ${biState.payStatus}` });
    if (biState.productId) chips.push({ k: 'productId', lbl: `Product: ${prodMap.get(biState.productId)?.name || biState.productId}` });
    if (biState.customerId) chips.push({ k: 'customerId', lbl: `Customer Selected` });
    if (biState.catL1) chips.push({ k: 'catL1', lbl: `Category: ${catMap.get(biState.catL1)?.name || ''}` });
    if (biState.warehouseId) chips.push({ k: 'warehouseId', lbl: `Location: ${warehouses.find(w => w.id === biState.warehouseId)?.name || ''}` });

    document.getElementById('bi-chips').innerHTML = chips.length
      ? `<span class="text-slate-400 font-semibold">Active Cross-Filters:</span>` + chips.map(c => `<button data-rm-chip="${c.k}" class="badge bg-blue-600 text-white hover:bg-blue-700 gap-1">${c.lbl} <i class="fa-solid fa-xmark"></i></button>`).join('')
      : `<span class="text-slate-400"><i class="fa-solid fa-wand-magic-sparkles text-blue-500 mr-1"></i>Tip: Click any KPI card, chart bar/slice, or top product/customer below to cross-filter instantly.</span>`;
    document.querySelectorAll('[data-rm-chip]').forEach(b => b.onclick = () => {
      biState[b.dataset.rmChip] = '';
      if (b.dataset.rmChip === 'warehouseId') document.getElementById('bi-wh').value = '';
      if (b.dataset.rmChip === 'catL1') document.getElementById('bi-cat').value = '';
      renderBI();
    });

    const grossRev = fSales.reduce((a, s) => a + Number(s.grandTotal || 0), 0);
    const retVal = fRet.reduce((a, r) => a + Number(r.totalAmount || 0), 0);
    const netRev = grossRev - retVal;
    const fifoCogs = fSales.reduce((a, s) => a + Number(s.fifoCogs ?? (s.items || []).reduce((x, i) => x + (Number(i.cost || 0) * Number(i.qty || 0)), 0)), 0);
    const gp = netRev - fifoCogs;
    const opExp = fExp.reduce((a, e) => a + Number(e.amount || 0), 0);
    const netProfit = gp - opExp;
    const arDue = fSales.reduce((a, s) => a + Number(s.dueAmount || 0), 0);
    const openDels = deliveries.filter(d => d.status !== 'Delivered' && d.status !== 'Failed').length;
    const lowStockCnt = products.filter(p => warehouses.reduce((a, w) => a + Number(p.stock?.[w.id] || 0), 0) <= Number(p.minStock || 5)).length;
    const openCons = consignments.filter(c => c.status !== 'Closed').length;

    document.getElementById('bi-kpis').innerHTML = `
      <div id="kpi-paid" class="kpi-card interactive ${biState.payStatus === 'PAID' ? 'active-filter' : ''}">
        <p class="text-[11px] text-slate-500 font-semibold">Net Revenue</p>
        <p class="text-lg font-extrabold text-blue-600 mt-0.5">${Utils.formatMoney(netRev)}</p>
        <p class="text-[10px] text-slate-400">${fSales.length} orders • Click Paid</p>
      </div>
      ${canPnL() ? `
        <div class="kpi-card">
          <p class="text-[11px] text-slate-500 font-semibold">FIFO Net Profit</p>
          <p class="text-lg font-extrabold ${netProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'} mt-0.5">${Utils.formatMoney(netProfit)}</p>
          <p class="text-[10px] text-slate-400">GP: ${Utils.formatMoney(gp)}</p>
        </div>` : `
        <div class="kpi-card">
          <p class="text-[11px] text-slate-500 font-semibold">Avg Order Value</p>
          <p class="text-lg font-extrabold text-emerald-600 mt-0.5">${Utils.formatMoney(fSales.length ? netRev / fSales.length : 0)}</p>
          <p class="text-[10px] text-slate-400">Per Invoice</p>
        </div>`}
      <div onclick="window.ERP.navigate('cashbook')" class="kpi-card interactive">
        <p class="text-[11px] text-slate-500 font-semibold">Cash &amp; Bank Balance</p>
        <p class="text-lg font-extrabold ${cashBalance >= 0 ? 'text-emerald-600' : 'text-rose-600'} mt-0.5">${Utils.formatMoney(cashBalance)}</p>
        <p class="text-[10px] text-slate-400">Open Cashbook →</p>
      </div>
      <div id="kpi-due" class="kpi-card interactive ${biState.payStatus === 'DUE' ? 'active-filter' : ''}">
        <p class="text-[11px] text-slate-500 font-semibold">A/R Balance Due</p>
        <p class="text-lg font-extrabold text-amber-600 mt-0.5">${Utils.formatMoney(arDue)}</p>
        <p class="text-[10px] text-slate-400">Click to filter Due</p>
      </div>
      <div onclick="window.ERP.navigate('deliveries')" class="kpi-card interactive">
        <p class="text-[11px] text-slate-500 font-semibold">Active Deliveries</p>
        <p class="text-lg font-extrabold text-indigo-600 mt-0.5">${openDels}</p>
        <p class="text-[10px] text-slate-400">In pipeline →</p>
      </div>
      <div onclick="window.ERP.navigate('stock-list')" class="kpi-card interactive">
        <p class="text-[11px] text-slate-500 font-semibold">Low Stock SKUs</p>
        <p class="text-lg font-extrabold text-rose-600 mt-0.5">${lowStockCnt}</p>
        <p class="text-[10px] text-slate-400">Needs restock →</p>
      </div>
      <div onclick="window.ERP.navigate('serials')" class="kpi-card interactive">
        <p class="text-[11px] text-slate-500 font-semibold">Expiry Alerts (&le;30d)</p>
        <p class="text-lg font-extrabold ${expiryAlertCount > 0 ? 'text-amber-600' : 'text-emerald-600'} mt-0.5">${expiryAlertCount}</p>
        <p class="text-[10px] text-slate-400">Serials &amp; Warranty →</p>
      </div>
      <div onclick="window.ERP.navigate('consign-out')" class="kpi-card interactive">
        <p class="text-[11px] text-slate-500 font-semibold">Open Consignments</p>
        <p class="text-lg font-extrabold text-purple-600 mt-0.5">${openCons}</p>
        <p class="text-[10px] text-slate-400">Active batches →</p>
      </div>
    `;
    document.getElementById('kpi-paid').onclick = () => toggleCross('payStatus', 'PAID');
    document.getElementById('kpi-due').onclick = () => toggleCross('payStatus', 'DUE');

    if (window.Chart) {
      const rate = Number(Utils.activeCurrency?.rate) || 1;
      destroyCharts();

      const mMap = {};
      fSales.forEach(s => {
        const m = (s.date || '').slice(0, 7) || 'N/A';
        mMap[m] = mMap[m] || { rev: 0, gp: 0 };
        const c = Number(s.fifoCogs ?? (s.items || []).reduce((x, i) => x + (Number(i.cost || 0) * Number(i.qty || 0)), 0));
        mMap[m].rev += Number(s.grandTotal || 0);
        mMap[m].gp += (Number(s.grandTotal || 0) - c);
      });
      const mLabels = Object.keys(mMap).sort();
      const trendDatasets = [{ label: 'Revenue', data: mLabels.map(l => +(mMap[l].rev / rate).toFixed(2)), backgroundColor: '#2563eb', borderRadius: 5 }];
      if (canMargin()) trendDatasets.push({ label: 'Gross Profit', data: mLabels.map(l => +(mMap[l].gp / rate).toFixed(2)), backgroundColor: '#10b981', borderRadius: 5 });

      biCharts.trend = new Chart(document.getElementById('bi-ch-trend'), {
        type: 'bar',
        data: { labels: mLabels.length ? mLabels : ['No Data'], datasets: trendDatasets },
        options: {
          responsive: true, maintainAspectRatio: false,
          onClick: (_, els) => { if (els.length && mLabels[els[0].index]) toggleCross('month', mLabels[els[0].index]); }
        }
      });

      const pMap = {};
      fSales.forEach(s => { const k = s.paymentMethod || 'Other'; pMap[k] = (pMap[k] || 0) + Number(s.grandTotal || 0); });
      const pLabels = Object.keys(pMap);
      biCharts.pay = new Chart(document.getElementById('bi-ch-pay'), {
        type: 'doughnut',
        data: {
          labels: pLabels.length ? pLabels : ['No Data'],
          datasets: [{ data: pLabels.length ? pLabels.map(l => +(pMap[l] / rate).toFixed(2)) : [1], backgroundColor: ['#2563eb', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444'] }]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          onClick: (_, els) => { if (els.length && pLabels[els[0].index]) toggleCross('paymentMethod', pLabels[els[0].index]); }
        }
      });

      const cMap = {};
      fSales.forEach(s => (s.items || []).forEach(i => {
        const cid = prodMap.get(i.productId)?.catL1 || 'other';
        cMap[cid] = (cMap[cid] || 0) + Math.max(0, (Number(i.qty) * Number(i.price)) - Number(i.discAmt || 0));
      }));
      const cKeys = Object.keys(cMap);
      biCharts.cat = new Chart(document.getElementById('bi-ch-cat'), {
        type: 'bar',
        data: {
          labels: cKeys.length ? cKeys.map(k => catMap.get(k)?.name || 'General') : ['No Data'],
          datasets: [{ label: 'Sales', data: cKeys.length ? cKeys.map(k => +(cMap[k] / rate).toFixed(2)) : [0], backgroundColor: '#6366f1', borderRadius: 5 }]
        },
        options: {
          indexAxis: 'y', responsive: true, maintainAspectRatio: false,
          onClick: (_, els) => {
            if (els.length && cKeys[els[0].index] && cKeys[els[0].index] !== 'other') {
              const target = biState.catL1 === cKeys[els[0].index] ? '' : cKeys[els[0].index];
              biState.catL1 = target;
              document.getElementById('bi-cat').value = target;
              renderBI();
            }
          }
        }
      });

      const wMap = {};
      warehouses.forEach(w => { wMap[w.id] = 0; });
      fSales.forEach(s => (s.items || []).forEach(i => {
        const wid = i.warehouseId || s.warehouseId;
        if (wid) wMap[wid] = (wMap[wid] || 0) + Math.max(0, (Number(i.qty) * Number(i.price)) - Number(i.discAmt || 0));
      }));
      const wKeys = Object.keys(wMap);
      biCharts.wh = new Chart(document.getElementById('bi-ch-wh'), {
        type: 'bar',
        data: {
          labels: wKeys.map(k => warehouses.find(w => w.id === k)?.name || k),
          datasets: [{ label: 'Location Sales', data: wKeys.map(k => +(wMap[k] / rate).toFixed(2)), backgroundColor: '#0ea5e9', borderRadius: 5 }]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          onClick: (_, els) => {
            if (els.length && wKeys[els[0].index]) {
              const target = biState.warehouseId === wKeys[els[0].index] ? '' : wKeys[els[0].index];
              biState.warehouseId = target;
              document.getElementById('bi-wh').value = target;
              renderBI();
            }
          }
        }
      });
    }

    const prodAgg = {}, custAgg = {};
    fSales.forEach(s => {
      const ck = s.customerId || s.customerName;
      custAgg[ck] = custAgg[ck] || { id: s.customerId, name: s.customerName, rev: 0, cnt: 0 };
      custAgg[ck].rev += Number(s.grandTotal || 0); custAgg[ck].cnt++;
      (s.items || []).forEach(i => {
        prodAgg[i.productId] = prodAgg[i.productId] || { id: i.productId, name: i.name, qty: 0, rev: 0 };
        prodAgg[i.productId].qty += Number(i.qty || 0);
        prodAgg[i.productId].rev += Math.max(0, (Number(i.qty) * Number(i.price)) - Number(i.discAmt || 0));
      });
    });

    const topProds = Object.values(prodAgg).sort((a, b) => b.rev - a.rev).slice(0, 8);
    document.getElementById('bi-top-prod').innerHTML = !topProds.length ? `<p class="text-slate-400">No data.</p>` :
      topProds.map(p => `<div data-bi-p="${p.id}" class="p-2 rounded-lg flex justify-between cursor-pointer ${biState.productId === p.id ? 'bg-blue-600 text-white' : 'bg-slate-50 hover:bg-blue-50'}"><span class="font-semibold truncate pr-2">${p.name} (${p.qty})</span><span class="font-bold whitespace-nowrap">${Utils.formatMoney(p.rev)}</span></div>`).join('');
    document.querySelectorAll('[data-bi-p]').forEach(el => el.onclick = () => toggleCross('productId', el.dataset.biP));

    const topCusts = Object.values(custAgg).sort((a, b) => b.rev - a.rev).slice(0, 8);
    document.getElementById('bi-top-cust').innerHTML = !topCusts.length ? `<p class="text-slate-400">No data.</p>` :
      topCusts.map(c => `<div data-bi-c="${c.id}" class="p-2 rounded-lg flex justify-between cursor-pointer ${biState.customerId === c.id ? 'bg-blue-600 text-white' : 'bg-slate-50 hover:bg-blue-50'}"><span class="font-semibold truncate pr-2">${c.name} (${c.cnt})</span><span class="font-bold whitespace-nowrap">${Utils.formatMoney(c.rev)}</span></div>`).join('');
    document.querySelectorAll('[data-bi-c]').forEach(el => el.onclick = () => toggleCross('customerId', el.dataset.biC));

    document.getElementById('bi-ord-cnt').textContent = fSales.length;
    document.getElementById('bi-live-ord').innerHTML = !fSales.length ? `<p class="text-slate-400">No matching orders.</p>` :
      fSales.slice(-10).reverse().map(s => `<div onclick="window.ERP.navigate('sales')" class="p-2 bg-slate-50 hover:bg-blue-50 rounded-lg flex justify-between cursor-pointer"><div><strong class="font-mono">${s.invoiceNo}</strong> • ${s.customerName}<div class="text-[10px] text-slate-400">${s.date} • ${s.paymentMethod}</div></div><div class="text-right"><div class="font-bold text-blue-600">${Utils.formatMoney(s.grandTotal)}</div><span class="badge ${s.dueAmount > 0 ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}">${s.paymentStatus}</span></div></div>`).join('');
  };

  document.getElementById('bi-per').onchange = (e) => {
    biState.period = e.target.value;
    document.getElementById('bi-cust-dates').classList.toggle('hidden', biState.period !== 'CUSTOM');
    renderBI();
  };
  document.getElementById('bi-st').onchange = (e) => { biState.start = e.target.value; renderBI(); };
  document.getElementById('bi-en').onchange = (e) => { biState.end = e.target.value; renderBI(); };
  document.getElementById('bi-wh').onchange = (e) => { biState.warehouseId = e.target.value; renderBI(); };
  document.getElementById('bi-cat').onchange = (e) => { biState.catL1 = e.target.value; renderBI(); };
  document.getElementById('bi-emp').onchange = (e) => { biState.employeeId = e.target.value; renderBI(); };
  document.getElementById('bi-reset').onclick = () => {
    Object.assign(biState, { period: 'ALL', warehouseId: '', catL1: '', employeeId: '', paymentMethod: '', month: '', payStatus: '', productId: '', customerId: '' });
    ['bi-wh', 'bi-cat', 'bi-emp'].forEach(id => document.getElementById(id).value = '');
    document.getElementById('bi-per').value = 'ALL';
    document.getElementById('bi-cust-dates').classList.add('hidden');
    renderBI();
  };

  renderBI();
}
// === END OF dashboard.js ===
