import { DB } from './core/db.js';
import { Auth } from './core/auth.js';
import { i18n } from './core/i18n.js';
import { Utils } from './core/utils.js';

const APP_VERSION = 'v2.0 Cloud';

const MENU_GROUPS = [
  {
    id: 'grp-overview', label: 'Overview & BI', icon: 'fa-chart-pie', open: true,
    items: [
      { id: 'dashboard', label: 'Interactive BI Dashboard', icon: 'fa-gauge-high', perm: 'dashboard' },
      { id: 'reports', label: 'Report Center (16+)', icon: 'fa-chart-line', perm: 'reports' }
    ]
  },
  {
    id: 'grp-sales', label: 'Sales & Delivery', icon: 'fa-bag-shopping', open: false,
    items: [
      { id: 'sales', label: 'Sales Orders', icon: 'fa-file-invoice-dollar', perm: 'sales' },
      { id: 'quotations', label: 'Quotations', icon: 'fa-file-signature', perm: 'quotations' },
      { id: 'deliveries', label: 'Delivery & Waybill', icon: 'fa-truck-fast', perm: 'deliveries' },
      { id: 'sales-returns', label: 'Sales Returns', icon: 'fa-rotate-left', perm: 'sales' },
      { id: 'customers', label: 'Customers', icon: 'fa-users', perm: 'customers' }
    ]
  },
  {
    id: 'grp-purchasing', label: 'Purchasing', icon: 'fa-cart-shopping', open: false,
    items: [
      { id: 'purchases', label: 'Purchase Orders', icon: 'fa-cart-plus', perm: 'purchases' },
      { id: 'purchase-returns', label: 'Purchase Returns', icon: 'fa-truck-arrow-right', perm: 'purchases' },
      { id: 'suppliers', label: 'Suppliers', icon: 'fa-industry', perm: 'suppliers' }
    ]
  },
  {
    id: 'grp-inventory', label: 'Inventory & BOM', icon: 'fa-boxes-stacked', open: false,
    items: [
      { id: 'products', label: 'Products Setup', icon: 'fa-box-open', perm: 'inventory' },
      { id: 'stock-list', label: 'Stock & FIFO Valuation', icon: 'fa-warehouse', perm: 'inventory' },
      { id: 'transfers', label: 'Stock Transfer', icon: 'fa-right-left', perm: 'inventory' },
      { id: 'adjustments', label: 'Stock Adjustment', icon: 'fa-sliders', perm: 'inventory' },
      { id: 'serials', label: 'Serials & Warranty', icon: 'fa-barcode', perm: 'inventory' },
      { id: 'bom', label: 'BOM Recipes & List', icon: 'fa-industry', perm: 'bom' }
    ]
  },
  {
    id: 'grp-consign', label: 'Consignment', icon: 'fa-people-carry-box', open: false,
    items: [
      { id: 'consign-in', label: 'Consignment In (Vendor)', icon: 'fa-dolly', perm: 'consignment' },
      { id: 'consign-out', label: 'Consignment Out (Dealer)', icon: 'fa-store', perm: 'consignment' }
    ]
  },
  {
    id: 'grp-accounts', label: 'Accounts & Finance', icon: 'fa-landmark', open: false,
    items: [
      { id: 'cashbook', label: 'Cashbook & Closing', icon: 'fa-book-open', perm: 'accounts' },
      { id: 'payments', label: 'A/R, A/P & Payments', icon: 'fa-money-bill-transfer', perm: 'accounts' },
      { id: 'expenses', label: 'Operating Expenses', icon: 'fa-receipt', perm: 'accounts' }
    ]
  },
  {
    id: 'grp-settings', label: 'Settings & Admin', icon: 'fa-gear', open: false,
    items: [
      { id: 'company', label: 'Company & Logo', icon: 'fa-building', perm: 'settings' },
      { id: 'users', label: 'Users, Login & Rights', icon: 'fa-user-shield', perm: 'settings' },
      { id: 'telegram', label: 'Telegram Bot Alerts', icon: 'fa-paper-plane', perm: 'settings' },
      { id: 'categories', label: '3-Layer Categories', icon: 'fa-sitemap', perm: 'settings' },
      { id: 'exp-categories', label: 'Expense Categories', icon: 'fa-tags', perm: 'settings' },
      { id: 'pay-methods', label: 'Payment Methods', icon: 'fa-credit-card', perm: 'settings' },
      { id: 'tax-tiers', label: 'Tax Tiers', icon: 'fa-percent', perm: 'settings' },
      { id: 'pay-terms', label: 'Payment Terms', icon: 'fa-calendar-days', perm: 'settings' },
      { id: 'price-tiers', label: 'Price Tiers', icon: 'fa-layer-group', perm: 'settings' },
      { id: 'warehouses', label: 'Warehouses', icon: 'fa-warehouse', perm: 'settings' },
      { id: 'promotions', label: 'Promotions', icon: 'fa-bullhorn', perm: 'settings' },
      { id: 'backup', label: 'Backup & Audit Logs', icon: 'fa-database', perm: 'settings' }
    ]
  }
];

