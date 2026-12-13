import { DB } from './core/db.js';
import { Auth } from './core/auth.js';
import { i18n } from './core/i18n.js';
import { Utils } from './core/utils.js';

const APP_VERSION = 'v2.0 Cloud';
const BRAND_CACHE_KEY = 'smartbiz_brand_cache';

let currentRoute = 'dashboard';
let deferredInstallPrompt = null;
let lastKnownBrand = null;

// Capture PWA install prompt immediately on script load (before Firebase Auth finishes)
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  updateInstallButtonState();
});

window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  updateInstallButtonState();
  Utils.toast?.('SmartBiz ERP installed successfully!');
});

const MENU_GROUPS = [
  {
    id: 'grp-overview', en: 'Overview & BI', my: 'ခြုံငုံသုံးသပ်ချက် & BI', icon: 'fa-chart-pie', open: true,
    items: [
      { id: 'dashboard', en: 'Interactive BI Dashboard', my: 'BI ဒက်ရှ်ဘုတ်', icon: 'fa-gauge-high', perm: 'dashboard' },
      { id: 'reports', en: 'Report Center (20)', my: 'အစီရင်ခံစာများ (၂၀)', icon: 'fa-chart-line', perm: 'reports' }
    ]
  },
  {
    id: 'grp-sales', en: 'Sales & Delivery', my: 'အရောင်း နှင့် ပို့ဆောင်ရေး', icon: 'fa-bag-shopping', open: false,
    items: [
      { id: 'sales', en: 'Sales Orders', my: 'အရောင်းဘောက်ချာများ', icon: 'fa-file-invoice-dollar', perm: 'sales' },
      { id: 'quotations', en: 'Quotations', my: 'ဈေးနှုန်းကမ်းလှမ်းလွှာ', icon: 'fa-file-signature', perm: 'quotations' },
      { id: 'deliveries', en: 'Delivery & Waybill', my: 'ပစ္စည်းပို့ဆောင်မှု', icon: 'fa-truck-fast', perm: 'deliveries' },
      { id: 'sales-returns', en: 'Sales Returns', my: 'အရောင်းပြန်သွင်း', icon: 'fa-rotate-left', perm: 'sales' },
      { id: 'customers', en: 'Customers', my: 'ဖောက်သည်များ', icon: 'fa-users', perm: 'customers' }
    ]
  },
  {
    id: 'grp-purchasing', en: 'Purchasing', my: 'အဝယ်စာရင်း', icon: 'fa-cart-shopping', open: false,
    items: [
      { id: 'purchases', en: 'Purchase Orders', my: 'အဝယ်ဘောက်ချာများ', icon: 'fa-cart-plus', perm: 'purchases' },
      { id: 'purchase-returns', en: 'Purchase Returns', my: 'အဝယ်ပြန်ပို့', icon: 'fa-truck-arrow-right', perm: 'purchases' },
      { id: 'suppliers', en: 'Suppliers', my: 'ကုန်ပစ္စည်းတင်သွင်းသူများ', icon: 'fa-industry', perm: 'suppliers' }
    ]
  },
  {
    id: 'grp-inventory', en: 'Inventory & BOM', my: 'ကုန်ပစ္စည်း နှင့် BOM', icon: 'fa-boxes-stacked', open: false,
    items: [
      { id: 'products', en: 'Products Setup', my: 'ကုန်ပစ္စည်းစာရင်း', icon: 'fa-box-open', perm: 'inventory' },
      { id: 'stock-list', en: 'Stock & FIFO Valuation', my: 'လက်ကျန် နှင့် FIFO တန်ဖိုး', icon: 'fa-warehouse', perm: 'inventory' },
      { id: 'transfers', en: 'Stock Transfer', my: 'ဂိုဒေါင်လွှဲပြောင်းမှု', icon: 'fa-right-left', perm: 'inventory' },
      { id: 'adjustments', en: 'Stock Adjustment', my: 'လက်ကျန်ချိန်ညှိမှု', icon: 'fa-sliders', perm: 'inventory' },
      { id: 'serials', en: 'Serials & Warranty', my: 'Serial နှင့် အာမခံ', icon: 'fa-barcode', perm: 'inventory' },
      { id: 'bom', en: 'BOM Recipes & List', my: 'BOM ထုတ်လုပ်မှု', icon: 'fa-industry', perm: 'bom' }
    ]
  },
  {
    id: 'grp-consign', en: 'Consignment', my: 'အပ်ကုန်စာရင်း', icon: 'fa-people-carry-box', open: false,
    items: [
      { id: 'consign-in', en: 'Consignment In (Vendor)', my: 'အပ်ကုန်လက်ခံ', icon: 'fa-dolly', perm: 'consignment' },
      { id: 'consign-out', en: 'Consignment Out (Dealer)', my: 'အပ်ကုန်ပေးပို့', icon: 'fa-store', perm: 'consignment' }
    ]
  },
  {
    id: 'grp-accounts', en: 'Accounts & Finance', my: 'ငွေစာရင်း နှင့် ဘဏ္ဍာရေး', icon: 'fa-landmark', open: false,
    items: [
      { id: 'cashbook', en: 'Cashbook & Closing', my: 'ငွေစာရင်း နှင့် နေ့စဉ်ပိတ်စာရင်း', icon: 'fa-book-open', perm: 'accounts' },
      { id: 'payments', en: 'A/R, A/P & Payments', my: 'ရရန်/ပေးရန် နှင့် ငွေချေမှု', icon: 'fa-money-bill-transfer', perm: 'accounts' },
      { id: 'expenses', en: 'Operating Expenses', my: 'အသုံးစရိတ်များ', icon: 'fa-receipt', perm: 'accounts' }
    ]
  },
  {
    id: 'grp-settings', en: 'Settings & Admin', my: 'ဆက်တင် နှင့် စီမံခန့်ခွဲမှု', icon: 'fa-gear', open: false,
    items: [
      { id: 'company', en: 'Company & Logo', my: 'ကုမ္ပဏီ နှင့် လိုဂို', icon: 'fa-building', perm: 'settings' },
      { id: 'users', en: 'Users, Login & Rights', my: 'အသုံးပြုသူ နှင့် ခွင့်ပြုချက်', icon: 'fa-user-shield', perm: 'settings' },
      { id: 'telegram', en: 'Telegram Bot Alerts', my: 'Telegram အသိပေးချက်', icon: 'fa-paper-plane', perm: 'settings' },
      { id: 'categories', en: '3-Layer Categories', my: 'ကုန်ပစ္စည်းအမျိုးအစား (၃ ဆင့်)', icon: 'fa-sitemap', perm: 'settings' },
      { id: 'exp-categories', en: 'Expense Categories', my: 'အသုံးစရိတ်အမျိုးအစား', icon: 'fa-tags', perm: 'settings' },
      { id: 'pay-methods', en: 'Payment Methods', my: 'ငွေပေးချေမှုနည်းလမ်း', icon: 'fa-credit-card', perm: 'settings' },
      { id: 'tax-tiers', en: 'Tax Tiers', my: 'အခွန်နှုန်းထားများ', icon: 'fa-percent', perm: 'settings' },
      { id: 'pay-terms', en: 'Payment Terms', my: 'ငွေချေကာလသတ်မှတ်ချက်', icon: 'fa-calendar-days', perm: 'settings' },
      { id: 'price-tiers', en: 'Price Tiers', my: 'ဖောက်သည်အဆင့် နှင့် လျှော့ဈေး', icon: 'fa-layer-group', perm: 'settings' },
      { id: 'warehouses', en: 'Warehouses', my: 'ဂိုဒေါင် / ဆိုင်ခွဲများ', icon: 'fa-warehouse', perm: 'settings' },
      { id: 'promotions', en: 'Promotions', my: 'ပရိုမိုးရှင်းများ', icon: 'fa-bullhorn', perm: 'settings' },
      { id: 'print', en: 'Print & Barcode Setup', my: 'ဘောက်ချာ နှင့် ဘားကုတ်ပုံစံ', icon: 'fa-print', perm: 'settings' },
      { id: 'activity', en: 'Activity Logs', my: 'လုပ်ဆောင်ချက်မှတ်တမ်း', icon: 'fa-clock-rotate-left', perm: 'settings' },
      { id: 'backup', en: 'Backup & Currencies', my: 'Backup နှင့် ငွေကြေးလဲနှုန်း', icon: 'fa-database', perm: 'settings' }
    ]
  }
];

