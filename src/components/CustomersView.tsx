import { useMemo, useState } from 'react';
import { Plus, Search, X, Power, Pencil, Trash2, FileText, MapPin } from 'lucide-react';
import {
  formatRupiah,
  sanitizeId,
  type Customer,
  type CustomerStatus,
  type ServicePackage,
  type UserProfile,
} from '../types';
import { deleteDocByPath, saveCustomer, toggleCustomerIsolir, toggleCustomerOnlineStatus } from '../lib/dataService';

interface CustomersViewProps {
  profile: UserProfile;
  customers: Customer[];
  packages: ServicePackage[];
  onCreateInvoice: (customer: Customer) => Promise<void>;
  onOpenOnMap: (customer: Customer) => void;
  onNotify: (msg: string) => void;
}

const EMPTY_FORM = {
  code: '',
  fullName: '',
  phone: '',
  email: '',
  address: '',
  packageId: '',
  packageName: 'Home Fiber 50 Mbps',
  monthlyFee: 275000,
  dueDay: 10,
  pppoeUser: '',
  ipAddress: '10.20.1.50',
  odpCode: 'ODP-KMG-01',
  ontSn: '',
  rxPowerDbm: -18.5,
  lat: -6.258,
  lng: 106.818,
  status: 'aktif' as CustomerStatus,
  onlineStatus: 'online' as 'online' | 'offline',
  bandwidthUsedMbps: 18,
  mitraName: 'Langsung',
};

