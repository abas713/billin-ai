import { useMemo, useState } from 'react';
import { RefreshCw, Printer, CreditCard, Search, MessageCircle, Trash2 } from 'lucide-react';
import {
  formatMonthKey,
  formatRupiah,
  type Customer,
  type Invoice,
  type InvoiceStatus,
  type UserProfile,
} from '../types';
import { deleteDocByPath, generateMonthlyInvoices } from '../lib/dataService';

interface InvoicesViewProps {
  profile: UserProfile;
  customers: Customer[];
  invoices: Invoice[];
  onPayInvoice: (inv: Invoice) => void;
  onPrintInvoice: (inv: Invoice) => void;
  onSendWaReminder: (inv: Invoice) => void;
  onNotify: (msg: string) => void;
}

export function InvoicesView({
  profile,
  customers,
  invoices,
  onPayInvoice,
  onPrintInvoice,
  onSendWaReminder,
  onNotify,
}: InvoicesViewProps) {
  const [period, setPeriod] = useState(formatMonthKey());
  const [statusFilter, setStatusFilter] = useState<'semua' | InvoiceStatus>('semua');
  const [search, setSearch] = useState('');
  const [generating, setGenerating] = useState(false);

  const isAdmin = profile.role === 'admin';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter !== 'semua' && inv.status !== statusFilter) return false;
      if (!q) return true;
      return (
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.customerName.toLowerCase().includes(q) ||
        inv.period.toLowerCase().includes(q)
      );
    });
  }, [invoices, search, statusFilter]);

  const totals = useMemo(() => {
    return {
      lunas: filtered.filter((i) => i.status === 'lunas').reduce((a, b) => a + b.total, 0),
      belum: filtered.filter((i) => i.status !== 'lunas').reduce((a, b) => a + b.total, 0),
    };
  }, [filtered]);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const count = await generateMonthlyInvoices(customers, invoices, period);
      onNotify(
        count > 0
          ? `${count} invoice otomatis periode ${period} berhasil diterbitkan.`
          : `Semua pelanggan aktif sudah memiliki invoice untuk periode ${period}.`,
      );
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Invoice &amp; Tagihan Bulanan
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Terbayar: <span className="font-mono tabular-nums text-green-700 font-medium">{formatRupiah(totals.lunas)}</span>{' '}
            · Belum terbayar:{' '}
            <span className="font-mono tabular-nums text-amber-700 font-medium">{formatRupiah(totals.belum)}</span>
          </p>
        </div>

        {isAdmin && (
          <div className="flex items-center gap-2">
            <input
              type="month"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono"
            />
            <button
              type="button"
              onClick={handleGenerate}
              disabled={generating}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg whitespace-nowrap"
            >
              <RefreshCw className={`w-4 h-4 ${generating ? 'animate-spin' : ''}`} />
              Terbitkan Otomatis
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-xs">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari no. invoice atau pelanggan..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
          {(['semua', 'belum_bayar', 'jatuh_tempo', 'lunas'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {st === 'semua'
                ? 'Semua'
                : st === 'belum_bayar'
                  ? 'Belum Bayar'
                  : st === 'jatuh_tempo'
                    ? 'Jatuh Tempo'
                    : 'Lunas'}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Belum ada invoice pada filter ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 border-b border-slate-200 bg-slate-50/70">
                  <th className="py-3 px-5 font-medium">No. Invoice</th>
                  <th className="py-3 px-3 font-medium">Pelanggan</th>
                  <th className="py-3 px-3 font-medium">Periode &amp; Tempo</th>
                  <th className="py-3 px-3 font-medium text-right">Total</th>
                  <th className="py-3 px-3 font-medium">Status</th>
                  <th className="py-3 px-5 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((inv) => (
                  <tr key={inv.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/50">
                    <td className="py-3 px-5 font-mono text-xs tabular-nums text-slate-900">
                      {inv.invoiceNumber}
                    </td>
                    <td className="py-3 px-3">
                      <div className="text-xs font-medium text-slate-900">{inv.customerName}</div>
                      <div className="text-[11px] text-slate-500">{inv.packageName || '-'}</div>
                    </td>
                    <td className="py-3 px-3 font-mono text-xs tabular-nums text-slate-600">
                      <div>{inv.period}</div>
                      <div className="text-[11px] text-slate-500">Tempo {inv.dueDate}</div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs tabular-nums font-medium text-slate-900">
                      {formatRupiah(inv.total)}
                    </td>
                    <td className="py-3 px-3">
                      <div
                        className={`text-xs font-medium ${
                          inv.status === 'lunas'
                            ? 'text-green-700'
                            : inv.status === 'jatuh_tempo'
                              ? 'text-red-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {inv.status === 'lunas'
                          ? 'Lunas'
                          : inv.status === 'jatuh_tempo'
                            ? 'Jatuh Tempo'
                            : 'Belum Bayar'}
                      </div>
                      {inv.paymentMethod && (
                        <div className="text-[11px] text-slate-500">{inv.paymentMethod}</div>
                      )}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {inv.status !== 'lunas' && (
                          <button
                            type="button"
                            onClick={() => onPayInvoice(inv)}
                            title="Bayar Online"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md mr-1"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            Bayar
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onPrintInvoice(inv)}
                          title="Cetak Invoice A4"
                          className="p-1.5 rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                        {isAdmin && inv.status !== 'lunas' && (
                          <button
                            type="button"
                            onClick={() => onSendWaReminder(inv)}
                            title="Kirim Pengingat WhatsApp"
                            className="p-1.5 rounded-md text-green-700 hover:bg-green-50"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </button>
                        )}
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteDocByPath('invoices', inv.id);
                              onNotify(`Invoice ${inv.invoiceNumber} dihapus.`);
                            }}
                            title="Hapus Invoice"
                            className="p-1.5 rounded-md text-slate-500 hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