const ROUTES = {
  dashboard: { en: 'Interactive BI Dashboard', my: 'BI ဒက်ရှ်ဘုတ်', file: './modules/dashboard.js', fn: 'renderDashboard' },
  reports: { en: 'Report Center (20)', my: 'အစီရင်ခံစာများ (၂၀)', file: './modules/reports.js', fn: 'renderReports' },
  sales: { en: 'Sales Orders', my: 'အရောင်းဘောက်ချာများ', file: './modules/sales.js', fn: 'renderSales' },
  quotations: { en: 'Quotations', my: 'ဈေးနှုန်းကမ်းလှမ်းလွှာ', file: './modules/sales.js', fn: 'renderQuotations' },
  deliveries: { en: 'Delivery & Waybill', my: 'ပစ္စည်းပို့ဆောင်မှု', file: './modules/deliveries.js', fn: 'renderDeliveries' },
  'sales-returns': { en: 'Sales Returns', my: 'အရောင်းပြန်သွင်း', file: './modules/sales.js', fn: 'renderSalesReturns' },
  customers: { en: 'Customers', my: 'ဖောက်သည်များ', file: './modules/customers.js', fn: 'renderCustomers' },
  purchases: { en: 'Purchase Orders', my: 'အဝယ်ဘောက်ချာများ', file: './modules/purchases.js', fn: 'renderPurchases' },
  'purchase-returns': { en: 'Purchase Returns', my: 'အဝယ်ပြန်ပို့', file: './modules/purchases.js', fn: 'renderPurchaseReturns' },
  suppliers: { en: 'Suppliers', my: 'ကုန်ပစ္စည်းတင်သွင်းသူများ', file: './modules/purchases.js', fn: 'renderSuppliers' },
  inventory: { en: 'Stock & FIFO Valuation', my: 'လက်ကျန် နှင့် FIFO တန်ဖိုး', file: './modules/inventory.js', fn: 'renderStockList' },
  products: { en: 'Products Setup', my: 'ကုန်ပစ္စည်းစာရင်း', file: './modules/inventory.js', fn: 'renderProducts' },
  'stock-list': { en: 'Stock & FIFO Valuation', my: 'လက်ကျန် နှင့် FIFO တန်ဖိုး', file: './modules/inventory.js', fn: 'renderStockList' },
  transfers: { en: 'Stock Transfer', my: 'ဂိုဒေါင်လွှဲပြောင်းမှု', file: './modules/inventory.js', fn: 'renderTransfers' },
  adjustments: { en: 'Stock Adjustment', my: 'လက်ကျန်ချိန်ညှိမှု', file: './modules/inventory.js', fn: 'renderAdjustments' },
  serials: { en: 'Serial No., Warranty & Expiry', my: 'Serial နှင့် အာမခံ', file: './modules/serials.js', fn: 'renderSerials' },
  bom: { en: 'BOM Recipes & List', my: 'BOM ထုတ်လုပ်မှု', file: './modules/bom.js', fn: 'renderBOM', altFn: 'renderBom' },
  'consign-in': { en: 'Consignment In (Vendor)', my: 'အပ်ကုန်လက်ခံ', file: './modules/consignment.js', fn: 'renderConsignmentIn', tab: 'IN' },
  'consign-out': { en: 'Consignment Out (Dealer)', my: 'အပ်ကုန်ပေးပို့', file: './modules/consignment.js', fn: 'renderConsignmentOut', tab: 'OUT' },
  consignment_out: { en: 'Consignment Out (Dealer)', my: 'အပ်ကုန်ပေးပို့', file: './modules/consignment.js', fn: 'renderConsignmentOut', tab: 'OUT' },
  cashbook: { en: 'Cashbook & Daily Closing', my: 'ငွေစာရင်း နှင့် နေ့စဉ်ပိတ်စာရင်း', file: './modules/cashbook.js', fn: 'renderCashbook' },
  payments: { en: 'A/R, A/P & Payments', my: 'ရရန်/ပေးရန် နှင့် ငွေချေမှု', file: './modules/accounts.js', fn: 'renderPayments' },
  expenses: { en: 'Operating Expenses', my: 'အသုံးစရိတ်များ', file: './modules/accounts.js', fn: 'renderExpenses' },
  company: { en: 'Company & Logo', my: 'ကုမ္ပဏီ နှင့် လိုဂို', file: './modules/settings.js', fn: 'renderCompanySettings', tab: 'company' },
  users: { en: 'Users, Login & Rights', my: 'အသုံးပြုသူ နှင့် ခွင့်ပြုချက်', file: './modules/settings.js', fn: 'renderUsersTab', tab: 'users' },
  telegram: { en: 'Telegram Bot Alerts', my: 'Telegram အသိပေးချက်', file: './modules/settings.js', fn: 'renderTelegramSettings', tab: 'telegram' },
  categories: { en: '3-Layer Categories', my: 'ကုန်ပစ္စည်းအမျိုးအစား (၃ ဆင့်)', file: './modules/settings.js', fn: 'renderCategoriesSettings', tab: 'categories' },
  'exp-categories': { en: 'Expense Categories', my: 'အသုံးစရိတ်အမျိုးအစား', file: './modules/settings.js', fn: 'renderExpenseCategories', tab: 'exp_cats' },
  'pay-methods': { en: 'Payment Methods', my: 'ငွေပေးချေမှုနည်းလမ်း', file: './modules/settings.js', fn: 'renderPaymentMethods', tab: 'payments' },
  'tax-tiers': { en: 'Tax Tiers', my: 'အခွန်နှုန်းထားများ', file: './modules/settings.js', fn: 'renderTaxTiers', tab: 'tax' },
  'pay-terms': { en: 'Payment Terms', my: 'ငွေချေကာလသတ်မှတ်ချက်', file: './modules/settings.js', fn: 'renderPaymentTerms', tab: 'terms' },
  'price-tiers': { en: 'Price Tiers', my: 'ဖောက်သည်အဆင့် နှင့် လျှော့ဈေး', file: './modules/settings.js', fn: 'renderPriceTiers', tab: 'tiers' },
  warehouses: { en: 'Warehouses', my: 'ဂိုဒေါင် / ဆိုင်ခွဲများ', file: './modules/settings.js', fn: 'renderWarehouses', tab: 'warehouses' },
  promotions: { en: 'Promotions', my: 'ပရိုမိုးရှင်းများ', file: './modules/settings.js', fn: 'renderPromotions', tab: 'promotions' },
  print: { en: 'Print & Barcode Setup', my: 'ဘောက်ချာ နှင့် ဘားကုတ်ပုံစံ', file: './modules/settings.js', fn: 'renderPrintSettings', tab: 'print' },
  activity: { en: 'Activity Logs', my: 'လုပ်ဆောင်ချက်မှတ်တမ်း', file: './modules/settings.js', fn: 'renderActivityLog', tab: 'activity' },
  backup: { en: 'Backup & Currencies', my: 'Backup နှင့် ငွေကြေးလဲနှုန်း', file: './modules/settings.js', fn: 'renderBackupAudit', tab: 'backup' }
};

