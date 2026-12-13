import { DB } from './db.js';
import { Utils } from './utils.js';

export const CreditEngine = {
  getCustomerDue(customer, sales = []) {
    if (!customer) return 0;
    const cusId = String(customer.id || '').trim();
    const cusName = String(customer.name || '').trim().toLowerCase();

    return sales.reduce((sum, s) => {
      const due = Math.max(0, Number(s.dueAmount || 0));
      if (!due) return sum;
      const matchId = cusId && String(s.customerId || '').trim() === cusId;
      const matchName = cusName && String(s.customerName || '').trim().toLowerCase() === cusName;
      return (matchId || matchName) ? sum + due : sum;
    }, 0);
  },

  async checkCustomerCredit({ customerId, customerName = '', addAmount = 0 }) {
    const [customers, sales] = await Promise.all([
      DB.getAll('customers'),
      DB.getAll('sales')
    ]);

    const customer = customers.find(c =>
      (customerId && String(c.id) === String(customerId)) ||
      (customerName && String(c.name || '').trim().toLowerCase() === String(customerName).trim().toLowerCase())
    );

    const extra = Math.max(0, Number(addAmount || 0));
    const limit = Number(customer?.creditLimit || 0);
    const currentDue = this.getCustomerDue(customer, sales);
    const projectedDue = currentDue + extra;
    const hasLimit = limit > 0;
    const exceeded = hasLimit && projectedDue > limit;
    const remaining = hasLimit ? limit - projectedDue : Infinity;

    return {
      found: !!customer,
      customer,
      hasLimit,
      creditLimit: limit,
      currentDue,
      addAmount: extra,
      projectedDue,
      exceeded,
      remaining
    };
  },

  async assertCustomerCredit({ customerId, customerName = '', addAmount = 0, allowOverride = false }) {
    const status = await this.checkCustomerCredit({ customerId, customerName, addAmount });
    if (status.exceeded && !allowOverride) {
      throw new Error(
        `Credit limit exceeded for ${status.customer?.name || customerName || 'Customer'}: ` +
        `Limit ${Utils.formatMoney(status.creditLimit)}, Projected Due ${Utils.formatMoney(status.projectedDue)} ` +
        `(Over by ${Utils.formatMoney(status.projectedDue - status.creditLimit)}).`
      );
    }
    return status;
  },

  async getSummary() {
    const [customers, sales] = await Promise.all([
      DB.getAll('customers'),
      DB.getAll('sales')
    ]);

    let totalCreditLimit = 0;
    let totalDue = 0;
    let overLimitCount = 0;

    for (const c of customers) {
      const limit = Number(c.creditLimit || 0);
      const due = this.getCustomerDue(c, sales);
      if (limit > 0) totalCreditLimit += limit;
      totalDue += due;
      if (limit > 0 && due > limit) overLimitCount++;
    }

    return {
      totalCustomers: customers.length,
      totalCreditLimit,
      totalDue,
      overLimitCount
    };
  }
};

export const CreditGuard = CreditEngine;
// === END OF credit.js ===