const ROUTES = {
  dashboard: { title: 'Interactive BI Dashboard', file: './modules/dashboard.js', fn: 'renderDashboard' },
  reports: { title: 'Report Center (16+)', file: './modules/reports.js', fn: 'renderReports' },
  sales: { title: 'Sales Orders', file: './modules/sales.js', fn: 'renderSales' },
  quotations: { title: 'Quotations', file: './modules/sales.js', fn: 'renderQuotations' },
  deliveries: { title: 'Delivery & Waybill', file: './modules/deliveries.js', fn: 'renderDeliveries' },
  'sales-returns': { title: 'Sales Returns', file: './modules/sales.js', fn: 'renderSalesReturns' },
  customers: { title: 'Customers', file: './modules/customers.js', fn: 'renderCustomers' },
  purchases: { title: 'Purchase Orders', file: './modules/purchases.js', fn: 'renderPurchases' },
  'purchase-returns': { title: 'Purchase Returns', file: './modules/purchases.js', fn: 'renderPurchaseReturns' },
  suppliers: { title: 'Suppliers', file: './modules/purchases.js', fn: 'renderSuppliers' },
  products: { title: 'Products Setup', file: './modules/inventory.js', fn: 'renderProducts' },
  'stock-list': { title: 'Stock & FIFO Valuation', file: './modules/inventory.js', fn: 'renderStockList' },
  transfers: { title: 'Stock Transfer', file: './modules/inventory.js', fn: 'renderTransfers' },
  adjustments: { title: 'Stock Adjustment', file: './modules/inventory.js', fn: 'renderAdjustments' },
  serials: { title: 'Serial No., Warranty & Expiry', file: './modules/serials.js', fn: 'renderSerials' },
  bom: { title: 'BOM Recipes & List', file: './modules/bom.js', fn: 'renderBOM', altFn: 'renderBom' },
  'consign-in': { title: 'Consignment In (Vendor)', file: './modules/consignment.js', fn: 'renderConsignmentIn', tab: 'IN' },
  'consign-out': { title: 'Consignment Out (Dealer)', file: './modules/consignment.js', fn: 'renderConsignmentOut', tab: 'OUT' },
  cashbook: { title: 'Cashbook & Daily Closing', file: './modules/cashbook.js', fn: 'renderCashbook' },
  payments: { title: 'A/R, A/P & Payments', file: './modules/accounts.js', fn: 'renderPayments' },
  expenses: { title: 'Operating Expenses', file: './modules/accounts.js', fn: 'renderExpenses' },
  company: { title: 'Company & Logo', file: './modules/settings.js', fn: 'renderCompanySettings', tab: 'company' },
  users: { title: 'Users, Login & Rights', file: './modules/users-settings.js', fn: 'renderUsersSettings' },
  categories: { title: '3-Layer Categories', file: './modules/settings.js', fn: 'renderCategoriesSettings', tab: 'categories' },
  'exp-categories': { title: 'Expense Categories', file: './modules/settings.js', fn: 'renderExpenseCategories', tab: 'exp-categories' },
  'pay-methods': { title: 'Payment Methods', file: './modules/settings.js', fn: 'renderPaymentMethods', tab: 'pay-methods' },
  'tax-tiers': { title: 'Tax Tiers', file: './modules/settings.js', fn: 'renderTaxTiers', tab: 'tax-tiers' },
  'pay-terms': { title: 'Payment Terms', file: './modules/settings.js', fn: 'renderPaymentTerms', tab: 'pay-terms' },
  'price-tiers': { title: 'Price Tiers', file: './modules/settings.js', fn: 'renderPriceTiers', tab: 'price-tiers' },
  warehouses: { title: 'Warehouses', file: './modules/settings.js', fn: 'renderWarehouses', tab: 'warehouses' },
  promotions: { title: 'Promotions', file: './modules/settings.js', fn: 'renderPromotions', tab: 'promotions' },
  backup: { title: 'Backup & Audit Logs', file: './modules/settings.js', fn: 'renderBackupAudit', tab: 'backup' }
};