function isMy() {
  const cur = localStorage.getItem('erp_lang') || i18n?.lang || i18n?.currentLang || 'en';
  return cur === 'my' || cur === 'mm';
}

function lbl(obj) {
  return isMy() ? (obj.my || obj.en) : obj.en;
}

function hasPerm(perm) {
  const emp = window.ERP?.currentEmployee;
  if (!emp) return true;
  const perms = emp.permissions || [];
  return perms.includes('all') || perms.includes(perm);
}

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

function stopCameraStreams(root = document) {
  try {
    root.querySelectorAll('video').forEach(v => {
      try {
        const stream = v.srcObject;
        if (stream && typeof stream.getTracks === 'function') {
          stream.getTracks().forEach(t => t.stop());
        }
        v.srcObject = null;
      } catch (_) {}
    });
  } catch (_) {}
}

async function stopScannerSafe() {
  stopCameraStreams(document);
  try {
    const mod = await import('./core/scanner.js');
    if (mod?.Scanner?.stop) await mod.Scanner.stop();
    else if (mod?.Scanner?.close) await mod.Scanner.close();
  } catch (_) {}
}

function isTopLevelOverlay(el) {
  if (!el || el === document.body || el === document.documentElement) return false;
  const id = el.id || '';
  if (id === 'auth-screen' || id === 'sidebar-overlay') return false;
  // Never treat inner modal sub-containers (modal-body, modal-box, modal-title, etc.) as the overlay
  if (/-(body|box|title|header|footer|content)$/i.test(id)) return false;

  if (id === 'app-modal' || id === 'scanner-modal' || id === 'qr-modal' || id === 'barcode-modal') {
    return true;
  }
  return !!(el.classList?.contains('fixed') && el.classList?.contains('inset-0'));
}

