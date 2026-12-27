import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Download, Plus, Trash2, X } from 'lucide-react';
import {
  downloadCsv,
  EXPENSE_CATEGORY_LABELS,
  formatDateKey,
  formatMonthKey,
  formatMonthLabel,
  formatRupiah,
  type Expense,
  type ExpenseCategory,
  type Transaction,
  type UserProfile,
} from '../types';
import { deleteDocByPath, saveExpense } from '../lib/dataService';

interface FinanceViewProps {
  profile: UserProfile;
  transactions: Transaction[];
  expenses: Expense[];
  onNotify: (msg: string) => void;
}

export function FinanceView({ profile, transactions, expenses, onNotify }: FinanceViewProps) {
  const [selectedMonth, setSelectedMonth] = useState(formatMonthKey());
  const [selectedDate, setSelectedDate] = useState(formatDateKey());
  const [tab, setTab] = useState<'bulanan' | 'harian'>('bulanan');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    category: 'bandwidth' as ExpenseCategory,
    amount: 0,
    expenseDate: formatDateKey(),
    note: '',
  });
  const [saving, setSaving] = useState(false);

  const isAdmin = profile.role === 'admin';

  const monthlyTx = useMemo(
    () => transactions.filter((t) => t.monthKey === selectedMonth),
    [transactions, selectedMonth],
  );
  const monthlyExp = useMemo(
    () => expenses.filter((e) => e.monthKey === selectedMonth),
    [expenses, selectedMonth],
  );
  const dailyTx = useMemo(
    () => transactions.filter((t) => t.txDate === selectedDate),
    [transactions, selectedDate],
  );

  const grossTotal = monthlyTx.reduce((a, b) => a + b.amount, 0);
  const expenseTotal = monthlyExp.reduce((a, b) => a + b.amount, 0);
  const netTotal = grossTotal - expenseTotal;
  const margin = grossTotal > 0 ? Math.round((netTotal / grossTotal) * 100) : 0;
  const dailyTotal = dailyTx.reduce((a, b) => a + b.amount, 0);

  const channelBreakdown = useMemo(() => {
    const map: Record<string, number> = { kasir: 0, gateway_online: 0, transfer_bank: 0 };
    monthlyTx.forEach((t) => {
      map[t.channel] = (map[t.channel] || 0) + t.amount;
    });
    return [
      { kanal: 'Kasir Loket', total: map.kasir },
      { kanal: 'Gateway Online', total: map.gateway_online },
      { kanal: 'Transfer Bank', total: map.transfer_bank },
    ];
  }, [monthlyTx]);

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || form.amount <= 0) return;
    setSaving(true);
    try {
      await saveExpense({
        title: form.title,
        category: form.category,
        amount: Number(form.amount),
        expenseDate: form.expenseDate,
        monthKey: form.expenseDate.slice(0, 7),
        note: form.note,
        recordedBy: profile.displayName,
      });
      setModalOpen(false);
      setForm({ title: '', category: 'bandwidth', amount: 0, expenseDate: formatDateKey(), note: '' });
      onNotify('Pengeluaran operasional berhasil dicatat.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportCsv = () => {
    const rows: (string | number)[][] = [
      ...monthlyTx.map((t) => ['PEMASUKAN', t.txDate, t.receiptNumber, t.customerName, t.method, t.amount]),
      ...monthlyExp.map((e) => ['PENGELUARAN', e.expenseDate, e.id, e.title, EXPENSE_CATEGORY_LABELS[e.category], -e.amount]),
    ];
    downloadCsv(
      `laporan-keuangan-${selectedMonth}.csv`,
      ['Jenis', 'Tanggal', 'Referensi', 'Keterangan', 'Kategori/Metode', 'Nominal'],
      rows,
    );
    onNotify(`Laporan CSV periode ${selectedMonth} berhasil diunduh.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Laporan Keuangan
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Perhitungan otomatis pendapatan kotor, biaya operasional, dan laba bersih harian maupun bulanan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Ekspor CSV
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Catat Pengeluaran
            </button>
          )}
        </div>
      </div>

      {/* Mode tabs & date picker */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setTab('bulanan')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'bulanan' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Rekap Bulanan
          </button>
          <button
            type="button"
            onClick={() => setTab('harian')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'harian' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Laporan Harian Otomatis
          </button>
        </div>

        {tab === 'bulanan' ? (
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono"
          />
        ) : (
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono"
          />
        )}
      </div>

      {tab === 'bulanan' ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs text-slate-500">Pendapatan Kotor ({formatMonthLabel(selectedMonth)})</div>
              <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900">
                {formatRupiah(grossTotal)}
              </div>
              <div className="text-xs text-slate-500 mt-1">{monthlyTx.length} transaksi masuk</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs text-slate-500">Total Pengeluaran</div>
              <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-red-700">
                {formatRupiah(expenseTotal)}
              </div>
              <div className="text-xs text-slate-500 mt-1">{monthlyExp.length} item biaya operasional</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs text-slate-500">Pendapatan Bersih</div>
              <div
                className={`mt-2 text-2xl font-semibold font-mono tabular-nums ${
                  netTotal >= 0 ? 'text-green-700' : 'text-red-700'
                }`}
              >
                {formatRupiah(netTotal)}
              </div>
              <div className="text-xs text-slate-500 mt-1">Laba bersih setelah dikurangi biaya</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs text-slate-500">Margin Laba Bersih</div>
              <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900">
                {margin}%
              </div>
              <div className="text-xs text-slate-500 mt-1">Rasio efisiensi bulan berjalan</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h2 className="text-sm font-semibold text-slate-900 mb-4">Pemasukan per Kanal</h2>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={channelBreakdown} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="kanal" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `${Math.round(Number(v) / 1000)}rb`}
                    />
                    <Tooltip formatter={(v) => formatRupiah(Number(v))} />
                    <Bar dataKey="total" name="Total" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <h2 className="text-sm font-semibold text-slate-900">Rincian Pengeluaran Operasional</h2>
              </div>
              {monthlyExp.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  Belum ada pengeluaran pada bulan ini.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs text-slate-500 border-b border-slate-200 bg-slate-50/70">
                        <th className="py-2.5 px-5 font-medium">Keterangan</th>
                        <th className="py-2.5 px-3 font-medium">Kategori</th>
                        <th className="py-2.5 px-3 font-medium">Tanggal</th>
                        <th className="py-2.5 px-3 font-medium text-right">Nominal</th>
                        {isAdmin && <th className="py-2.5 px-5 font-medium text-right">Hapus</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {monthlyExp.map((exp) => (
                        <tr key={exp.id} className="border-b border-slate-100 last:border-0">
                          <td className="py-2.5 px-5">
                            <div className="text-xs font-medium text-slate-900">{exp.title}</div>
                            {exp.note && <div className="text-[11px] text-slate-500">{exp.note}</div>}
                          </td>
                          <td className="py-2.5 px-3 text-xs text-slate-600">
                            {EXPENSE_CATEGORY_LABELS[exp.category]}
                          </td>
                          <td className="py-2.5 px-3 text-xs font-mono tabular-nums text-slate-600">
                            {exp.expenseDate}
                          </td>
                          <td className="py-2.5 px-3 text-right text-xs font-mono tabular-nums text-red-700 font-medium">
                            {formatRupiah(exp.amount)}
                          </td>
                          {isAdmin && (
                            <td className="py-2.5 px-5 text-right">
                              <button
                                type="button"
                                onClick={async () => {
                                  await deleteDocByPath('expenses', exp.id);
                                  onNotify('Catatan pengeluaran dihapus.');
                                }}
                                className="p-1 text-slate-400 hover:text-red-700"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      ) : (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-500">Total Penerimaan Kas Harian ({selectedDate})</div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-green-700 mt-1">
                {formatRupiah(dailyTotal)}
              </div>
            </div>
            <div className="text-right text-xs text-slate-500">
              {dailyTx.length} transaksi tercatat
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {dailyTx.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Belum ada transaksi pembayaran pada tanggal {selectedDate}.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-slate-500 border-b border-slate-200 bg-slate-50/70">
                      <th className="py-3 px-5 font-medium">No. Struk</th>
                      <th className="py-3 px-3 font-medium">Pelanggan</th>
                      <th className="py-3 px-3 font-medium">Kanal</th>
                      <th className="py-3 px-3 font-medium">Metode</th>
                      <th className="py-3 px-5 font-medium text-right">Jumlah</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dailyTx.map((t) => (
                      <tr key={t.id} className="border-b border-slate-100 last:border-0">
                        <td className="py-3 px-5 font-mono text-xs tabular-nums">{t.receiptNumber}</td>
                        <td className="py-3 px-3 text-xs font-medium text-slate-900">{t.customerName}</td>
                        <td className="py-3 px-3 text-xs text-slate-600">
                          {t.channel === 'kasir'
                            ? 'Kasir'
                            : t.channel === 'gateway_online'
                              ? 'Online Gateway'
                              : 'Transfer Bank'}
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-600">{t.method}</td>
                        <td className="py-3 px-5 text-right font-mono text-xs tabular-nums font-medium text-green-700">
                          {formatRupiah(t.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveExpense}
            className="bg-white border border-slate-200 rounded-xl w-full max-w-md overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">Catat Pengeluaran</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Judul Biaya</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Contoh: Bandwidth Metro-E 1 Gbps"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Kategori</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value as ExpenseCategory })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  {(Object.keys(EXPENSE_CATEGORY_LABELS) as ExpenseCategory[]).map((cat) => (
                    <option key={cat} value={cat}>
                      {EXPENSE_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nominal (Rp)</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={form.amount || ''}
                    onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal</label>
                  <input
                    type="date"
                    required
                    value={form.expenseDate}
                    onChange={(e) => setForm({ ...form, expenseDate: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Catatan</label>
                <input
                  value={form.note}
                  onChange={(e) => setForm({ ...form, note: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
            </div>
            <div className="px-6 py-4 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 rounded-lg"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
              >
                {saving ? 'Menyimpan...' : 'Simpan Pengeluaran'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
