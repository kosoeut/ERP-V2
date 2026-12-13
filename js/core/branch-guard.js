export const BranchGuard = {
  isGlobalAdmin(emp = window.ERP?.currentEmployee) {
    if (!emp) return true;
    const perms = emp.permissions || [];
    if (perms.includes('all')) return true;
    const allowed = emp.allowedWarehouses;
    return !Array.isArray(allowed) || allowed.length === 0 || allowed.includes('all');
  },

  getAllowedWarehouseIds(emp = window.ERP?.currentEmployee) {
    if (this.isGlobalAdmin(emp)) return null; // null = unrestricted (all branches)
    return (emp.allowedWarehouses || []).map(String);
  },

  canAccessWarehouse(whId, emp = window.ERP?.currentEmployee) {
    if (!whId) return true;
    const allowed = this.getAllowedWarehouseIds(emp);
    if (allowed === null) return true;
    return allowed.includes(String(whId));
  },

  filterWarehouses(warehouses = [], emp = window.ERP?.currentEmployee) {
    const allowed = this.getAllowedWarehouseIds(emp);
    if (allowed === null) return warehouses;
    return warehouses.filter(w => allowed.includes(String(w.id)));
  },

  getDefaultWarehouseId(warehouses = [], emp = window.ERP?.currentEmployee) {
    const visible = this.filterWarehouses(warehouses, emp);
    return visible[0]?.id || warehouses[0]?.id || '';
  },

  // Filters sales, purchases, deliveries, transfers, adjustments, serials by branch access
  filterRecords(records = [], options = {}) {
    const { whField = 'warehouseId', emp = window.ERP?.currentEmployee } = options;
    const allowed = this.getAllowedWarehouseIds(emp);
    if (allowed === null) return records;

    return records.filter(rec => {
      if (!rec) return false;

      // Transfers: visible if user has access to either source or destination branch
      if (rec.fromId || rec.toId) {
        return allowed.includes(String(rec.fromId)) || allowed.includes(String(rec.toId));
      }

      // Multi-item records (sales, deliveries, adjustments)
      if (Array.isArray(rec.items) && rec.items.some(i => i.warehouseId)) {
        return rec.items.some(i => allowed.includes(String(i.warehouseId)));
      }

      // Single-warehouse records (purchases, serials, legacy adjustments)
      const val = rec[whField];
      if (!val) return true;
      return allowed.includes(String(val));
    });
  },

  // Sums product stock only across branches the current user is allowed to view
  getVisibleProductStock(product, warehouses = [], emp = window.ERP?.currentEmployee) {
    const visibleWhs = this.filterWarehouses(warehouses, emp);
    return visibleWhs.reduce((sum, w) => sum + Number(product?.stock?.[w.id] || 0), 0);
  },

  assertWarehouseAccess(whId, emp = window.ERP?.currentEmployee) {
    if (!this.canAccessWarehouse(whId, emp)) {
      throw new Error('Access denied: You are not assigned to this branch/warehouse.');
    }
  }
};
// === END OF branch-guard.js ===