function findEnclosingOverlay(el) {
  let cur = el;
  while (cur && cur !== document.body) {
    if (isTopLevelOverlay(cur)) return cur;
    cur = cur.parentElement;
  }
  return null;
}

function unhideInnerModalParts(overlayEl) {
  if (!overlayEl) return;
  overlayEl.querySelectorAll('#modal-body, #app-modal-body, #modal-box, #app-modal-box, #modal-title, #app-modal-title').forEach(part => {
    part.classList.remove('hidden');
  });
}

function hideOverlayElement(el) {
  if (!el || !isTopLevelOverlay(el)) return;
  stopCameraStreams(el);
  el.classList.add('hidden');
  el.classList.remove('flex');
}

function forceCloseModal(specificOverlay = null) {
  if (specificOverlay && isTopLevelOverlay(specificOverlay)) {
    hideOverlayElement(specificOverlay);
    if (/scan|qr|barcode/i.test(specificOverlay.id || specificOverlay.textContent || '')) {
      stopScannerSafe();
    }
    if (specificOverlay.id === 'app-modal') {
      try { Utils.closeModal?.(); } catch (_) {}
    }
    return;
  }

  try { Utils.closeModal?.(); } catch (_) {}
  ['app-modal', 'scanner-modal', 'qr-modal', 'barcode-modal'].forEach(id => {
    hideOverlayElement(document.getElementById(id));
  });
  document.querySelectorAll('.fixed.inset-0:not(.hidden)').forEach(m => {
    if (isTopLevelOverlay(m)) hideOverlayElement(m);
  });
  stopScannerSafe();
}

