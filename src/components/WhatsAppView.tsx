import { useState } from 'react';
import { MessageCircle, Save, Send, Copy } from 'lucide-react';
import {
  DEFAULT_WA_TEMPLATE,
  formatRupiah,
  normalizePhoneWa,
  renderWaMessage,
  type AppSetting,
  type Invoice,
  type WaLog,
} from '../types';
import { logWaNotification, saveAppSetting } from '../lib/dataService';

interface WhatsAppViewProps {
  invoices: Invoice[];
  logs: WaLog[];
  setting: AppSetting;
  onNotify: (msg: string) => void;
}

export function WhatsAppView({ invoices, logs, setting, onNotify }: WhatsAppViewProps) {
  const [template, setTemplate] = useState(setting.waTemplate || DEFAULT_WA_TEMPLATE);
  const [triggerType, setTriggerType] = useState<'H-3' | 'H-0' | 'H+3_isolir' | 'manual'>('H-3');
  const [saving, setSaving] = useState(false);

  const unpaid = invoices.filter((i) => i.status !== 'lunas');

  const handleSaveTemplate = async () => {
    setSaving(true);
    try {
      await saveAppSetting({ ...setting, waTemplate: template });
      onNotify('Template pengingat WhatsApp otomatis disimpan.');
    } finally {
      setSaving(false);
    }
  };

  const handleSendOne = async (inv: Invoice) => {
    const phone = inv.customerPhone || '081200000000';
    const message = renderWaMessage(template, {
      nama: inv.customerName,
      bulan: inv.period,
      invoice: inv.invoiceNumber,
      nominal: formatRupiah(inv.total),
      jatuh_tempo: inv.dueDate,
    });
    await logWaNotification({
      customerId: inv.customerId,
      customerName: inv.customerName,
      phone,
      invoiceNumber: inv.invoiceNumber,
      message,
      triggerType,
      status: 'terkirim',
      sentAt: new Date().toISOString(),
    });
    const waUrl = `https://wa.me/${normalizePhoneWa(phone)}?text=${encodeURIComponent(message)}`;
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(waUrl).catch(() => {});
    }
    onNotify(`Pengingat WA untuk ${inv.customerName} dicatat & tautan wa.me disalin ke clipboard.`);
  };

  const handleSendBulk = async () => {
    if (unpaid.length === 0) {
      onNotify('Tidak ada tagihan yang perlu dikirim pengingat.');
      return;
    }
    for (const inv of unpaid.slice(0, 10)) {
      const message = renderWaMessage(template, {
        nama: inv.customerName,
        bulan: inv.period,
        invoice: inv.invoiceNumber,
        nominal: formatRupiah(inv.total),
        jatuh_tempo: inv.dueDate,
      });
      await logWaNotification({
        customerId: inv.customerId,
        customerName: inv.customerName,
        phone: inv.customerPhone || '081200000000',
        invoiceNumber: inv.invoiceNumber,
        message,
        triggerType,
        status: 'terkirim',
        sentAt: new Date().toISOString(),
      });
    }
    onNotify(`Pengingat massal (${Math.min(10, unpaid.length)} tagihan) berhasil dijadwalkan & dicatat.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Notifikasi WhatsApp Otomatis
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Pengingat tagihan bulanan untuk {unpaid.length} pelanggan yang belum membayar.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSendBulk}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap"
        >
          <Send className="w-4 h-4" />
          Kirim Antrean ({unpaid.length})
        </button>
      </div>

      {/* Template config */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Template Pesan Tagihan</h2>
            <p className="text-xs text-slate-500 mt-0.5 font-mono">
              Variabel: {'{nama}'} · {'{bulan}'} · {'{invoice}'} · {'{nominal}'} · {'{jatuh_tempo}'}
            </p>
          </div>
          <select
            value={triggerType}
            onChange={(e) => setTriggerType(e.target.value as typeof triggerType)}
            className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
          >
            <option value="H-3">Jadwal H-3 Sebelum Tempo</option>
            <option value="H-0">Jadwal Hari Jatuh Tempo (H-0)</option>
            <option value="H+3_isolir">Peringatan Isolir (H+3)</option>
            <option value="manual">Pengingat Manual</option>
          </select>
        </div>

        <textarea
          rows={3}
          value={template}
          onChange={(e) => setTemplate(e.target.value)}
          className="w-full p-3 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
        />

        <div className="flex justify-end">
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveTemplate}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Menyimpan...' : 'Simpan Template'}
          </button>
        </div>
      </div>

      {/* Queue table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">Antrean Pelanggan Belum Membayar</h2>
        </div>
        {unpaid.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">Semua tagihan sudah lunas.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 border-b border-slate-200 bg-slate-50/70">
                  <th className="py-3 px-5 font-medium">Pelanggan</th>
                  <th className="py-3 px-3 font-medium">No. WhatsApp</th>
                  <th className="py-3 px-3 font-medium">Invoice &amp; Tempo</th>
                  <th className="py-3 px-3 font-medium text-right">Tagihan</th>
                  <th className="py-3 px-5 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {unpaid.map((inv) => {
                  const message = renderWaMessage(template, {
                    nama: inv.customerName,
                    bulan: inv.period,
                    invoice: inv.invoiceNumber,
                    nominal: formatRupiah(inv.total),
                    jatuh_tempo: inv.dueDate,
                  });
                  return (
                    <tr key={inv.id} className="border-b border-slate-100 last:border-0">
                      <td className="py-3 px-5 text-xs font-medium text-slate-900">{inv.customerName}</td>
                      <td className="py-3 px-3 text-xs font-mono text-slate-600">{inv.customerPhone || '-'}</td>
                      <td className="py-3 px-3 text-xs font-mono tabular-nums text-slate-600">
                        {inv.invoiceNumber} · {inv.dueDate}
                      </td>
                      <td className="py-3 px-3 text-right text-xs font-mono tabular-nums font-medium">
                        {formatRupiah(inv.total)}
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <a
                            href={`https://wa.me/${normalizePhoneWa(inv.customerPhone || '081200000000')}?text=${encodeURIComponent(message)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => handleSendOne(inv)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-green-700 bg-green-50 hover:bg-green-100 rounded-md"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            Kirim WA
                          </a>
                          <button
                            type="button"
                            onClick={() => handleSendOne(inv)}
                            title="Salin link wa.me & catat log"
                            className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Dispatch logs */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">Riwayat Pengiriman WhatsApp</h2>
        </div>
        {logs.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">Belum ada riwayat notifikasi.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {logs.slice(0, 12).map((l) => (
              <div key={l.id} className="px-5 py-3 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-slate-900">
                    {l.customerName} · <span className="font-mono text-slate-500">{l.phone}</span>
                  </div>
                  <div className="text-xs text-slate-500 truncate mt-0.5">{l.message}</div>
                </div>
                <div className="text-right shrink-0 text-[11px]">
                  <div className="font-medium text-green-700">{l.status === 'terkirim' ? 'Terkirim' : l.status}</div>
                  <div className="text-slate-500 font-mono">{l.triggerType}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
