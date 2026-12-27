import { useMemo, useState } from 'react';
import { Plus, X, Trash2 } from 'lucide-react';
import {
  TICKET_CATEGORY_LABELS,
  type Customer,
  type Ticket,
  type TicketCategory,
  type TicketPriority,
  type TicketStatus,
  type UserProfile,
} from '../types';
import { createTicket, deleteDocByPath, updateTicket } from '../lib/dataService';

interface TicketsViewProps {
  profile: UserProfile;
  customers: Customer[];
  tickets: Ticket[];
  onNotify: (msg: string) => void;
}

export function TicketsView({ profile, customers, tickets, onNotify }: TicketsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'semua' | TicketStatus>('semua');
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [form, setForm] = useState({
    customerId: '',
    customerName: profile.displayName,
    subject: '',
    description: '',
    category: 'loss_signal' as TicketCategory,
    priority: 'sedang' as TicketPriority,
  });
  const [updateForm, setUpdateForm] = useState({
    status: 'diproses' as TicketStatus,
    assignedToName: '',
    resolution: '',
    priority: 'sedang' as TicketPriority,
  });

  const isAdmin = profile.role === 'admin';
  const isOps = isAdmin || profile.role === 'teknisi';

  const filtered = useMemo(
    () => tickets.filter((t) => statusFilter === 'semua' || t.status === statusFilter),
    [tickets, statusFilter],
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.subject.trim()) return;
    const cust = customers.find((c) => c.id === form.customerId);
    await createTicket({
      customerId: cust?.id || '',
      customerName: cust?.fullName || form.customerName || profile.displayName,
      customerOwnerUid: profile.role === 'pelanggan' ? profile.uid : cust?.ownerUid || '',
      subject: form.subject,
      description: form.description,
      category: form.category,
      priority: form.priority,
      status: 'baru',
      assignedToName: '',
      resolution: '',
    });
    setModalOpen(false);
    setForm({
      customerId: '',
      customerName: profile.displayName,
      subject: '',
      description: '',
      category: 'loss_signal',
      priority: 'sedang',
    });
    onNotify('Tiket gangguan baru berhasil dibuat.');
  };

  const openUpdate = (t: Ticket) => {
    setSelectedTicket(t);
    setUpdateForm({
      status: t.status,
      assignedToName: t.assignedToName || profile.displayName,
      resolution: t.resolution || '',
      priority: t.priority,
    });
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket) return;
    await updateTicket(selectedTicket.id, updateForm, isAdmin);
    setSelectedTicket(null);
    onNotify(`Tiket ${selectedTicket.ticketNumber} diperbarui.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Tiket Komplain &amp; Gangguan
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Penanganan cepat laporan gangguan jaringan, penugasan teknisi, dan riwayat penyelesaian.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Buat Tiket Baru
        </button>
      </div>

      <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start w-fit">
        {(['semua', 'baru', 'diproses', 'selesai', 'ditutup'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              statusFilter === st ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {st === 'semua'
              ? 'Semua'
              : st === 'baru'
                ? 'Baru'
                : st === 'diproses'
                  ? 'Diproses'
                  : st === 'selesai'
                    ? 'Selesai'
                    : 'Ditutup'}
          </button>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Tidak ada tiket pada status ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 border-b border-slate-200 bg-slate-50/70">
                  <th className="py-3 px-5 font-medium">Tiket &amp; Judul</th>
                  <th className="py-3 px-3 font-medium">Pelanggan &amp; Kategori</th>
                  <th className="py-3 px-3 font-medium">Prioritas</th>
                  <th className="py-3 px-3 font-medium">Teknisi</th>
                  <th className="py-3 px-3 font-medium">Status</th>
                  <th className="py-3 px-5 font-medium text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((t) => (
                  <tr key={t.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/50">
                    <td className="py-3 px-5">
                      <div className="text-xs font-semibold text-slate-900">{t.subject}</div>
                      <div className="text-[11px] font-mono text-slate-500">{t.ticketNumber}</div>
                    </td>
                    <td className="py-3 px-3">
                      <div className="text-xs font-medium text-slate-800">{t.customerName}</div>
                      <div className="text-[11px] text-slate-500">{TICKET_CATEGORY_LABELS[t.category]}</div>
                    </td>
                    <td className="py-3 px-3 text-xs font-medium">
                      <span
                        className={
                          t.priority === 'kritis'
                            ? 'text-red-700'
                            : t.priority === 'tinggi'
                              ? 'text-amber-700'
                              : 'text-slate-600'
                        }
                      >
                        {t.priority === 'kritis'
                          ? 'Kritis'
                          : t.priority === 'tinggi'
                            ? 'Tinggi'
                            : t.priority === 'sedang'
                              ? 'Sedang'
                              : 'Rendah'}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600">{t.assignedToName || '-'}</td>
                    <td className="py-3 px-3 text-xs font-medium">
                      <span
                        className={
                          t.status === 'selesai' || t.status === 'ditutup'
                            ? 'text-green-700'
                            : t.status === 'diproses'
                              ? 'text-blue-700'
                              : 'text-amber-700'
                        }
                      >
                        {t.status === 'baru'
                          ? 'Baru'
                          : t.status === 'diproses'
                            ? 'Diproses'
                            : t.status === 'selesai'
                              ? 'Selesai'
                              : 'Ditutup'}
                      </span>
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {isOps && (
                          <button
                            type="button"
                            onClick={() => openUpdate(t)}
                            className="text-xs font-medium text-blue-700 hover:underline"
                          >
                            Tindak Lanjut
                          </button>
                        )}
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteDocByPath('tickets', t.id);
                              onNotify(`Tiket ${t.ticketNumber} dihapus.`);
                            }}
                            className="p-1 text-slate-400 hover:text-red-700"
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

      {/* Create Ticket Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleCreate} className="bg-white border border-slate-200 rounded-xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">Buat Tiket Komplain</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 hover:bg-slate-100 rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              {profile.role !== 'pelanggan' && customers.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Pelanggan</label>
                  <select
                    value={form.customerId}
                    onChange={(e) => setForm({ ...form, customerId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="">Pilih pelanggan...</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.fullName} ({c.code})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Judul Gangguan</label>
                <input
                  required
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  placeholder="Contoh: Lampu LOS merah di modem"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Kategori</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value as TicketCategory })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    {(Object.keys(TICKET_CATEGORY_LABELS) as TicketCategory[]).map((cat) => (
                      <option key={cat} value={cat}>
                        {TICKET_CATEGORY_LABELS[cat]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Prioritas</label>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value as TicketPriority })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="rendah">Rendah</option>
                    <option value="sedang">Sedang</option>
                    <option value="tinggi">Tinggi</option>
                    <option value="kritis">Kritis</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Deskripsi Detail</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
            </div>
            <div className="px-6 py-4 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 rounded-lg">
                Batal
              </button>
              <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg">
                Kirim Tiket
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Update Ticket Modal */}
      {selectedTicket && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleUpdate} className="bg-white border border-slate-200 rounded-xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">Tindak Lanjut {selectedTicket.ticketNumber}</h3>
              <button type="button" onClick={() => setSelectedTicket(null)} className="p-1.5 hover:bg-slate-100 rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                <div className="font-semibold text-slate-900">{selectedTicket.subject}</div>
                <div className="text-xs text-slate-600 mt-1">{selectedTicket.description || 'Tidak ada catatan tambahan.'}</div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Status Penanganan</label>
                <select
                  value={updateForm.status}
                  onChange={(e) => setUpdateForm({ ...updateForm, status: e.target.value as TicketStatus })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="baru">Baru</option>
                  <option value="diproses">Diproses</option>
                  <option value="selesai">Selesai</option>
                  <option value="ditutup">Ditutup</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Teknisi Penanggung Jawab</label>
                <input
                  value={updateForm.assignedToName}
                  onChange={(e) => setUpdateForm({ ...updateForm, assignedToName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Catatan Penyelesaian</label>
                <textarea
                  rows={3}
                  value={updateForm.resolution}
                  onChange={(e) => setUpdateForm({ ...updateForm, resolution: e.target.value })}
                  placeholder="Contoh: Sambungan patchcord di ODP diganti, sinyal kembali -18 dBm."
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
            </div>
            <div className="px-6 py-4 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setSelectedTicket(null)} className="px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 rounded-lg">
                Batal
              </button>
              <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg">
                Simpan Perubahan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