// Ensure inner modal body is never stuck hidden, and every open modal has a working X button
function ensureModalControls(overlayEl) {
  if (!overlayEl || overlayEl.classList.contains('hidden')) return;
  unhideInnerModalParts(overlayEl);

  const box = overlayEl.querySelector('#app-modal-box, #modal-box, .bg-white, .card') || overlayEl.firstElementChild;
  if (!box) return;

  if (getComputedStyle(box).position === 'static') {
    box.style.position = 'relative';
  }

  box.querySelectorAll('button').forEach(btn => {
    const txt = (btn.textContent || '').trim();
    const isX = /close/i.test(btn.id || '') || btn.hasAttribute('data-close-modal') || !!btn.querySelector('.fa-xmark,.fa-times,.fa-close') || /^[×✕x]$/i.test(txt);
    const isCancel = /^cancel$/i.test(txt) || /^close$/i.test(txt);
    if ((isX || isCancel) && !btn.dataset.erpCloseWired) {
      btn.dataset.erpCloseWired = '1';
      btn.type = 'button';
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        forceCloseModal(overlayEl);
      });
    }
  });

  const hasX = [...box.querySelectorAll('button')].some(b => {
    const txt = (b.textContent || '').trim();
    return b.dataset.erpAutoX === '1' || /close/i.test(b.id || '') || !!b.querySelector('.fa-xmark,.fa-times,.fa-close') || /^[×✕x]$/i.test(txt);
  });

  if (!hasX) {
    const xBtn = document.createElement('button');
    xBtn.type = 'button';
    xBtn.dataset.erpAutoX = '1';
    xBtn.setAttribute('aria-label', 'Close');
    xBtn.title = 'Close (Esc)';
    xBtn.className = 'absolute top-3 right-3 z-50 w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition';
    xBtn.innerHTML = '<i class="fa-solid fa-xmark text-base"></i>';
    xBtn.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      forceCloseModal(overlayEl);
    };
    box.appendChild(xBtn);
  }
}