let currentRoute = 'dashboard';
let deferredInstallPrompt = null;

function hasPerm(perm) {
  const emp = window.ERP?.currentEmployee;
  if (!emp) return true;
  const perms = emp.permissions || [];
  return perms.includes('all') || perms.includes(perm);
}

window.ERP = {
  version: APP_VERSION,
  currentEmployee: null,
  pendingOrderExplosion: null,
  hasPerm,
  canEditDelete: () => {
    const e = window.ERP.currentEmployee;
    return !e || (e.permissions || []).includes('all') || e.canEditDelete === true;
  },
  canViewCost: () => {
    const e = window.ERP.currentEmployee;
    return !e || (e.permissions || []).includes('all') || e.viewCostPrice === true;
  },
  canViewMargin: () => {
    const e = window.ERP.currentEmployee;
    return !e || (e.permissions || []).includes('all') || e.viewGPMargin === true;
  },
  canViewPnL: () => {
    const e = window.ERP.currentEmployee;
    return !e || (e.permissions || []).includes('all') || e.viewPnL === true;
  },
  closeModal: () => Utils.closeModal(),
  navigate: (route) => navigate(route),
  refreshHeader: () => syncBrandAndCurrencies(),
  openTelegramConfig: async () => {
    const { TelegramAlert } = await import('./core/telegram.js');
    await TelegramAlert.openConfigModal();
  }
};

function getEl(...ids) {
  for (const id of ids) {
    const el = document.getElementById(id);
    if (el) return el;
  }
  return null;
}

function getAllEls(...ids) {
  const out = [];
  for (const id of ids) {
    const el = document.getElementById(id);
    if (el && !out.includes(el)) out.push(el);
  }
  return out;
}

// Smart finders for v1.2 index.html controls
function findCurrencySelect() {
  return getEl('currency-select', 'cur-select', 'header-currency', 'global-currency')
    || document.querySelector('header select');
}

function findSyncButton() {
  return getEl('btn-sync', 'sync-btn', 'sync-badge', 'cloud-sync-btn', 'reads-btn')
    || [...document.querySelectorAll('header button')].find(b =>
      /reads|sync/i.test(b.textContent || '') || b.querySelector('.fa-rotate,.fa-arrows-rotate,.fa-sync')
    );
}

function findLangButton() {
  return getEl('btn-lang', 'lang-toggle', 'lang-btn', 'toggle-lang')
    || [...document.querySelectorAll('header button')].find(b =>
      /^(en|mm|my|မြန်မာ)$/i.test((b.textContent || '').trim())
    );
}

function findLogoutButton() {
  return getEl('btn-logout', 'logout-btn', 'sidebar-logout')
    || [...document.querySelectorAll('#sidebar button, aside button')].find(b =>
      b.querySelector('.fa-right-from-bracket, .fa-arrow-right-from-bracket, .fa-sign-out-alt, .fa-power-off')
      || /logout|sign\s*out/i.test((b.title || '') + ' ' + (b.getAttribute('aria-label') || ''))
    );
}

