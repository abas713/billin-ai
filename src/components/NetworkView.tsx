import { useState } from 'react';
import { Server, Power, Plus, X, Trash2, ShieldAlert } from 'lucide-react';
import type { Customer, Invoice, NetworkDevice, UserProfile } from '../types';
import { deleteDocByPath, saveNetworkDevice, toggleCustomerIsolir } from '../lib/dataService';

interface NetworkViewProps {
  profile: UserProfile;
  devices: NetworkDevice[];
  customers: Customer[];
  invoices: Invoice[];
  onNotify: (msg: string) => void;
}

export function NetworkView({ profile, devices, customers, invoices, onNotify }: NetworkViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    name: '',
    deviceType: 'MikroTik' as 'MikroTik' | 'RADIUS',
    host: '10.10.0.3',
    apiPort: 8728,
    status: 'terhubung' as 'terhubung' | 'terputus',
    autoIsolir: true,
    activeSessions: 0,
    totalBandwidthMbps: 0,
    cpuLoad: 12,
    note: '',
  });
  const [runningAuto, setRunningAuto] = useState(false);

  const isAdmin = profile.role === 'admin';
  const isOps = isAdmin || profile.role === 'teknisi';

  const handleSaveDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    await saveNetworkDevice(form);
    setModalOpen(false);
    setForm({
      name: '',
      deviceType: 'MikroTik',
      host: '10.10.0.3',
      apiPort: 8728,
      status: 'terhubung',
      autoIsolir: true,
      activeSessions: 0,
      totalBandwidthMbps: 0,
      cpuLoad: 12,
      note: '',
    });
    onNotify('Perangkat jaringan berhasil ditambahkan.');
  };

  const handleAutoIsolirOverdue = async () => {
    const overdueCustomerIds = new Set(
      invoices.filter((i) => i.status === 'jatuh_tempo').map((i) => i.customerId),
    );
    const targets = customers.filter((c) => overdueCustomerIds.has(c.id) && c.status === 'aktif');
    if (targets.length === 0) {
      onNotify('Tidak ada pelanggan aktif dengan tagihan jatuh tempo yang perlu diisolir.');
      return;
    }
    setRunningAuto(true);
    try {
      for (const c of targets) {
        await toggleCustomerIsolir(c, 'isolir');
      }
      onNotify(`${targets.length} pelanggan jatuh tempo berhasil diisolir otomatis via RADIUS/MikroTik.`);
    } finally {
      setRunningAuto(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            RADIUS Server &amp; MikroTik
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Integrasi isolir pelanggan real-time, sesi PPPoE aktif, dan kontrol limit bandwidth.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isOps && (
            <button
              type="button"
              onClick={handleAutoIsolirOverdue}
              disabled={runningAuto}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-red-700 hover:bg-red-800 disabled:opacity-60 rounded-lg whitespace-nowrap"
            >
              <ShieldAlert className="w-4 h-4" />
              {runningAuto ? 'Memproses...' : 'Jalankan Auto-Isolir Jatuh Tempo'}
            </button>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-900 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Tambah Router / NAS
            </button>
          )}
        </div>
      </div>

      {/* Devices Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {devices.length === 0 ? (
          <div className="md:col-span-2 xl:col-span-3 bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
            Belum ada perangkat MikroTik atau server RADIUS terdaftar.
          </div>
        ) : (
          devices.map((dev) => (
            <div key={dev.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                    <Server className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{dev.name}</div>
                    <div className="text-xs font-mono text-slate-500">
                      {dev.deviceType} · {dev.host}:{dev.apiPort}
                    </div>
                  </div>
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteDocByPath('network_devices', dev.id);
                      onNotify(`Perangkat ${dev.name} dihapus.`);
                    }}
                    className="p-1 text-slate-400 hover:text-red-700"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 gap-3 pt-3 border-t border-slate-100 text-center">
                <div>
                  <div className="text-[11px] text-slate-500">Sesi Aktif</div>
                  <div className="text-sm font-semibold font-mono tabular-nums text-slate-900">
                    {dev.activeSessions ?? 0}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">Bandwidth</div>
                  <div className="text-sm font-semibold font-mono tabular-nums text-slate-900">
                    {dev.totalBandwidthMbps ?? 0} Mb
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-500">CPU</div>
                  <div className="text-sm font-semibold font-mono tabular-nums text-slate-900">
                    {dev.cpuLoad ?? 0}%
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
                <span className={dev.status === 'terhubung' ? 'text-green-700 font-medium' : 'text-red-700 font-medium'}>
                  {dev.status === 'terhubung' ? 'Terhubung' : 'Terputus'}
                </span>
                <button
                  type="button"
                  disabled={!isOps}
                  onClick={async () => {
                    await saveNetworkDevice(
                      {
                        name: dev.name,
                        deviceType: dev.deviceType,
                        host: dev.host,
                        apiPort: dev.apiPort,
                        status: dev.status,
                        autoIsolir: !dev.autoIsolir,
                        activeSessions: dev.activeSessions,
                        totalBandwidthMbps: dev.totalBandwidthMbps,
                        cpuLoad: dev.cpuLoad,
                        note: dev.note,
                      },
                      dev.id,
                    );
                    onNotify(`Auto-isolir pada ${dev.name} ${!dev.autoIsolir ? 'diaktifkan' : 'dinonaktifkan'}.`);
                  }}
                  className={`font-medium ${dev.autoIsolir ? 'text-blue-700' : 'text-slate-500'}`}
                >
                  Auto-Isolir: {dev.autoIsolir ? 'Aktif' : 'Nonaktif'}
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Bandwidth & Session Control Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">
            Sesi PPPoE &amp; Manajemen Bandwidth Pelanggan
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Kontrol pemutusan CoA / isolir real-time serta pemantauan trafik aktif per pelanggan.
          </p>
        </div>
        {customers.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">Belum ada sesi pelanggan aktif.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 border-b border-slate-200 bg-slate-50/70">
                  <th className="py-3 px-5 font-medium">Pelanggan &amp; PPPoE</th>
                  <th className="py-3 px-3 font-medium">IP Address</th>
                  <th className="py-3 px-3 font-medium">Profil Paket</th>
                  <th className="py-3 px-3 font-medium text-right">Pemakaian</th>
                  <th className="py-3 px-3 font-medium">Status RADIUS</th>
                  <th className="py-3 px-5 font-medium text-right">Kontrol</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/50">
                    <td className="py-3 px-5">
                      <div className="text-xs font-medium text-slate-900">{c.fullName}</div>
                      <div className="text-[11px] font-mono text-slate-500">{c.pppoeUser}</div>
                    </td>
                    <td className="py-3 px-3 text-xs font-mono tabular-nums text-slate-600">
                      {c.ipAddress || '-'}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-700">{c.packageName}</td>
                    <td className="py-3 px-3 text-right text-xs font-mono tabular-nums text-slate-900">
                      {c.onlineStatus === 'online' ? `${c.bandwidthUsedMbps || 0} Mbps` : '0 Mbps'}
                    </td>
                    <td className="py-3 px-3 text-xs font-medium">
                      <span className={c.status === 'isolir' ? 'text-red-700' : 'text-green-700'}>
                        {c.status === 'isolir' ? 'Isolir (Blocked)' : 'Aktif'}
                      </span>
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      {isOps && (
                        <button
                          type="button"
                          onClick={async () => {
                            const next = c.status === 'isolir' ? 'aktif' : 'isolir';
                            await toggleCustomerIsolir(c, next);
                            onNotify(
                              next === 'isolir'
                                ? `Sesi ${c.pppoeUser} diputus & diisolir.`
                                : `Sesi ${c.pppoeUser} kembali aktif.`,
                            );
                          }}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md ${
                            c.status === 'isolir'
                              ? 'text-green-700 bg-green-50 hover:bg-green-100'
                              : 'text-red-700 bg-red-50 hover:bg-red-100'
                          }`}
                        >
                          <Power className="w-3.5 h-3.5" />
                          {c.status === 'isolir' ? 'Buka Isolir' : 'Isolir'}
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

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleSaveDevice} className="bg-white border border-slate-200 rounded-xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">Tambah Router MikroTik / RADIUS</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 hover:bg-slate-100 rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nama Perangkat</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Contoh: MikroTik RB4011 POP Selatan"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tipe</label>
                  <select
                    value={form.deviceType}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        deviceType: e.target.value as 'MikroTik' | 'RADIUS',
                        apiPort: e.target.value === 'RADIUS' ? 1812 : 8728,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="MikroTik">MikroTik RouterOS</option>
                    <option value="RADIUS">FreeRADIUS Server</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Port API / Auth</label>
                  <input
                    type="number"
                    required
                    value={form.apiPort}
                    onChange={(e) => setForm({ ...form, apiPort: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Host / IP Address</label>
                <input
                  required
                  value={form.host}
                  onChange={(e) => setForm({ ...form, host: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                />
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
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 rounded-lg">
                Batal
              </button>
              <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg">
                Simpan Perangkat
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