function observeModals() {
  if (document.body.dataset.modalObserverBound) return;
  document.body.dataset.modalObserverBound = '1';

  const scanOpenModals = () => {
    document.querySelectorAll('#app-modal, #scanner-modal, #qr-modal, #barcode-modal, .fixed.inset-0').forEach(m => {
      if (isTopLevelOverlay(m) && !m.classList.contains('hidden')) {
        ensureModalControls(m);
      }
    });
  };

  const obs = new MutationObserver(() => scanOpenModals());
  obs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  scanOpenModals();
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
  closeModal: () => forceCloseModal(),
  navigate: (route) => navigate(route),
  refreshHeader: () => syncBrandAndCurrencies(),
  reloadHeader: () => syncBrandAndCurrencies()
};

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

function findInstallButton() {
  return getEl('btn-install-pwa', 'install-btn', 'pwa-install-btn', 'btn-install')
    || [...document.querySelectorAll('header button, #sidebar button')].find(b =>
      /install/i.test(b.textContent || '')
    );
}

function findLogoutButton() {
  return getEl('btn-logout', 'logout-btn', 'sidebar-logout')
    || [...document.querySelectorAll('#sidebar button, aside button')].find(b =>
      b.querySelector('.fa-right-from-bracket, .fa-arrow-right-from-bracket, .fa-sign-out-alt, .fa-power-off')
      || /logout|sign\s*out/i.test((b.title || '') + ' ' + (b.getAttribute('aria-label') || ''))
    );
}

function isStandalonePWA() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function updateInstallButtonState() {
  let btn = findInstallButton();
  if (isStandalonePWA()) {
    if (btn) btn.classList.add('hidden');
    return;
  }

  if (!btn) {
    const syncBtn = findSyncButton();
    const headerRight = syncBtn?.parentElement;
    if (headerRight) {
      btn = document.createElement('button');
      btn.id = 'btn-install-pwa';
      btn.type = 'button';
      btn.className = 'btn-secondary text-xs py-1.5 px-2.5 flex items-center gap-1.5 text-blue-700 border-blue-200 bg-blue-50/70 hover:bg-blue-100';
      btn.innerHTML = '<i class="fa-solid fa-download"></i><span class="hidden sm:inline">Install App</span>';
      headerRight.insertBefore(btn, syncBtn);
    }
  }

  if (btn) {
    btn.classList.remove('hidden');
    btn.onclick = async () => {
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        if (choice?.outcome === 'accepted') {
          deferredInstallPrompt = null;
          btn.classList.add('hidden');
        }
      } else {
        Utils.toast('Browser ညာအပေါ်ထောင့် Address Bar ရှိ Install icon (သို့) Menu -> Install App ကို နှိပ်၍ ထည့်သွင်းနိုင်ပါသည်။', 'info');
      }
    };
  }
}

function styleLogoContainer(wrap, logoUrl, sizePx = 56) {
  if (!wrap) return;
  wrap.classList.remove(
    'bg-blue-600', 'bg-blue-500', 'bg-blue-700', 'bg-indigo-600', 'bg-sky-600',
    'text-white', 'w-8', 'h-8', 'w-9', 'h-9', 'w-10', 'h-10', 'w-11', 'h-11', 'w-12', 'h-12'
  );
  wrap.classList.add(
    'bg-white', 'p-1.5', 'rounded-2xl', 'shadow-sm', 'border', 'border-slate-200',
    'shrink-0', 'flex', 'items-center', 'justify-center', 'overflow-hidden'
  );
  wrap.style.backgroundColor = '#ffffff';
  wrap.style.width = sizePx + 'px';
  wrap.style.height = sizePx + 'px';

  if (logoUrl) {
    if (wrap.tagName === 'IMG') wrap.src = logoUrl;
    else wrap.innerHTML = '<img src="' + logoUrl + '" alt="Logo" class="w-full h-full object-contain" />';
  }
}