function styleLogoContainer(wrap, logoUrl) {
  if (!wrap) return;
  wrap.classList.remove(
    'bg-blue-600', 'bg-blue-500', 'bg-blue-700', 'bg-indigo-600', 'bg-sky-600',
    'text-white', 'w-8', 'h-8', 'w-9', 'h-9', 'w-10', 'h-10', 'w-11', 'h-11'
  );
  wrap.classList.add(
    'bg-white', 'p-1.5', 'rounded-xl', 'shadow-sm', 'w-14', 'h-14',
    'shrink-0', 'flex', 'items-center', 'justify-center', 'overflow-hidden'
  );
  wrap.style.backgroundColor = '#ffffff';
  wrap.style.width = '56px';
  wrap.style.height = '56px';

  if (logoUrl) {
    if (wrap.tagName === 'IMG') {
      wrap.src = logoUrl;
    } else {
      wrap.innerHTML = '<img src="' + logoUrl + '" alt="Logo" class="w-full h-full object-contain" />';
    }
  }
}

function closeMobileSidebar() {
  const sb = getEl('sidebar');
  const ov = getEl('sidebar-overlay');
  if (sb && window.innerWidth < 1024) sb.classList.add('-translate-x-full');
  if (ov) ov.classList.add('hidden');
}

function buildGroupMenuHtml() {
  const htmlParts = [];
  for (const g of MENU_GROUPS) {
    const visibleItems = g.items.filter(it => hasPerm(it.perm));
    if (!visibleItems.length) continue;

    const isActiveGrp = visibleItems.some(it => it.id === currentRoute);
    const isOpen = g.open || isActiveGrp;
    const grpBtnCls = isActiveGrp
      ? 'bg-blue-900/50 text-white border border-blue-500/40'
      : 'text-slate-300 hover:bg-slate-800/80';

    const itemsHtml = visibleItems.map(it => {
      const active = it.id === currentRoute;
      const btnCls = active
        ? 'bg-blue-600 text-white font-bold shadow-sm'
        : 'text-slate-400 hover:text-white hover:bg-slate-800/70';
      const icoCls = active ? 'text-white' : 'text-slate-500';
      return '<button type="button" data-route="' + it.id + '" class="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs transition ' + btnCls + '">'
        + '<i class="fa-solid ' + it.icon + ' w-4 text-center ' + icoCls + '"></i>'
        + '<span class="truncate">' + it.label + '</span></button>';
    }).join('');

    htmlParts.push(
      '<div class="mb-1.5">'
      + '<button type="button" data-grp-toggle="' + g.id + '" class="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition ' + grpBtnCls + '">'
      + '<span class="flex items-center gap-2.5"><i class="fa-solid ' + g.icon + ' w-4 text-center text-blue-400"></i>' + g.label + '</span>'
      + '<i class="fa-solid fa-chevron-down text-[10px] transition-transform ' + (isOpen ? '' : '-rotate-90') + '"></i>'
      + '</button>'
      + '<div data-grp-body="' + g.id + '" class="mt-1 space-y-0.5 pl-3 ' + (isOpen ? '' : 'hidden') + '">'
      + itemsHtml
      + '</div></div>'
    );
  }
  return htmlParts.join('');
}

function buildBottomNavHtml() {
  const quickIds = ['dashboard', 'sales', 'cashbook', 'serials', 'users'];
  const items = quickIds
    .map(id => {
      const grp = MENU_GROUPS.find(g => g.items.some(i => i.id === id));
      return grp?.items.find(i => i.id === id);
    })
    .filter(Boolean)
    .filter(it => hasPerm(it.perm));

  if (!items.length) return '';
  return '<div class="grid grid-cols-' + items.length + ' gap-1 px-2 py-1.5">'
    + items.map(it => {
      const active = it.id === currentRoute;
      return '<button type="button" data-route="' + it.id + '" class="flex flex-col items-center justify-center py-1 rounded-lg text-[10px] font-semibold '
        + (active ? 'text-blue-600 bg-blue-50 font-bold' : 'text-slate-500 hover:text-slate-800') + '">'
        + '<i class="fa-solid ' + it.icon + ' text-sm mb-0.5"></i>'
        + '<span class="truncate max-w-full">' + it.label.split(' ')[0] + '</span></button>';
    }).join('')
    + '</div>';
}

function bindNavEvents(container) {
  container.querySelectorAll('[data-grp-toggle]').forEach(btn => {
    btn.onclick = () => {
      const grp = MENU_GROUPS.find(x => x.id === btn.dataset.grpToggle);
      if (grp) grp.open = !grp.open;
      renderSidebar();
    };
  });

  container.querySelectorAll('[data-route]').forEach(btn => {
    btn.onclick = () => {
      closeMobileSidebar();
      navigate(btn.dataset.route);
    };
  });
}

