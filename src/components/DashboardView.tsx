import { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  AreaChart,
  Area,
} from 'recharts';
import { Database, ArrowUpRight, AlertCircle, Wifi, WifiOff } from 'lucide-react';
import {
  formatMonthKey,
  formatMonthLabel,
  formatRupiah,
  type Customer,
  type Expense,
  type Invoice,
  type NavSection,
  type Ticket,
  type Transaction,
  type UserProfile,
} from '../types';

interface DashboardViewProps {
  profile: UserProfile;
  customers: Customer[];
  invoices: Invoice[];
  transactions: Transaction[];
  expenses: Expense[];
  tickets: Ticket[];
  seeded: boolean;
  seeding: boolean;
  onSeed: () => Promise<void>;
  onNavigate: (section: NavSection) => void;
  onPayInvoice: (inv: Invoice) => void;
  onPrintInvoice: (inv: Invoice) => void;
}

export function DashboardView({
  profile,
  customers,
  invoices,
  transactions,
  expenses,
  tickets,
  seeded,
  seeding,
  onSeed,
  onNavigate,
  onPayInvoice,
  onPrintInvoice,
}: DashboardViewProps) {
  const currentMonth = formatMonthKey();
  const isAdmin = profile.role === 'admin';
  const isPelanggan = profile.role === 'pelanggan';

  const stats = useMemo(() => {
    const grossMonth = transactions
      .filter((t) => t.monthKey === currentMonth)
      .reduce((acc, t) => acc + t.amount, 0);
    const expenseMonth = expenses
      .filter((e) => e.monthKey === currentMonth)
      .reduce((acc, e) => acc + e.amount, 0);
    const netMonth = grossMonth - expenseMonth;
    const unpaidInvoices = invoices.filter((i) => i.status !== 'lunas');
    const unpaidTotal = unpaidInvoices.reduce((acc, i) => acc + i.total, 0);
    const onlineCount = customers.filter((c) => c.onlineStatus === 'online').length;
    const offlineCount = customers.filter((c) => c.onlineStatus === 'offline').length;
    const isolirCount = customers.filter((c) => c.status === 'isolir').length;
    const openTickets = tickets.filter((t) => t.status === 'baru' || t.status === 'diproses').length;
    const totalBw = customers.reduce((acc, c) => acc + (c.bandwidthUsedMbps || 0), 0);

    return {
      grossMonth,
      expenseMonth,
      netMonth,
      unpaidCount: unpaidInvoices.length,
      unpaidTotal,
      onlineCount,
      offlineCount,
      isolirCount,
      openTickets,
      totalBw,
    };
  }, [customers, expenses, invoices, tickets, transactions, currentMonth]);

  const financeSeries = useMemo(() => {
    const months: string[] = [];
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      months.push(formatMonthKey(d));
    }
    return months.map((m) => {
      const gross = transactions
        .filter((t) => t.monthKey === m)
        .reduce((acc, t) => acc + t.amount, 0);
      const exp = expenses
        .filter((e) => e.monthKey === m)
        .reduce((acc, e) => acc + e.amount, 0);
      return {
        bulan: formatMonthLabel(m),
        kotor: gross,
        bersih: Math.max(0, gross - exp),
        biaya: exp,
      };
    });
  }, [expenses, transactions]);

  const bandwidthSeries = useMemo(() => {
    const base = Math.max(120, stats.totalBw || 420);
    const factors = [0.42, 0.36, 0.58, 0.72, 0.85, 0.94, 1.0, 0.88];
    const hours = ['00:00', '03:00', '06:00', '09:00', '12:00', '15:00', '19:00', '22:00'];
    return hours.map((jam, idx) => ({
      jam,
      mbps: Math.round(base * factors[idx]),
    }));
  }, [stats.totalBw]);

  const urgentInvoices = invoices.filter((i) => i.status !== 'lunas').slice(0, 5);
  const activeTickets = tickets.filter((t) => t.status === 'baru' || t.status === 'diproses').slice(0, 4);

  if (isPelanggan) {
    const myCustomer = customers[0];
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Portal Pelanggan
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Pantau status koneksi internet, tagihan bulanan, dan tiket gangguan Anda.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('tickets')}
            className="inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap"
          >
            Laporkan Gangguan
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="text-xs text-slate-500">Status Layanan</div>
            <div className="mt-2 flex items-center gap-2 text-lg font-semibold text-slate-900">
              {myCustomer?.onlineStatus === 'online' ? (
                <>
                  <Wifi className="w-5 h-5 text-green-700" />
                  <span>Online</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-5 h-5 text-amber-700" />
                  <span>{myCustomer ? 'Offline' : 'Belum Terhubung'}</span>
                </>
              )}
            </div>
            <div className="text-xs text-slate-500 mt-1.5">
              {myCustomer ? `${myCustomer.packageName} · ${myCustomer.pppoeUser}` : 'Daftarkan layanan Anda di menu Pelanggan'}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="text-xs text-slate-500">Tagihan Belum Dibayar</div>
            <div className="mt-2 text-xl font-semibold font-mono tabular-nums text-slate-900">
              {formatRupiah(stats.unpaidTotal)}
            </div>
            <div className="text-xs text-slate-500 mt-1.5">
              {stats.unpaidCount} invoice menunggu pembayaran
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="text-xs text-slate-500">Tiket Aktif</div>
            <div className="mt-2 text-xl font-semibold font-mono tabular-nums text-slate-900">
              {stats.openTickets}
            </div>
            <div className="text-xs text-slate-500 mt-1.5">
              Penanganan cepat oleh tim teknisi lapangan
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Tagihan Anda</h2>
            <button
              type="button"
              onClick={() => onNavigate('invoices')}
              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
            >
              Lihat Semua
            </button>
          </div>
          {invoices.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Belum ada tagihan pada akun Anda.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-500 border-b border-slate-200 bg-slate-50/70">
                    <th className="py-3 px-5 font-medium">No. Invoice</th>
                    <th className="py-3 px-4 font-medium">Periode</th>
                    <th className="py-3 px-4 font-medium text-right">Nominal</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-5 font-medium text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.slice(0, 5).map((inv) => (
                    <tr key={inv.id} className="border-b border-slate-100 last:border-0">
                      <td className="py-3 px-5 font-mono text-xs tabular-nums">{inv.invoiceNumber}</td>
                      <td className="py-3 px-4 text-slate-700 font-mono text-xs tabular-nums">{inv.period}</td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums font-medium">
                        {formatRupiah(inv.total)}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium">
                        <span
                          className={
                            inv.status === 'lunas'
                              ? 'text-green-700'
                              : inv.status === 'jatuh_tempo'
                                ? 'text-red-700'
                                : 'text-amber-700'
                          }
                        >
                          {inv.status === 'lunas'
                            ? 'Lunas'
                            : inv.status === 'jatuh_tempo'
                              ? 'Jatuh Tempo'
                              : 'Belum Bayar'}
                        </span>
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onPrintInvoice(inv)}
                          className="text-xs font-medium text-slate-700 hover:text-slate-900 mr-3"
                        >
                          Cetak
                        </button>
                        {inv.status !== 'lunas' && (
                          <button
                            type="button"
                            onClick={() => onPayInvoice(inv)}
                            className="text-xs font-medium text-blue-700 hover:text-blue-800"
                          >
                            Bayar Online
                          </button>
                        )}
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

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Dashboard Operasional
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Ringkasan pendapatan, status pelanggan FTTH, tagihan, dan gangguan periode{' '}
            <span className="font-medium text-slate-900">{formatMonthLabel(currentMonth)}</span>.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isAdmin && !seeded && customers.length === 0 && (
            <button
              type="button"
              onClick={onSeed}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg whitespace-nowrap"
            >
              <Database className="w-4 h-4" />
              {seeding ? 'Memuat Data...' : 'Muat Data Sampel ISP'}
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('cashier')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-900 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
          >
            Buka Kasir
            <ArrowUpRight className="w-4 h-4 text-slate-500" />
          </button>
        </div>
      </div>

      {/* First-time empty helper for Admin */}
      {isAdmin && customers.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-semibold text-slate-900">
                Database ISP masih kosong
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                Klik &ldquo;Muat Data Sampel ISP&rdquo; untuk mengisi contoh pelanggan, paket,
                invoice, transaksi kasir, pengeluaran, tiket gangguan, perangkat MikroTik/RADIUS,
                dan titik OLT/ODC/ODP di peta FTTH.
              </p>
            </div>
          </div>
          {!seeding && (
            <button
              type="button"
              onClick={onSeed}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap shrink-0"
            >
              Isi Data Sampel
            </button>
          )}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Pendapatan Kotor Bulan Ini</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {formatRupiah(stats.grossMonth)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            Biaya operasional: <span className="font-mono tabular-nums">{formatRupiah(stats.expenseMonth)}</span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Pendapatan Bersih Bulan Ini</div>
          <div
            className={`mt-2 text-2xl font-semibold font-mono tabular-nums ${
              stats.netMonth >= 0 ? 'text-green-700' : 'text-red-700'
            }`}
          >
            {formatRupiah(stats.netMonth)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            Margin bersih:{' '}
            <span className="font-mono tabular-nums">
              {stats.grossMonth > 0 ? Math.round((stats.netMonth / stats.grossMonth) * 100) : 0}%
            </span>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Tagihan Belum Terbayar</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-amber-700">
            {formatRupiah(stats.unpaidTotal)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            {stats.unpaidCount} invoice · {stats.isolirCount} pelanggan terisolir
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Status Jaringan &amp; Tiket</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {stats.onlineCount} <span className="text-sm font-normal text-slate-500">Online</span>
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            {stats.offlineCount} offline · {stats.openTickets} tiket aktif
          </div>
        </div>
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Pendapatan Kotor vs Bersih (6 Bulan)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Rekap otomatis dari transaksi pembayaran dan biaya operasional
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('finance')}
              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
            >
              Detail Keuangan
            </button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={financeSeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="bulan" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${Math.round(Number(v) / 1000)}rb`}
                />
                <Tooltip
                  formatter={(value) => formatRupiah(Number(value))}
                  contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }}
                />
                <Bar dataKey="kotor" name="Pendapatan Kotor" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="bersih" name="Pendapatan Bersih" fill="#15803d" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Trafik Bandwidth Agregat</h2>
              <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                Beban saat ini: {stats.totalBw} Mbps
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('network')}
              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
            >
              MikroTik
            </button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={bandwidthSeries} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="jam" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(value) => [`${value} Mbps`, 'Trafik']}
                  contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }}
                />
                <Area
                  type="monotone"
                  dataKey="mbps"
                  stroke="#1d4ed8"
                  strokeWidth={2}
                  fill="#dbeafe"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom tables: Urgent Invoices & Open Tickets */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Tagihan Perlu Tindak Lanjut</h2>
            <button
              type="button"
              onClick={() => onNavigate('whatsapp')}
              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
            >
              Kirim Pengingat WA
            </button>
          </div>
          {urgentInvoices.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">
              Semua tagihan saat ini sudah lunas.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-500 border-b border-slate-200 bg-slate-50/70">
                    <th className="py-2.5 px-5 font-medium">Pelanggan</th>
                    <th className="py-2.5 px-3 font-medium">Jatuh Tempo</th>
                    <th className="py-2.5 px-3 font-medium text-right">Total</th>
                    <th className="py-2.5 px-5 font-medium text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {urgentInvoices.map((inv) => (
                    <tr key={inv.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/50">
                      <td className="py-2.5 px-5">
                        <div className="font-medium text-slate-900 text-xs">{inv.customerName}</div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums">{inv.invoiceNumber}</div>
                      </td>
                      <td className="py-2.5 px-3 text-xs font-mono tabular-nums">
                        <span className={inv.status === 'jatuh_tempo' ? 'text-red-700 font-medium' : 'text-amber-700'}>
                          {inv.dueDate}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right text-xs font-mono tabular-nums font-medium">
                        {formatRupiah(inv.total)}
                      </td>
                      <td className="py-2.5 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onPayInvoice(inv)}
                          className="text-xs font-medium text-blue-700 hover:underline"
                        >
                          Bayar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Tiket Gangguan Terbaru</h2>
            <button
              type="button"
              onClick={() => onNavigate('tickets')}
              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
            >
              Kelola Tiket
            </button>
          </div>
          {activeTickets.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">
              Tidak ada tiket gangguan yang sedang terbuka.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {activeTickets.map((t) => (
                <div key={t.id} className="px-5 py-3 flex items-start justify-between gap-4 hover:bg-slate-50/50">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">{t.subject}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {t.customerName} · {t.ticketNumber} · Teknisi: {t.assignedToName || 'Belum ditugaskan'}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div
                      className={`text-xs font-medium ${
                        t.priority === 'kritis'
                          ? 'text-red-700'
                          : t.priority === 'tinggi'
                            ? 'text-amber-700'
                            : 'text-slate-600'
                      }`}
                    >
                      {t.priority === 'kritis'
                        ? 'Kritis'
                        : t.priority === 'tinggi'
                          ? 'Tinggi'
                          : t.priority === 'sedang'
                            ? 'Sedang'
                            : 'Rendah'}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {t.status === 'baru' ? 'Baru' : 'Diproses'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