export function CustomersView({
  profile,
  customers,
  packages,
  onCreateInvoice,
  onOpenOnMap,
  onNotify,
}: CustomersViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'semua' | CustomerStatus>('semua');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const isAdmin = profile.role === 'admin';
  const isOps = isAdmin || profile.role === 'teknisi';
  const canCreate = isAdmin || profile.role === 'marketing' || profile.role === 'mitra' || profile.role === 'pelanggan';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (statusFilter !== 'semua' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.fullName.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.pppoeUser.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.odpCode || '').toLowerCase().includes(q)
      );
    });
  }, [customers, search, statusFilter]);

  const openAdd = () => {
    const defaultPkg = packages[0];
    const randNum = String(customers.length + 1).padStart(3, '0');
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      code: `CST-${randNum}`,
      fullName: profile.role === 'pelanggan' ? profile.displayName : '',
      email: profile.role === 'pelanggan' ? profile.email : '',
      phone: profile.role === 'pelanggan' ? profile.phone || '' : '',
      address: profile.role === 'pelanggan' ? profile.address || '' : '',
      packageId: defaultPkg?.id || '',
      packageName: defaultPkg?.name || 'Home Fiber 50 Mbps',
      monthlyFee: defaultPkg?.price || 275000,
      status: profile.role === 'pelanggan' ? 'nonaktif' : 'aktif',
      onlineStatus: profile.role === 'pelanggan' ? 'offline' : 'online',
      pppoeUser: `user${randNum}@fiber`,
    });
    setModalOpen(true);
  };

  const openEdit = (c: Customer) => {
    setEditingId(c.id);
    setForm({
      code: c.code,
      fullName: c.fullName,
      phone: c.phone,
      email: c.email || '',
      address: c.address,
      packageId: c.packageId || '',
      packageName: c.packageName,
      monthlyFee: c.monthlyFee,
      dueDay: c.dueDay,
      pppoeUser: c.pppoeUser,
      ipAddress: c.ipAddress || '',
      odpCode: c.odpCode || '',
      ontSn: c.ontSn || '',
      rxPowerDbm: c.rxPowerDbm ?? -18.5,
      lat: c.lat,
      lng: c.lng,
      status: c.status,
      onlineStatus: c.onlineStatus,
      bandwidthUsedMbps: c.bandwidthUsedMbps ?? 0,
      mitraName: c.mitraName || 'Langsung',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim() || !form.phone.trim() || !form.address.trim()) return;
    setSaving(true);
    try {
      await saveCustomer(
        {
          ...form,
          code: sanitizeId(form.code || `CST-${Date.now().toString(36).toUpperCase()}`),
          ownerUid: profile.role === 'pelanggan' ? profile.uid : '',
          status: profile.role === 'pelanggan' ? 'nonaktif' : form.status,
        },
        editingId || undefined,
      );
      onNotify(editingId ? 'Data pelanggan berhasil diperbarui.' : 'Pelanggan baru berhasil ditambahkan.');
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleIsolir = async (c: Customer) => {
    const next = c.status === 'isolir' ? 'aktif' : 'isolir';
    await toggleCustomerIsolir(c, next);
    onNotify(
      next === 'isolir'
        ? `${c.fullName} berhasil diisolir secara real-time (RADIUS/MikroTik).`
        : `Isolir ${c.fullName} telah dibuka dan layanan kembali aktif.`,
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {profile.role === 'pelanggan' ? 'Layanan & Pendaftaran' : 'Manajemen Pelanggan'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {customers.length} data pelanggan · Kelola PPPoE, paket, titik ODP, dan status isolir real-time.
          </p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            {profile.role === 'pelanggan' ? 'Ajukan Pemasangan Baru' : 'Tambah Pelanggan'}
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-xs">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, ID, PPPoE, atau ODP..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
          {(['semua', 'aktif', 'isolir', 'nonaktif'] as const).map((st) => (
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
              {st === 'semua' ? 'Semua' : st === 'aktif' ? 'Aktif' : st === 'isolir' ? 'Isolir' : 'Nonaktif'}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Tidak ada pelanggan yang sesuai pencarian.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 border-b border-slate-200 bg-slate-50/70">
                  <th className="py-3 px-5 font-medium">Pelanggan</th>
                  <th className="py-3 px-3 font-medium">PPPoE &amp; ODP</th>
                  <th className="py-3 px-3 font-medium">Paket &amp; Biaya</th>
                  <th className="py-3 px-3 font-medium">Status</th>
                  <th className="py-3 px-3 font-medium">Koneksi</th>
                  <th className="py-3 px-5 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => (
                  <tr key={c.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/50">
                    <td className="py-3 px-5">
                      <div className="font-medium text-slate-900">{c.fullName}</div>
                      <div className="text-xs text-slate-500 font-mono">
                        {c.code} · {c.phone}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="text-xs font-mono text-slate-800">{c.pppoeUser}</div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {c.odpCode || '-'} · {c.rxPowerDbm ?? -18} dBm
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="text-xs font-medium text-slate-900">{c.packageName}</div>
                      <div className="text-xs font-mono tabular-nums text-slate-600">
                        {formatRupiah(c.monthlyFee)} · Tgl {c.dueDay}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-xs font-medium">
                      <span
                        className={
                          c.status === 'aktif'
                            ? 'text-green-700'
                            : c.status === 'isolir'
                              ? 'text-red-700'
                              : 'text-slate-500'
                        }
                      >
                        {c.status === 'aktif' ? 'Aktif' : c.status === 'isolir' ? 'Isolir' : 'Menunggu'}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <button
                        type="button"
                        disabled={!isOps}
                        onClick={() => toggleCustomerOnlineStatus(c)}
                        className={`text-xs font-medium ${
                          c.onlineStatus === 'online' ? 'text-green-700' : 'text-red-700'
                        } disabled:cursor-default`}
                        title={isOps ? 'Klik untuk simulasi status ONT Online/Offline' : undefined}
                      >
                        {c.onlineStatus === 'online'
                          ? `Online · ${c.bandwidthUsedMbps || 0} Mbps`
                          : 'Offline'}
                      </button>
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {isOps && (
                          <button
                            type="button"
                            onClick={() => handleToggleIsolir(c)}
                            title={c.status === 'isolir' ? 'Buka Isolir' : 'Isolir Real-Time'}
                            className={`p-1.5 rounded-md hover:bg-slate-100 ${
                              c.status === 'isolir' ? 'text-green-700' : 'text-red-700'
                            }`}
                          >
                            <Power className="w-4 h-4" />
                          </button>
                        )}
                        {profile.role !== 'pelanggan' && (
                          <button
                            type="button"
                            onClick={() => onOpenOnMap(c)}
                            title="Lihat di Peta FTTH"
                            className="p-1.5 rounded-md text-slate-600 hover:bg-slate-100 hover:text-blue-700"
                          >
                            <MapPin className="w-4 h-4" />
                          </button>
                        )}
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => onCreateInvoice(c)}
                            title="Buat Invoice Bulan Ini"
                            className="p-1.5 rounded-md text-slate-600 hover:bg-slate-100 hover:text-blue-700"
                          >
                            <FileText className="w-4 h-4" />
                          </button>
                        )}
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => openEdit(c)}
                            title="Edit Pelanggan"
                            className="p-1.5 rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                        )}
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteDocByPath('customers', c.id);
                              onNotify(`Pelanggan ${c.fullName} dihapus.`);
                            }}
                            title="Hapus Pelanggan"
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

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSave}
            className="bg-white border border-slate-200 rounded-xl w-full max-w-xl overflow-hidden my-8"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">
                {editingId
                  ? 'Edit Pelanggan'
                  : profile.role === 'pelanggan'
                    ? 'Formulir Pemasangan Baru'
                    : 'Tambah Pelanggan Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm max-h-[70vh] overflow-y-auto">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Kode Pelanggan</label>
                <input
                  required
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nama Lengkap</label>
                <input
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">No. WhatsApp</label>
                <input
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="0812..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Username PPPoE</label>
                <input
                  required
                  value={form.pppoeUser}
                  onChange={(e) => setForm({ ...form, pppoeUser: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Alamat Pemasangan</label>
                <input
                  required
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Paket Internet</label>
                <select
                  value={form.packageId || ''}
                  onChange={(e) => {
                    const pkg = packages.find((p) => p.id === e.target.value);
                    if (pkg) {
                      setForm({
                        ...form,
                        packageId: pkg.id,
                        packageName: pkg.name,
                        monthlyFee: pkg.price,
                      });
                    }
                  }}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="">{form.packageName}</option>
                  {packages.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatRupiah(p.price)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Biaya Bulanan (Rp)</label>
                <input
                  type="number"
                  required
                  value={form.monthlyFee}
                  onChange={(e) => setForm({ ...form, monthlyFee: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal Jatuh Tempo</label>
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={form.dueDay}
                  onChange={(e) => setForm({ ...form, dueDay: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Kode ODP</label>
                <input
                  value={form.odpCode}
                  onChange={(e) => setForm({ ...form, odpCode: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Latitude</label>
                <input
                  type="number"
                  step="any"
                  value={form.lat}
                  onChange={(e) => setForm({ ...form, lat: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono tabular-nums text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Longitude</label>
                <input
                  type="number"
                  step="any"
                  value={form.lng}
                  onChange={(e) => setForm({ ...form, lng: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono tabular-nums text-xs"
                />
              </div>
              {isAdmin && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Mitra / Marketing</label>
                  <input
                    value={form.mitraName}
                    onChange={(e) => setForm({ ...form, mitraName: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
              )}
              {isAdmin && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status Layanan</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as CustomerStatus })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="aktif">Aktif</option>
                    <option value="isolir">Isolir</option>
                    <option value="nonaktif">Nonaktif / Menunggu</option>
                  </select>
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg"
              >
                {saving ? 'Menyimpan...' : 'Simpan Data'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