function renderSidebar() {
  const drawerTargets = getAllEls('desktop-nav', 'mobile-drawer-nav', 'sidebar-nav', 'nav-menu');
  const groupHtml = buildGroupMenuHtml();
  for (const nav of drawerTargets) {
    nav.innerHTML = groupHtml;
    bindNavEvents(nav);
  }

  const bottomTargets = getAllEls('mobile-bottom-nav');
  const bottomHtml = buildBottomNavHtml();
  for (const bnav of bottomTargets) {
    bnav.innerHTML = bottomHtml;
    bindNavEvents(bnav);
  }
}

async function navigate(routeId) {
  if (routeId === 'telegram') {
    try {
      const { TelegramAlert } = await import('./core/telegram.js');
      await TelegramAlert.openConfigModal();
    } catch (err) {
      Utils.toast('Telegram module error: ' + err.message, 'error');
    }
    return;
  }

  const target = ROUTES[routeId] ? routeId : 'dashboard';
  const cfg = ROUTES[target];
  currentRoute = target;

  const parent = MENU_GROUPS.find(g => g.items.some(i => i.id === target));
  if (parent) parent.open = true;
  renderSidebar();

  const titleEl = getEl('page-title');
  if (titleEl) titleEl.textContent = cfg.title;

  const main = getEl('main-content', 'app-content', 'view-container');
  if (!main) return;

  main.innerHTML = '<div class="card p-10 text-center text-slate-400 text-xs">'
    + '<i class="fa-solid fa-spinner fa-spin text-blue-600 text-lg mb-2"></i>'
    + '<div>Loading ' + cfg.title + '...</div></div>';

  try {
    const mod = await import(cfg.file);
    const renderFn = mod[cfg.fn] || (cfg.altFn && mod[cfg.altFn]) || mod.renderSettings || mod.renderConsignment || mod.default;
    if (typeof renderFn !== 'function') {
      throw new Error('Export "' + cfg.fn + '" not found in ' + cfg.file);
    }
    main.innerHTML = '';
    if (cfg.tab && renderFn.length >= 2) await renderFn(main, cfg.tab);
    else await renderFn(main);
    DB.updateSyncBadge?.();
  } catch (err) {
    console.error('Module load error:', err);
    main.innerHTML = '<div class="card p-10 text-center text-rose-600 text-sm font-semibold">'
      + 'Module error (' + cfg.file + '): ' + err.message + '</div>';
  }
}

async function syncBrandAndCurrencies() {
  try {
    const settingsList = await DB.getAll('settings');
    const s = settingsList[0] || {};
    const nameEl = getEl('sidebar-company-name', 'brand-name', 'company-name');
    const authNameEl = getEl('auth-company-name');
    const verEl = getEl('brand-version', 'app-version') || nameEl?.nextElementSibling;
    const logoWrap = getEl('sidebar-logo-wrap', 'brand-logo', 'company-logo');
    const authLogoWrap = getEl('auth-logo-wrap');

    const compName = s.companyName || 'SmartBiz ERP';
    if (nameEl) nameEl.textContent = compName;
    if (authNameEl) authNameEl.textContent = compName;
    if (verEl && /v\d|cloud/i.test(verEl.textContent || '')) {
      verEl.textContent = APP_VERSION;
    }

    styleLogoContainer(logoWrap, s.logoUrl);
    styleLogoContainer(authLogoWrap, s.logoUrl);

    const currencies = Array.isArray(s.currencies) && s.currencies.length
      ? s.currencies
      : [
          { code: 'MMK', rate: 1 },
          { code: 'USD', rate: 4500 },
          { code: 'THB', rate: 130 }
        ];

    const curSel = findCurrencySelect();
    if (curSel) {
      const prev = curSel.value || s.baseCurrency || currencies[0].code;
      curSel.innerHTML = currencies.map(c =>
        '<option value="' + c.code + '"' + (c.code === prev ? ' selected' : '') + '>' + c.code + '</option>'
      ).join('');
      if (Utils.setCurrencies) Utils.setCurrencies(currencies, s.baseCurrency || currencies[0].code);
    }
  } catch (_) {}
}

