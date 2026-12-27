import { useState } from 'react';
import { Printer, X, CheckCircle2, CreditCard, QrCode, Building2, Wallet } from 'lucide-react';
import {
  formatRupiah,
  toReadableDate,
  type AppSetting,
  type GatewayConfig,
  type Invoice,
  type Transaction,
} from '../types';

export function InvoicePrintModal({
  invoice,
  setting,
  onClose,
}: {
  invoice: Invoice;
  setting: AppSetting;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-xl border border-slate-200 w-full max-w-2xl overflow-hidden">
        <div className="no-print flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h3 className="text-base font-semibold text-slate-900">Pratinjau Invoice A4</h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              Cetak Invoice
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="print-area p-8 space-y-6 text-slate-900">
          <div className="flex items-start justify-between border-b border-slate-200 pb-6">
            <div>
              <h2 className="text-xl font-bold tracking-tight">
                {setting.ispName || 'NusantaraNet Fiber'}
              </h2>
              <p className="text-xs text-slate-600 mt-1">{setting.tagline}</p>
              <p className="text-xs text-slate-500 mt-1">
                {setting.address} · Telp/WA: {setting.phone}
              </p>
            </div>
            <div className="text-right">
              <div className="text-lg font-semibold font-mono tabular-nums">
                {invoice.invoiceNumber}
              </div>
              <div className="text-xs text-slate-600 mt-1">
                Periode: {invoice.period} · Jatuh Tempo: {invoice.dueDate}
              </div>
              <div
                className={`text-xs font-semibold mt-1.5 ${
                  invoice.status === 'lunas'
                    ? 'text-green-700'
                    : invoice.status === 'jatuh_tempo'
                      ? 'text-red-700'
                      : 'text-amber-700'
                }`}
              >
                Status:{' '}
                {invoice.status === 'lunas'
                  ? 'LUNAS'
                  : invoice.status === 'jatuh_tempo'
                    ? 'JATUH TEMPO'
                    : 'BELUM BAYAR'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-6 text-sm">
            <div>
              <div className="text-xs text-slate-500 mb-1">Ditagihkan Kepada</div>
              <div className="font-semibold text-slate-900">{invoice.customerName}</div>
              <div className="text-xs text-slate-600 mt-0.5 font-mono">
                ID: {invoice.customerId} · {invoice.customerPhone || '-'}
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-500 mb-1">Informasi Pembayaran</div>
              <div className="text-xs text-slate-700">
                Metode: {invoice.paymentMethod || 'Menunggu Pembayaran'}
              </div>
              <div className="text-xs text-slate-500 font-mono mt-0.5">
                Ref: {invoice.gatewayRef || '-'}
              </div>
              {invoice.paidAt && (
                <div className="text-xs text-slate-500 mt-0.5">
                  Lunas: {toReadableDate(invoice.paidAt)}
                </div>
              )}
            </div>
          </div>

          <table className="w-full text-sm border-t border-b border-slate-200">
            <thead>
              <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
                <th className="py-3 font-medium">Deskripsi Layanan</th>
                <th className="py-3 font-medium">Periode</th>
                <th className="py-3 font-medium text-right">Jumlah</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="py-3 font-medium">
                  Langganan Internet {invoice.packageName || 'Paket Fiber'}
                </td>
                <td className="py-3 text-slate-600 font-mono tabular-nums">{invoice.period}</td>
                <td className="py-3 text-right font-mono tabular-nums">
                  {formatRupiah(invoice.amount)}
                </td>
              </tr>
              {invoice.discount > 0 && (
                <tr className="border-t border-slate-100">
                  <td className="py-2 text-slate-600" colSpan={2}>
                    Diskon
                  </td>
                  <td className="py-2 text-right font-mono tabular-nums text-green-700">
                    -{formatRupiah(invoice.discount)}
                  </td>
                </tr>
              )}
              {invoice.tax > 0 && (
                <tr className="border-t border-slate-100">
                  <td className="py-2 text-slate-600" colSpan={2}>
                    PPN / Pajak
                  </td>
                  <td className="py-2 text-right font-mono tabular-nums">
                    {formatRupiah(invoice.tax)}
                  </td>
                </tr>
              )}
            </tbody>
          </table>

          <div className="flex justify-end">
            <div className="w-64 space-y-1.5 text-sm">
              <div className="flex justify-between font-semibold text-base pt-2 border-t border-slate-200">
                <span>Total Tagihan</span>
                <span className="font-mono tabular-nums">{formatRupiah(invoice.total)}</span>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-slate-100 text-xs text-slate-500">
            Terima kasih telah menggunakan layanan {setting.ispName || 'NusantaraNet Fiber'}.
            Harap simpan invoice ini sebagai bukti tagihan sah. Pembayaran lewat batas jatuh tempo
            akan memicu isolir otomatis oleh sistem RADIUS/MikroTik.
          </div>
        </div>
      </div>
    </div>
  );
}

export function ThermalReceiptModal({
  tx,
  setting,
  paperWidth,
  onClose,
}: {
  tx: Transaction;
  setting: AppSetting;
  paperWidth: '58mm' | '80mm';
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl border border-slate-200 w-full max-w-sm overflow-hidden">
        <div className="no-print flex items-center justify-between px-4 py-3 border-b border-slate-200">
          <span className="text-sm font-semibold text-slate-900">
            Struk Thermal ({paperWidth})
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak Struk
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 bg-slate-50 flex justify-center">
          <div
            className={`print-area thermal-receipt bg-white border border-dashed border-slate-300 p-4 font-mono text-xs text-slate-900 leading-relaxed ${
              paperWidth === '58mm' ? 'w-[240px]' : 'w-[300px]'
            }`}
          >
            <div className="text-center border-b border-dashed border-slate-400 pb-2.5 mb-2.5">
              <div className="font-bold text-sm">{setting.ispName || 'NUSANTARANET FIBER'}</div>
              <div className="text-[11px]">{setting.address}</div>
              <div className="text-[11px]">WA: {setting.phone}</div>
            </div>

            <div className="space-y-1 border-b border-dashed border-slate-400 pb-2.5 mb-2.5 text-[11px]">
              <div className="flex justify-between">
                <span>No. Struk</span>
                <span className="tabular-nums">{tx.receiptNumber}</span>
              </div>
              <div className="flex justify-between">
                <span>Tanggal</span>
                <span className="tabular-nums">{tx.txDate}</span>
              </div>
              <div className="flex justify-between">
                <span>Kasir</span>
                <span>{tx.cashierName}</span>
              </div>
              <div className="flex justify-between">
                <span>Pelanggan</span>
                <span className="text-right">{tx.customerName}</span>
              </div>
              {tx.invoiceNumber && (
                <div className="flex justify-between">
                  <span>Invoice</span>
                  <span className="tabular-nums">{tx.invoiceNumber}</span>
                </div>
              )}
            </div>

            <div className="space-y-1 border-b border-dashed border-slate-400 pb-2.5 mb-2.5 text-[11px]">
              <div className="flex justify-between font-bold">
                <span>TOTAL</span>
                <span className="tabular-nums">{formatRupiah(tx.amount)}</span>
              </div>
              <div className="flex justify-between">
                <span>Metode</span>
                <span>{tx.method}</span>
              </div>
              <div className="flex justify-between">
                <span>Diterima</span>
                <span className="tabular-nums">{formatRupiah(tx.amountReceived ?? tx.amount)}</span>
              </div>
              <div className="flex justify-between">
                <span>Kembali</span>
                <span className="tabular-nums">{formatRupiah(tx.changeAmount ?? 0)}</span>
              </div>
            </div>

            <div className="text-center text-[11px] space-y-0.5">
              <div className="font-bold">STATUS: LUNAS</div>
              <div>Terima kasih atas pembayaran Anda.</div>
              <div>Simpan struk sebagai bukti sah.</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function OnlinePaymentModal({
  invoice,
  gateways,
  onConfirm,
  onClose,
}: {
  invoice: Invoice;
  gateways: GatewayConfig[];
  onConfirm: (methodLabel: string) => Promise<void>;
  onClose: () => void;
}) {
  const activeGateways = gateways.filter((g) => g.isActive);
  const methods = [
    { id: 'qris', label: 'QRIS Instan (Midtrans / All E-Wallet)', icon: QrCode },
    { id: 'va-bca', label: 'Virtual Account BCA', icon: Building2 },
    { id: 'va-bri', label: 'Virtual Account BRI / Mandiri', icon: Building2 },
    { id: 'ewallet', label: 'E-Wallet (GoPay / OVO / DANA)', icon: Wallet },
    { id: 'transfer', label: 'Transfer Bank Manual', icon: CreditCard },
  ];
  const [selected, setSelected] = useState(methods[0].label);
  const [submitting, setSubmitting] = useState(false);

  const handlePay = async () => {
    setSubmitting(true);
    try {
      await onConfirm(selected);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl border border-slate-200 w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h3 className="text-base font-semibold text-slate-900">Pembayaran Online</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 space-y-5">
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
            <div className="text-xs text-slate-500">
              {invoice.invoiceNumber} · {invoice.period}
            </div>
            <div className="font-semibold text-slate-900 mt-0.5">{invoice.customerName}</div>
            <div className="text-xl font-bold font-mono tabular-nums text-blue-700 mt-2">
              {formatRupiah(invoice.total)}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-600">Pilih Metode Pembayaran</div>
            {methods.map((m) => {
              const Icon = m.icon;
              const isSelected = selected === m.label;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelected(m.label)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg border text-left text-sm transition-colors ${
                    isSelected
                      ? 'border-blue-700 bg-blue-50/60 text-slate-900 font-medium'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <Icon className="w-4 h-4 text-slate-500 shrink-0" />
                  <span className="flex-1 truncate">{m.label}</span>
                  {isSelected && <CheckCircle2 className="w-4 h-4 text-blue-700 shrink-0" />}
                </button>
              );
            })}
          </div>

          <div className="text-xs text-slate-500">
            Gateway aktif: {activeGateways.map((g) => g.provider.toUpperCase()).join(' · ') || 'Manual'}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handlePay}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg whitespace-nowrap"
            >
              {submitting ? 'Memproses...' : 'Konfirmasi Pembayaran'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