function applyBrandToDOM(brand) {
  if (!brand) return;
  lastKnownBrand = brand;
  const compName = brand.companyName || 'SmartBiz ERP';
  const nameEl = getEl('sidebar-company-name', 'brand-name', 'company-name');
  const authNameEl = getEl('auth-company-name');
  const verEl = getEl('brand-version', 'app-version') || nameEl?.nextElementSibling;
  const authVerEl = authNameEl?.nextElementSibling;
  const logoWrap = getEl('sidebar-logo-wrap', 'brand-logo', 'company-logo');
  const authLogoWrap = getEl('auth-logo-wrap');

  if (nameEl) nameEl.textContent = compName;
  if (authNameEl) authNameEl.textContent = compName;
  if (verEl && /v\d|cloud/i.test(verEl.textContent || '')) verEl.textContent = APP_VERSION;
  if (authVerEl && /version\s*1/i.test(authVerEl.textContent || '')) {
    authVerEl.textContent = authVerEl.textContent.replace(/Version\s*1\.\d+/i, 'Version 2.0');
  }

  styleLogoContainer(logoWrap, brand.logoUrl, 56);
  styleLogoContainer(authLogoWrap, brand.logoUrl, 80);
}

function saveBrandCache(brand) {
  if (!brand) return;
  lastKnownBrand = brand;
  try { localStorage.setItem(BRAND_CACHE_KEY, JSON.stringify(brand)); } catch (_) {}
}

function applyCachedBrand() {
  try {
    const raw = localStorage.getItem(BRAND_CACHE_KEY);
    if (raw) {
      applyBrandToDOM(JSON.parse(raw));
      return;
    }
  } catch (_) {}
  if (lastKnownBrand) applyBrandToDOM(lastKnownBrand);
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
    const grpBtnCls = isActiveGrp || isOpen
      ? 'bg-blue-950/70 text-white border border-blue-700/60 shadow-sm'
      : 'bg-slate-900/50 text-slate-200 border border-slate-800/90 hover:bg-slate-800/80';

    const itemsHtml = visibleItems.map(it => {
      const active = it.id === currentRoute;
      const btnCls = active
        ? 'bg-blue-600 text-white font-bold shadow-md shadow-blue-600/30'
        : 'text-slate-400 hover:text-white hover:bg-slate-800/70';
      const icoCls = active ? 'text-white' : 'text-slate-400';
      return '<button type="button" data-route="' + it.id + '" class="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] transition ' + btnCls + '">'
        + '<i class="fa-solid ' + it.icon + ' w-4 text-center ' + icoCls + '"></i>'
        + '<span class="truncate">' + lbl(it) + '</span></button>';
    }).join('');

    htmlParts.push(
      '<div class="mb-2.5">'
      + '<button type="button" data-grp-toggle="' + g.id + '" class="w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-[13px] font-bold transition ' + grpBtnCls + '">'
      + '<span class="flex items-center gap-3"><i class="fa-solid ' + g.icon + ' w-4 text-center text-blue-400"></i>' + lbl(g) + '</span>'
      + '<i class="fa-solid ' + (isOpen ? 'fa-chevron-down' : 'fa-chevron-right') + ' text-[11px] text-slate-400"></i>'
      + '</button>'
      + '<div data-grp-body="' + g.id + '" class="mt-2 ml-4 pl-3 border-l border-slate-700/80 space-y-1 ' + (isOpen ? '' : 'hidden') + '">'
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
        + '<span class="truncate max-w-full">' + lbl(it).split(' ')[0] + '</span></button>';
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
  const target = ROUTES[routeId] ? routeId : 'dashboard';
  const cfg = ROUTES[target];
  currentRoute = target;

  const parent = MENU_GROUPS.find(g => g.items.some(i => i.id === target));
  if (parent) parent.open = true;
  renderSidebar();

  const titleEl = getEl('page-title');
  if (titleEl) titleEl.textContent = lbl(cfg);

  const main = getEl('main-content', 'app-content', 'view-container');
  if (!main) return;

  main.innerHTML = '<div class="card p-10 text-center text-slate-400 text-xs">'
    + '<i class="fa-solid fa-spinner fa-spin text-blue-600 text-lg mb-2"></i>'
    + '<div>Loading ' + lbl(cfg) + '...</div></div>';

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
    const brand = {
      companyName: s.companyName || 'SmartBiz ERP',
      logoUrl: s.logoUrl || ''
    };
    saveBrandCache(brand);
    applyBrandToDOM(brand);

    const currencies = Array.isArray(s.currencies) && s.currencies.length
      ? s.currencies
      : [
          { code: 'MMK', symbol: 'Ks', rate: 1 },
          { code: 'USD', symbol: '$', rate: 4500 },
          { code: 'THB', symbol: '฿', rate: 130 }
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
      if (!q || has(r.en, r.my, id)) {
        hits.push({ badge: 'Menu', label: lbl(r), sub: id, route: id });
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
        forceCloseModal();
        if (hit && hit.route) navigate(hit.route);
      };
    });
  };

  inp.oninput = runSearch;
  runSearch();
  setTimeout(() => inp.focus(), 50);
}

