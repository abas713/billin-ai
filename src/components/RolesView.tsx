import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { ROLE_LABELS, type UserProfile, type UserRole } from '../types';
import { fetchAllUsers, updateUserRole } from '../lib/dataService';

interface RolesViewProps {
  profile: UserProfile;
  onNotify: (msg: string) => void;
}

const MATRIX: { role: UserRole; akses: string }[] = [
  { role: 'admin', akses: 'Semua modul: Billing, Kasir, Keuangan, WA, Tiket, RADIUS/MikroTik, Peta FTTH, Gateway, dan Manajemen Role.' },
  { role: 'teknisi', akses: 'Dashboard, Pelanggan (status & ODP), Tiket Komplain, RADIUS/MikroTik (isolir & sesi), dan Peta FTTH.' },
  { role: 'marketing', akses: 'Dashboard, Pelanggan (registrasi baru), Invoice (lihat), dan Peta FTTH (monitoring cakupan area).' },
  { role: 'mitra', akses: 'Dashboard, Pelanggan area binaan, Invoice, dan laporan komisi.' },
  { role: 'pelanggan', akses: 'Portal Pelanggan: Status layanan, bayar tagihan online, cetak invoice, dan kirim tiket gangguan.' },
];

export function RolesView({ profile, onNotify }: RolesViewProps) {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const data = await fetchAllUsers();
      setUsers(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (profile.role === 'admin') {
      load();
    }
  }, [profile.role]);

  if (profile.role !== 'admin') {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
        Halaman Manajemen Role hanya dapat diakses oleh Administrator.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Manajemen Role &amp; Pengguna
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Atur hak akses akun terdaftar untuk Admin, Teknisi, Pelanggan, Marketing, dan Mitra.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Muat Ulang
        </button>
      </div>

      {/* Role matrix */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">Matriks Hak Akses Role</h2>
        </div>
        <div className="divide-y divide-slate-100">
          {MATRIX.map((m) => (
            <div key={m.role} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-900 w-36 shrink-0">{ROLE_LABELS[m.role]}</span>
              <span className="text-slate-600 flex-1">{m.akses}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Users table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">Daftar Akun Pengguna ({users.length})</h2>
        </div>
        {users.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">Belum ada pengguna terdaftar.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 border-b border-slate-200 bg-slate-50/70">
                  <th className="py-3 px-5 font-medium">Nama &amp; Email</th>
                  <th className="py-3 px-3 font-medium">Role Akses</th>
                  <th className="py-3 px-3 font-medium">Status</th>
                  <th className="py-3 px-5 font-medium text-right">Komisi (%)</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.uid} className="border-b border-slate-100 last:border-0">
                    <td className="py-3 px-5">
                      <div className="text-xs font-medium text-slate-900">{u.displayName}</div>
                      <div className="text-[11px] font-mono text-slate-500">{u.email}</div>
                    </td>
                    <td className="py-3 px-3">
                      <select
                        value={u.role}
                        onChange={async (e) => {
                          const nextRole = e.target.value as UserRole;
                          await updateUserRole(u.uid, {
                            role: nextRole,
                            status: u.status,
                            partnerCode: u.partnerCode,
                            commissionRate: u.commissionRate,
                          });
                          setUsers((prev) =>
                            prev.map((item) => (item.uid === u.uid ? { ...item, role: nextRole } : item)),
                          );
                          onNotify(`Role ${u.displayName} diubah menjadi ${ROLE_LABELS[nextRole]}.`);
                        }}
                        className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white"
                      >
                        {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                          <option key={r} value={r}>
                            {ROLE_LABELS[r]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-3">
                      <button
                        type="button"
                        onClick={async () => {
                          const nextStatus = u.status === 'aktif' ? 'nonaktif' : 'aktif';
                          await updateUserRole(u.uid, {
                            role: u.role,
                            status: nextStatus,
                            partnerCode: u.partnerCode,
                            commissionRate: u.commissionRate,
                          });
                          setUsers((prev) =>
                            prev.map((item) => (item.uid === u.uid ? { ...item, status: nextStatus } : item)),
                          );
                          onNotify(`Status akun ${u.displayName} diubah ke ${nextStatus}.`);
                        }}
                        className={`text-xs font-medium ${u.status === 'aktif' ? 'text-green-700' : 'text-red-700'}`}
                      >
                        {u.status === 'aktif' ? 'Aktif' : 'Nonaktif'}
                      </button>
                    </td>
                    <td className="py-3 px-5 text-right font-mono tabular-nums text-xs text-slate-600">
                      {u.commissionRate ?? 0}%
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
