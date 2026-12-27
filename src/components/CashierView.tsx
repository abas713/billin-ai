import { useMemo, useState } from 'react';
import { Search, Printer, CheckCircle2 } from 'lucide-react';
import {
  formatRupiah,
  type Customer,
  type Invoice,
  type Transaction,
  type UserProfile,
} from '../types';
import { processPayment } from '../lib/dataService';

interface CashierViewProps {
  profile: UserProfile;
  customers: Customer[];
  invoices: Invoice[];
  transactions: Transaction[];
  onPrintReceipt: (tx: Transaction, width: '58mm' | '80mm') => void;
  onNotify: (msg: string) => void;
}

export function CashierView({
  profile,
  customers,
  invoices,
  transactions,
  onPrintReceipt,
  onNotify,
}: CashierViewProps) {
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>('');
  const [method, setMethod] = useState('Tunai Kasir');
  const [received, setReceived] = useState<string>('');
  const [paperWidth, setPaperWidth] = useState<'58mm' | '80mm'>('58mm');
  const [processing, setProcessing] = useState(false);

  const unpaidInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices
      .filter((i) => i.status !== 'lunas')
      .filter(
        (i) =>
          !q ||
          i.customerName.toLowerCase().includes(q) ||
          i.invoiceNumber.toLowerCase().includes(q) ||
          (i.customerPhone || '').toLowerCase().includes(q),
      );
  }, [invoices, search]);

  const selectedInvoice =
    unpaidInvoices.find((i) => i.id === selectedId) || unpaidInvoices[0] || null;
  const amountReceived = Number(received) || selectedInvoice?.total || 0;
  const changeAmount = selectedInvoice ? Math.max(0, amountReceived - selectedInvoice.total) : 0;

  const handleCheckout = async () => {
    if (!selectedInvoice) return;
    if (method === 'Tunai Kasir' && amountReceived < selectedInvoice.total) {
      onNotify('Nominal uang diterima kurang dari total tagihan.');
      return;
    }
    setProcessing(true);
    try {
      const customer = customers.find((c) => c.id === selectedInvoice.customerId);
      const tx = await processPayment({
        invoice: selectedInvoice,
        customer,
        method,
        channel: method === 'Transfer Bank' ? 'transfer_bank' : 'kasir',
        amountReceived: Math.max(selectedInvoice.total, amountReceived),
        cashierName: profile.displayName,
        isAdmin: profile.role === 'admin',
      });
      setReceived('');
      onNotify(`Pembayaran ${selectedInvoice.invoiceNumber} berhasil dicatat.`);
      onPrintReceipt(tx, paperWidth);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Kasir &amp; Cetak Struk Thermal
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Terima pembayaran langganan di loket, hitung kembalian otomatis, dan cetak struk 58mm/80mm.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
          {(['58mm', '80mm'] as const).map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => setPaperWidth(w)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                paperWidth === w
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Thermal {w}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Invoice selector */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama pelanggan, nomor WA, atau invoice..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          {unpaidInvoices.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Tidak ada tagihan menunggu pembayaran.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto">
              {unpaidInvoices.map((inv) => {
                const active = selectedInvoice?.id === inv.id;
                return (
                  <button
                    key={inv.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(inv.id);
                      setReceived(String(inv.total));
                    }}
                    className={`w-full px-5 py-3.5 flex items-center justify-between gap-4 text-left transition-colors ${
                      active ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-medium text-slate-900">{inv.customerName}</div>
                      <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                        {inv.invoiceNumber} · {inv.period} · Tempo {inv.dueDate}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-semibold font-mono tabular-nums text-slate-900">
                        {formatRupiah(inv.total)}
                      </div>
                      <div className={`text-[11px] font-medium ${inv.status === 'jatuh_tempo' ? 'text-red-700' : 'text-amber-700'}`}>
                        {inv.status === 'jatuh_tempo' ? 'Jatuh Tempo' : 'Belum Bayar'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: POS Checkout Panel */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 h-fit">
          <h2 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-3">
            Pembayaran Loket
          </h2>

          {!selectedInvoice ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              Pilih tagihan di sebelah kiri untuk memproses pembayaran.
            </p>
          ) : (
            <>
              <div className="space-y-1 text-sm">
                <div className="text-xs text-slate-500">Pelanggan</div>
                <div className="font-semibold text-slate-900">{selectedInvoice.customerName}</div>
                <div className="text-xs font-mono text-slate-500">
                  {selectedInvoice.invoiceNumber} · {selectedInvoice.packageName}
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                <div className="text-xs text-slate-500">Total Tagihan</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                  {formatRupiah(selectedInvoice.total)}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Metode Pembayaran
                </label>
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="Tunai Kasir">Tunai Kasir</option>
                  <option value="QRIS Loket">QRIS Loket</option>
                  <option value="Debit / EDC">Debit / EDC</option>
                  <option value="Transfer Bank">Transfer Bank</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Uang Diterima (Rp)
                </label>
                <input
                  type="number"
                  value={received}
                  placeholder={String(selectedInvoice.total)}
                  onChange={(e) => setReceived(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono tabular-nums"
                />
                <div className="flex items-center gap-1.5 mt-2">
                  {[selectedInvoice.total, 300000, 500000].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setReceived(String(amt))}
                      className="px-2.5 py-1 text-[11px] font-mono tabular-nums bg-slate-100 hover:bg-slate-200 text-slate-700 rounded"
                    >
                      {formatRupiah(amt)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between text-sm pt-2 border-t border-slate-100">
                <span className="text-slate-600">Kembalian</span>
                <span className="font-semibold font-mono tabular-nums text-green-700">
                  {formatRupiah(changeAmount)}
                </span>
              </div>

              <button
                type="button"
                disabled={processing}
                onClick={handleCheckout}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg"
              >
                <CheckCircle2 className="w-4 h-4" />
                {processing ? 'Menyimpan...' : `Bayar & Cetak Struk ${paperWidth}`}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Recent transactions history */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">Riwayat Struk &amp; Transaksi Terbaru</h2>
        </div>
        {transactions.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">Belum ada transaksi tercatat.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 border-b border-slate-200 bg-slate-50/70">
                  <th className="py-3 px-5 font-medium">No. Struk</th>
                  <th className="py-3 px-3 font-medium">Pelanggan</th>
                  <th className="py-3 px-3 font-medium">Metode &amp; Kasir</th>
                  <th className="py-3 px-3 font-medium">Tanggal</th>
                  <th className="py-3 px-3 font-medium text-right">Nominal</th>
                  <th className="py-3 px-5 font-medium text-right">Cetak</th>
                </tr>
              </thead>
              <tbody>
                {transactions.slice(0, 12).map((tx) => (
                  <tr key={tx.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/50">
                    <td className="py-3 px-5 font-mono text-xs tabular-nums">{tx.receiptNumber}</td>
                    <td className="py-3 px-3 text-xs font-medium text-slate-900">{tx.customerName}</td>
                    <td className="py-3 px-3 text-xs text-slate-600">
                      {tx.method} · {tx.cashierName}
                    </td>
                    <td className="py-3 px-3 text-xs font-mono tabular-nums text-slate-600">{tx.txDate}</td>
                    <td className="py-3 px-3 text-right text-xs font-mono tabular-nums font-medium text-slate-900">
                      {formatRupiah(tx.amount)}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onPrintReceipt(tx, paperWidth)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:underline"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Cetak
                      </button>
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
