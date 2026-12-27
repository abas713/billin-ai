import { useState } from 'react';
import { Plus, Trash2, Save, X } from 'lucide-react';
import {
  DEFAULT_GATEWAYS,
  formatRupiah,
  type AppSetting,
  type ServicePackage,
  type UserProfile,
} from '../types';
import { deleteDocByPath, saveAppSetting, savePackage } from '../lib/dataService';

interface PackagesGatewayViewProps {
  profile: UserProfile;
  packages: ServicePackage[];
  setting: AppSetting;
  onNotify: (msg: string) => void;
}

export function PackagesGatewayView({
  profile,
  packages,
  setting,
  onNotify,
}: PackagesGatewayViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [pkgForm, setPkgForm] = useState({
    name: '',
    speedDownMbps: 30,
    speedUpMbps: 15,
    price: 225000,
    mikrotikProfile: 'pppoe-30m',
    radiusGroup: 'grp-home-30',
    description: '',
    active: true,
  });
  const [gateways, setGateways] = useState(setting.gateways || DEFAULT_GATEWAYS);
  const [companyForm, setCompanyForm] = useState({
    ispName: setting.ispName || 'NusantaraNet Fiber',
    tagline: setting.tagline || 'Layanan Internet Fiber Optic FTTH Terpercaya',
    phone: setting.phone || '0812-8800-4455',
    address: setting.address || 'Jl. Gatot Subroto Kav. 28, Jakarta Selatan',
    autoIsolirDays: setting.autoIsolirDays ?? 3,
  });

  const isAdmin = profile.role === 'admin';

  const handleAddPackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pkgForm.name.trim()) return;
    await savePackage(pkgForm);
    setModalOpen(false);
    setPkgForm({
      name: '',
      speedDownMbps: 30,
      speedUpMbps: 15,
      price: 225000,
      mikrotikProfile: 'pppoe-30m',
      radiusGroup: 'grp-home-30',
      description: '',
      active: true,
    });
    onNotify('Paket layanan baru berhasil disimpan.');
  };

  const handleSaveSettings = async () => {
    await saveAppSetting({ ...setting, ...companyForm, gateways });
    onNotify('Pengaturan profil ISP & gateway pembayaran disimpan.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Paket Layanan &amp; Payment Gateway
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Atur kecepatan bandwidth PPPoE, integrasi gateway pembayaran populer, dan header struk/invoice.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Tambah Paket
          </button>
        )}
      </div>

      {/* Packages */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {packages.map((pkg) => (
          <div key={pkg.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="text-sm font-semibold text-slate-900">{pkg.name}</div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteDocByPath('packages', pkg.id);
                      onNotify(`Paket ${pkg.name} dihapus.`);
                    }}
                    className="p-1 text-slate-400 hover:text-red-700"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <div className="mt-2 text-xl font-bold font-mono tabular-nums text-blue-700">
                {formatRupiah(pkg.price)}
                <span className="text-xs font-normal text-slate-500">/bln</span>
              </div>
              <div className="text-xs font-mono text-slate-600 mt-2">
                {pkg.speedDownMbps} / {pkg.speedUpMbps} Mbps
              </div>
              <p className="text-xs text-slate-500 mt-2">{pkg.description || '-'}</p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 text-[11px] font-mono text-slate-500">
              Profil: {pkg.mikrotikProfile}
            </div>
          </div>
        ))}
      </div>

      {/* Payment Gateways */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Integrasi Payment Gateway Populer</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Aktifkan kanal QRIS, Virtual Account, dan E-Wallet yang tersedia untuk pelanggan.
            </p>
          </div>
        </div>
        <div className="divide-y divide-slate-100">
          {gateways.map((gw, idx) => (
            <div key={gw.provider} className="px-5 py-3.5 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-slate-900">{gw.label}</div>
                <div className="text-xs text-slate-500">
                  Biaya: {gw.feeLabel} · Mode: {gw.mode}
                </div>
              </div>
              <button
                type="button"
                disabled={!isAdmin}
                onClick={() => {
                  const next = gateways.map((item, i) =>
                    i === idx ? { ...item, isActive: !item.isActive } : item,
                  );
                  setGateways(next);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                  gw.isActive
                    ? 'bg-green-50 border-green-200 text-green-700'
                    : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}
              >
                {gw.isActive ? 'Aktif' : 'Nonaktif'}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Company Header Settings */}
      {isAdmin && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Profil Perusahaan (Header Invoice &amp; Struk Thermal)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nama ISP</label>
              <input
                value={companyForm.ispName}
                onChange={(e) => setCompanyForm({ ...companyForm, ispName: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">No. Telepon / WA</label>
              <input
                value={companyForm.phone}
                onChange={(e) => setCompanyForm({ ...companyForm, phone: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Alamat Kantor</label>
              <input
                value={companyForm.address}
                onChange={(e) => setCompanyForm({ ...companyForm, address: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Toleransi Auto-Isolir (Hari setelah tempo)</label>
              <input
                type="number"
                min={0}
                max={60}
                value={companyForm.autoIsolirDays}
                onChange={(e) => setCompanyForm({ ...companyForm, autoIsolirDays: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSaveSettings}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
            >
              <Save className="w-4 h-4" />
              Simpan Pengaturan
            </button>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleAddPackage} className="bg-white border border-slate-200 rounded-xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">Tambah Paket Internet</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 hover:bg-slate-100 rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nama Paket</label>
                <input
                  required
                  value={pkgForm.name}
                  onChange={(e) => setPkgForm({ ...pkgForm, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Down (Mbps)</label>
                  <input
                    type="number"
                    value={pkgForm.speedDownMbps}
                    onChange={(e) => setPkgForm({ ...pkgForm, speedDownMbps: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Up (Mbps)</label>
                  <input
                    type="number"
                    value={pkgForm.speedUpMbps}
                    onChange={(e) => setPkgForm({ ...pkgForm, speedUpMbps: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Harga (Rp)</label>
                  <input
                    type="number"
                    value={pkgForm.price}
                    onChange={(e) => setPkgForm({ ...pkgForm, price: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Profil PPPoE MikroTik</label>
                <input
                  required
                  value={pkgForm.mikrotikProfile}
                  onChange={(e) => setPkgForm({ ...pkgForm, mikrotikProfile: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Deskripsi</label>
                <input
                  value={pkgForm.description}
                  onChange={(e) => setPkgForm({ ...pkgForm, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
            </div>
            <div className="px-6 py-4 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 rounded-lg">
                Batal
              </button>
              <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg">
                Simpan Paket
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