function applyLanguage(nextLang) {
  try {
    localStorage.setItem('erp_lang', nextLang);
    localStorage.setItem('lang', nextLang);
  } catch (_) {}

  if (i18n) {
    if (typeof i18n.setLang === 'function') i18n.setLang(nextLang);
    else if (typeof i18n.setLanguage === 'function') i18n.setLanguage(nextLang);
    i18n.lang = nextLang;
    i18n.currentLang = nextLang;
  }

  document.querySelectorAll('[data-i18n]').forEach(el => {
    const k = el.getAttribute('data-i18n');
    const val = i18n?.t?.(k);
    if (val && val !== k) el.textContent = val;
  });

  const langBtn = findLangButton();
  if (langBtn) langBtn.textContent = nextLang === 'my' ? 'မြန်မာ' : 'EN';
}

function bindGlobalModalClose() {
  if (document.body.dataset.modalCloseBound) return;
  document.body.dataset.modalCloseBound = '1';

  document.addEventListener('click', (e) => {
    // Only close when clicking the outer backdrop directly
    if (isTopLevelOverlay(e.target) && !e.target.classList.contains('hidden')) {
      forceCloseModal(e.target);
      return;
    }

    const btn = e.target.closest('button, [data-close-modal]');
    if (!btn) return;

    const overlay = findEnclosingOverlay(btn);
    if (!overlay || overlay.classList.contains('hidden')) return;

    const txt = (btn.textContent || '').trim();
    const isCloseBtn =
      /close/i.test(btn.id || '') ||
      btn.hasAttribute('data-close-modal') ||
      btn.classList.contains('modal-close') ||
      !!btn.querySelector('.fa-xmark, .fa-times, .fa-close') ||
      /^[×✕x]$/i.test(txt) ||
      /^cancel$/i.test(txt);

    if (isCloseBtn) {
      e.preventDefault();
      forceCloseModal(overlay);
    }
  }, true);

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.fixed.inset-0:not(.hidden)').forEach(m => {
        if (isTopLevelOverlay(m)) forceCloseModal(m);
      });
    }
  });
}

function bindTopbarAndPWA() {
  bindGlobalModalClose();
  observeModals();
  updateInstallButtonState();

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
    langBtn.textContent = isMy() ? 'မြန်မာ' : 'EN';
    langBtn.onclick = () => {
      const next = isMy() ? 'en' : 'my';
      applyLanguage(next);
      renderSidebar();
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
      const savedBrand = lastKnownBrand;
      DB.clearCache?.();
      saveBrandCache(savedBrand);
      if (Auth.logout) await Auth.logout();
      applyCachedBrand();
    };
  }
}

async function startApp(employee) {
  window.ERP.currentEmployee = employee || {
    name: 'Admin Owner', tier: 'Owner / Admin', permissions: ['all'],
    allowedWarehouses: ['all'],
    canEditDelete: true, viewCostPrice: true, viewPnL: true, viewGPMargin: true
  };

  applyLanguage(isMy() ? 'my' : 'en');
  updateSidebarUserDisplay(window.ERP.currentEmployee);
  await syncBrandAndCurrencies();
  bindTopbarAndPWA();

  const firstRoute = hasPerm('dashboard')
    ? 'dashboard'
    : (MENU_GROUPS.flatMap(g => g.items).find(i => hasPerm(i.perm))?.id || 'dashboard');
  await navigate(firstRoute);
}

document.addEventListener('DOMContentLoaded', () => {
  bindGlobalModalClose();
  observeModals();
  applyCachedBrand();
  if (Auth && typeof Auth.init === 'function') {
    Auth.init((emp) => startApp(emp));
  } else {
    startApp(null);
  }
});
// === END OF app.js ===
