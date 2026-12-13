import { DB } from './db.js';
import { Utils } from './utils.js';
import { Audit } from './audit.js';

export const CashbookEngine = {
  async loadLedger({ fromDate = '', toDate = '', account = '' } = {}) {
    const [payMethods, payments, expenses, manualEntries, closings] = await Promise.all([
      DB.getAll('paymentMethods'),
      DB.getAll('payments'),
      DB.getAll('expenses'),
      DB.getAll('cashbookEntries'),
      DB.getAll('dailyClosings')
    ]);

    const accounts = payMethods
      .filter(m => m.active !== false && String(m.type || '').toLowerCase() !== 'credit')
      .map(m => m.name);

    const rows = [];

    // 1. Sales / Purchase / Return Payments
    for (const p of payments) {
      if (!p.method || String(p.method).toLowerCase().includes('credit')) continue;
      const isIn = p.direction === 'IN';
      rows.push({
        id: `pay_${p.id}`,
        date: p.date || Utils.today(),
        refNo: p.refNo || '-',
        account: p.method,
        source: isIn ? 'Payment In' : 'Payment Out',
        description: `${p.partyName || '-'}${p.note ? ' — ' + p.note : ''}`,
        inAmt: isIn ? Number(p.amount || 0) : 0,
        outAmt: isIn ? 0 : Number(p.amount || 0),
        removable: false
      });
    }

    // 2. Operating Expenses
    for (const ex of expenses) {
      const acc = ex.paymentMethod || ex.method || accounts[0] || 'Cash';
      if (String(acc).toLowerCase().includes('credit')) continue;
      rows.push({
        id: `exp_${ex.id}`,
        date: ex.date || Utils.today(),
        refNo: ex.voucherNo || ex.id,
        account: acc,
        source: 'Expense',
        description: `${ex.category || 'Expense'}${ex.note || ex.description ? ' — ' + (ex.note || ex.description) : ''}`,
        inAmt: 0,
        outAmt: Number(ex.amount || 0),
        removable: false
      });
    }

    // 3. Manual Cashbook Entries (Opening Balance, Deposits, Inter-Account Transfers)
    for (const m of manualEntries) {
      rows.push({
        id: m.id,
        rawId: m.id,
        date: m.date || Utils.today(),
        refNo: m.refNo || m.id,
        account: m.account || accounts[0] || 'Cash',
        source: m.entryType || 'Manual',
        description: m.note || '-',
        inAmt: m.direction === 'IN' ? Number(m.amount || 0) : 0,
        outAmt: m.direction === 'OUT' ? Number(m.amount || 0) : 0,
        removable: true
      });
    }

    rows.sort((a, b) => (a.date || '').localeCompare(b.date || '') || String(a.refNo).localeCompare(String(b.refNo)));

    // Compute per-account overall balances & running balance
    const accountTotals = {};
    accounts.forEach(a => { accountTotals[a] = { inAmt: 0, outAmt: 0, balance: 0 }; });

    let running = 0;
    const enriched = [];
    for (const r of rows) {
      if (!accountTotals[r.account]) accountTotals[r.account] = { inAmt: 0, outAmt: 0, balance: 0 };
      accountTotals[r.account].inAmt += r.inAmt;
      accountTotals[r.account].outAmt += r.outAmt;
      accountTotals[r.account].balance += (r.inAmt - r.outAmt);

      if (account && r.account !== account) continue;
      if (fromDate && r.date < fromDate) continue;
      if (toDate && r.date > toDate) continue;

      running += (r.inAmt - r.outAmt);
      enriched.push({ ...r, runningBalance: running });
    }

    const totalIn = enriched.reduce((s, r) => s + r.inAmt, 0);
    const totalOut = enriched.reduce((s, r) => s + r.outAmt, 0);
    const grandBalance = Object.values(accountTotals).reduce((s, a) => s + a.balance, 0);

    return {
      accounts: Object.keys(accountTotals),
      accountTotals,
      ledger: enriched,
      closings: closings.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '')),
      summary: { totalIn, totalOut, netFlow: totalIn - totalOut, grandBalance }
    };
  },

  async addManualEntry({ date, account, direction, amount, entryType = 'Manual', note = '' }) {
    const refNo = Utils.genDocNo('CB');
    const saved = await DB.save('cashbookEntries', {
      refNo, date: date || Utils.today(), account, direction,
      amount: Math.abs(Number(amount || 0)), entryType, note: note.trim()
    });
    await Audit.log('CASHBOOK_ENTRY', 'accounts', `${refNo} ${direction} ${account}: ${saved.amount}`);
    return saved;
  },

  async transferBetweenAccounts({ date, fromAccount, toAccount, amount, note = '' }) {
    const amt = Math.abs(Number(amount || 0));
    if (!fromAccount || !toAccount || fromAccount === toAccount || amt <= 0) {
      throw new Error('Select two different accounts and amount > 0');
    }
    const refNo = Utils.genDocNo('CTR');
    const d = date || Utils.today();
    const remark = note.trim() ? ` (${note.trim()})` : '';
    await DB.save('cashbookEntries', {
      refNo, date: d, account: fromAccount, direction: 'OUT',
      amount: amt, entryType: 'Transfer Out', note: `Transfer to ${toAccount}${remark}`
    });
    await DB.save('cashbookEntries', {
      refNo, date: d, account: toAccount, direction: 'IN',
      amount: amt, entryType: 'Transfer In', note: `Transfer from ${fromAccount}${remark}`
    });
    await Audit.log('CASHBOOK_TRANSFER', 'accounts', `${refNo}: ${fromAccount} -> ${toAccount} (${amt})`);
    return refNo;
  },

  async saveDailyClosing({ date, account, systemBalance, actualCounted, note = '' }) {
    const closingNo = Utils.genDocNo('CLS');
    const sys = Number(systemBalance || 0);
    const act = Number(actualCounted || 0);
    const variance = act - sys;
    const saved = await DB.save('dailyClosings', {
      closingNo,
      date: date || Utils.today(),
      account,
      systemBalance: sys,
      actualCounted: act,
      variance,
      closedBy: window.ERP?.currentEmployee?.name || 'Admin',
      note: note.trim()
    });
    await Audit.log('DAILY_CLOSING', 'accounts', `${closingNo} ${account} Variance: ${variance}`);
    return saved;
  }
};
// === END OF cashbook-engine.js ===