function updateSidebarUserDisplay(emp) {
  const displayName = (emp?.name && !/^admin(\s*owner)?$/i.test(emp.name.trim()))
    ? emp.name
    : (emp?.email || emp?.name || 'Admin');
  const displayRole = emp?.tier || 'Owner / Admin';

  let uName = getEl('user-name', 'sidebar-user-name', 'current-user-name', 'emp-name');
  let uRole = getEl('user-role', 'sidebar-user-role', 'current-user-role', 'emp-role');

  if (!uName || !uRole) {
    const logoutBtn = findLogoutButton();
    const footer = logoutBtn?.closest('div');
    if (footer) {
      const textEls = [...footer.querySelectorAll('div, p, span')].filter(el =>
        !el.querySelector('button') && el.children.length === 0 && (el.textContent || '').trim().length > 0
      );
      if (!uName && textEls[0]) uName = textEls[0];
      if (!uRole && textEls[1]) uRole = textEls[1];
    }
  }

  if (uName) {
    uName.textContent = displayName;
    uName.title = emp?.email || displayName;
  }
  if (uRole) uRole.textContent = displayRole;
}

async function openGlobalSearch() {
  const [products, sales, customers, deliveries, serials] = await Promise.all([
    DB.getAll('products'), DB.getAll('sales'), DB.getAll('customers'),
    DB.getAll('deliveries'), DB.getAll('serials')
  ]);

  Utils.openModal('Quick Search (Ctrl+K)',
    '<div class="space-y-3">'
    + '<input id="gs-input" class="input-field text-sm" placeholder="Search SKU, Serial, Invoice, Customer, Waybill, or Menu..." autofocus />'
    + '<div id="gs-results" class="max-h-80 overflow-y-auto divide-y text-xs"></div>'
    + '</div>', 'md');

  const inp = document.getElementById('gs-input');
  const box = document.getElementById('gs-results');

  const runSearch = () => {
    const q = inp.value.trim().toLowerCase();
    const has = (...vals) => vals.join(' ').toLowerCase().includes(q);
    const hits = [];

    Object.entries(ROUTES).forEach(([id, r]) => {
      if (!q || has(r.title, id)) {
        hits.push({ badge: 'Menu', label: r.title, sub: id, route: id });
      }
    });

    if (q) {
      products.filter(p => has(p.sku, p.name, p.barcode)).slice(0, 5)
        .forEach(p => hits.push({ badge: 'Product', label: p.name, sub: (p.sku || '') + ' • ' + Utils.formatMoney(p.price), route: 'products' }));
      serials.filter(s => has(s.serialNo, s.batchNo, s.productName)).slice(0, 5)
        .forEach(s => hits.push({ badge: 'Serial', label: s.serialNo, sub: (s.productName || '') + ' • ' + (s.status || ''), route: 'serials' }));
      sales.filter(s => has(s.invoiceNo, s.customerName)).slice(0, 5)
        .forEach(s => hits.push({ badge: 'Sales', label: s.invoiceNo, sub: (s.customerName || '') + ' • ' + Utils.formatMoney(s.grandTotal), route: 'sales' }));
      customers.filter(c => has(c.name, c.phone)).slice(0, 5)
        .forEach(c => hits.push({ badge: 'Customer', label: c.name, sub: c.phone || '-', route: 'customers' }));
      deliveries.filter(d => has(d.deliveryNo, d.trackingNo, d.refDocNo)).slice(0, 5)
        .forEach(d => hits.push({ badge: 'Delivery', label: d.deliveryNo, sub: (d.refDocNo || '-') + ' • ' + (d.status || ''), route: 'deliveries' }));
    }

    if (!hits.length) {
      box.innerHTML = '<div class="p-6 text-center text-slate-400">No matches found.</div>';
      return;
    }

    box.innerHTML = hits.slice(0, 20).map((h, i) =>
      '<button type="button" data-gs-idx="' + i + '" class="w-full text-left px-3 py-2 hover:bg-blue-50 flex justify-between items-center gap-2">'
      + '<div><div class="font-bold text-slate-800">' + h.label + '</div>'
      + '<div class="text-[11px] text-slate-400">' + h.sub + '</div></div>'
      + '<span class="badge bg-slate-100 text-slate-600">' + h.badge + '</span></button>'
    ).join('');

    box.querySelectorAll('[data-gs-idx]').forEach(b => {
      b.onclick = () => {
        const hit = hits[Number(b.dataset.gsIdx)];
        Utils.closeModal();
        if (hit && hit.route) navigate(hit.route);
      };
    });
  };

  inp.oninput = runSearch;
  runSearch();
  setTimeout(() => inp.focus(), 50);
}

