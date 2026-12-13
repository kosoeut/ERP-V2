import { DB } from './db.js';
import { Utils } from './utils.js';

export const TelegramAlert = {
  async getConfig() {
    const list = await DB.getAll('telegramConfig');
    const cfg = list[0] || {};
    return {
      id: cfg.id || 'tg_main',
      botToken: String(cfg.botToken || '').trim(),
      chatId: String(cfg.chatId || '').trim(),
      enabled: cfg.enabled !== false,
      onNewSale: cfg.onNewSale !== false,
      onLowStock: cfg.onLowStock !== false,
      onDailyClosing: cfg.onDailyClosing !== false
    };
  },

  async saveConfig(data) {
    const current = await this.getConfig();
    return DB.save('telegramConfig', {
      ...current,
      ...data,
      botToken: String(data.botToken ?? current.botToken ?? '').trim(),
      chatId: String(data.chatId ?? current.chatId ?? '').trim()
    });
  },

  async sendMessage(text, overrideCfg = null) {
    const cfg = overrideCfg || (await this.getConfig());
    if (!cfg.enabled) return { ok: false, skipped: true, reason: 'Telegram alerts disabled' };
    if (!cfg.botToken || !cfg.chatId) {
      throw new Error('Telegram Bot Token and Chat ID are required.');
    }

    const url = `https://api.telegram.org/bot${encodeURIComponent(cfg.botToken)}/sendMessage`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: cfg.chatId,
        text,
        parse_mode: 'HTML'
      })
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      throw new Error(data.description || `Telegram HTTP ${res.status}`);
    }
    return { ok: true, data };
  },

  async notifySale(sale) {
    const cfg = await this.getConfig();
    if (!cfg.enabled || !cfg.onNewSale || !cfg.botToken || !cfg.chatId) return false;
    const msg =
      `<b>New Sales Order</b>\n` +
      `Invoice: <code>${sale.invoiceNo || '-'}</code>\n` +
      `Customer: ${sale.customerName || '-'}\n` +
      `Total: <b>${Utils.formatMoney(sale.grandTotal || 0)}</b>\n` +
      `Payment: ${sale.paymentStatus || 'Paid'} (Due: ${Utils.formatMoney(sale.dueAmount || 0)})`;
    await this.sendMessage(msg, cfg);
    return true;
  },

  async openConfigModal() {
    const cfg = await this.getConfig();
    Utils.openModal('Telegram Bot Alerts Settings', `
      <form id="tg-cfg-form" class="space-y-3 text-xs">
        <div>
          <label class="font-bold block mb-1">Bot Token</label>
          <input name="botToken" value="${cfg.botToken}" class="input-field font-mono" placeholder="123456789:ABCdefGhIJKlmNoPQRsTUVwxyZ" />
        </div>
        <div>
          <label class="font-bold block mb-1">Chat ID / Group ID</label>
          <input name="chatId" value="${cfg.chatId}" class="input-field font-mono" placeholder="-1001234567890" />
        </div>
        <div class="space-y-1.5 pt-1">
          <label class="flex items-center gap-2"><input type="checkbox" name="enabled" ${cfg.enabled ? 'checked' : ''} /> Enable Telegram Notifications</label>
          <label class="flex items-center gap-2"><input type="checkbox" name="onNewSale" ${cfg.onNewSale ? 'checked' : ''} /> Alert on New Sales Order</label>
          <label class="flex items-center gap-2"><input type="checkbox" name="onLowStock" ${cfg.onLowStock ? 'checked' : ''} /> Alert on Low Stock</label>
          <label class="flex items-center gap-2"><input type="checkbox" name="onDailyClosing" ${cfg.onDailyClosing ? 'checked' : ''} /> Alert on Daily Cash Closing</label>
        </div>
        <div class="flex justify-between items-center pt-3">
          <button type="button" id="tg-test-btn" class="btn-secondary">Send Test Message</button>
          <div class="flex gap-2">
            <button type="button" onclick="window.ERP.closeModal()" class="btn-secondary">Cancel</button>
            <button type="submit" class="btn-primary">Save Settings</button>
          </div>
        </div>
      </form>
    `, 'md');

    const form = document.getElementById('tg-cfg-form');
    const readForm = () => {
      const fd = new FormData(form);
      return {
        botToken: String(fd.get('botToken') || '').trim(),
        chatId: String(fd.get('chatId') || '').trim(),
        enabled: fd.get('enabled') === 'on',
        onNewSale: fd.get('onNewSale') === 'on',
        onLowStock: fd.get('onLowStock') === 'on',
        onDailyClosing: fd.get('onDailyClosing') === 'on'
      };
    };

    document.getElementById('tg-test-btn').onclick = async () => {
      try {
        const draft = readForm();
        await this.sendMessage(`<b>SmartBiz ERP v2.0</b>\nTest alert sent at ${new Date().toLocaleString()}.`, { ...draft, enabled: true });
        Utils.toast('Test message sent to Telegram!');
      } catch (err) {
        Utils.toast('Telegram test failed: ' + err.message, 'error');
      }
    };

    form.onsubmit = async (e) => {
      e.preventDefault();
      try {
        await this.saveConfig(readForm());
        Utils.closeModal();
        Utils.toast('Telegram settings saved!');
      } catch (err) {
        Utils.toast(err.message, 'error');
      }
    };
  }
};
// === END OF telegram.js ===