function bindTopbarAndPWA() {
  const menuBtn = getEl('mobile-menu-btn', 'btn-menu');
  const sb = getEl('sidebar');
  const ov = getEl('sidebar-overlay');
  if (menuBtn && sb) {
    menuBtn.onclick = () => {
      sb.classList.toggle('-translate-x-full');
      if (ov) ov.classList.toggle('hidden');
    };
  }
  if (ov) ov.onclick = closeMobileSidebar;

  const syncBtn = findSyncButton();
  if (syncBtn) {
    syncBtn.onclick = async () => {
      try {
        syncBtn.disabled = true;
        const icon = syncBtn.querySelector('i');
        if (icon) icon.classList.add('fa-spin');
        if (DB.forceSyncAll) await DB.forceSyncAll();
        else if (DB.clearCache) DB.clearCache();
        await syncBrandAndCurrencies();
        await navigate(currentRoute);
        Utils.toast('Synced latest data from Cloud!');
      } catch (err) {
        Utils.toast('Sync error: ' + err.message, 'error');
      } finally {
        syncBtn.disabled = false;
        const icon = syncBtn.querySelector('i');
        if (icon) icon.classList.remove('fa-spin');
      }
    };
  }

  const curSel = findCurrencySelect();
  if (curSel) {
    curSel.onchange = () => {
      if (Utils.setActiveCurrency) Utils.setActiveCurrency(curSel.value);
      navigate(currentRoute);
    };
  }

  const langBtn = findLangButton();
  if (langBtn) {
    langBtn.onclick = () => {
      const next = i18n.lang === 'my' ? 'en' : 'my';
      if (i18n.setLang) i18n.setLang(next);
      else i18n.lang = next;
      langBtn.textContent = next === 'my' ? 'မြန်မာ' : 'EN';
      navigate(currentRoute);
    };
  }

  const searchBtn = getEl('btn-global-search', 'global-search-btn');
  if (searchBtn) searchBtn.onclick = openGlobalSearch;
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openGlobalSearch();
    }
  });

  const logoutBtn = findLogoutButton();
  if (logoutBtn) {
    logoutBtn.onclick = async () => {
      if (!confirm('Sign out of SmartBiz ERP?')) return;
      DB.clearCache?.();
      if (Auth.logout) await Auth.logout();
      window.location.reload();
    };
  }

  const installBtn = getEl('btn-install-pwa', 'install-btn');
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (installBtn) installBtn.classList.remove('hidden');
  });
  if (installBtn) {
    installBtn.onclick = async () => {
      if (!deferredInstallPrompt) return Utils.toast('App is already installed or use Browser Menu -> Install App', 'info');
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      installBtn.classList.add('hidden');
    };
  }
}

async function startApp(employee) {
  window.ERP.currentEmployee = employee || {
    name: 'Admin Owner', tier: 'Owner / Admin', permissions: ['all'],
    allowedWarehouses: ['all'],
    canEditDelete: true, viewCostPrice: true, viewPnL: true, viewGPMargin: true
  };

  updateSidebarUserDisplay(window.ERP.currentEmployee);
  await syncBrandAndCurrencies();
  bindTopbarAndPWA();

  const firstRoute = hasPerm('dashboard')
    ? 'dashboard'
    : (MENU_GROUPS.flatMap(g => g.items).find(i => hasPerm(i.perm))?.id || 'dashboard');
  await navigate(firstRoute);
}

document.addEventListener('DOMContentLoaded', () => {
  if (Auth && typeof Auth.init === 'function') {
    Auth.init((emp) => startApp(emp));
  } else {
    startApp(null);
  }
});
// === END OF app.js ===
