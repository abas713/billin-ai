import { useState } from 'react';
import { ShieldCheck, Wifi, MapPin, CreditCard, ArrowRight, Loader2 } from 'lucide-react';
import { ROLE_LABELS, type UserRole } from '../types';

interface AuthViewProps {
  onGoogleLogin: () => Promise<void>;
  loading: boolean;
  error: string | null;
}

const ROLE_PREVIEW: { role: UserRole; desc: string }[] = [
  { role: 'admin', desc: 'Kontrol penuh billing, keuangan, role, dan perangkat' },
  { role: 'teknisi', desc: 'Tiket gangguan, monitoring FTTH, dan isolir MikroTik' },
  { role: 'pelanggan', desc: 'Bayar tagihan online, cetak invoice, dan buat tiket' },
  { role: 'marketing', desc: 'Input prospek dan registrasi pelanggan baru' },
  { role: 'mitra', desc: 'Pantau pelanggan area binaan dan komisi bulanan' },
];

export function AuthView({ onGoogleLogin, loading, error }: AuthViewProps) {
  const [activeTab, setActiveTab] = useState<'login' | 'register'>('login');
  const [imageError, setImageError] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Left architectural photography column */}
      <div className="relative lg:w-[46%] xl:w-[50%] bg-slate-900 min-h-[260px] lg:min-h-screen overflow-hidden flex flex-col justify-between">
        {!imageError ? (
          <img
            src="/src/assets/images/login_fiber_noc_1798349596084.jpg"
            alt="Infrastruktur jaringan fiber optik NusantaraNet"
            referrerPolicy="no-referrer"
            onError={() => setImageError(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-80"
          />
        ) : (
          <div className="absolute inset-0 bg-slate-900" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/35" />

        <div className="relative z-10 p-8 lg:p-10">
          <div className="flex items-center gap-2.5 text-white">
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center shrink-0">
              <Wifi className="w-4 h-4 text-white" />
            </div>
            <span className="text-lg font-bold tracking-tight">NusantaraNet</span>
          </div>
        </div>

        <div className="relative z-10 p-8 lg:p-10 text-white">
          <h1
            className="text-2xl lg:text-4xl font-semibold tracking-tight leading-tight mb-4 max-w-lg"
            style={{ textWrap: 'balance' }}
          >
            Operasional billing ISP dan peta FTTH dalam satu kendali terpadu
          </h1>
          <p className="text-sm lg:text-base text-slate-200 max-w-md leading-relaxed mb-8">
            Kelola pelanggan PPPoE, cetak invoice dan struk thermal, automasi WhatsApp, isolir
            MikroTik/RADIUS, hingga monitoring titik jaringan secara real-time.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-white/15 pt-5 text-xs text-slate-200">
            <div className="flex items-start gap-2">
              <CreditCard className="w-4 h-4 text-blue-300 shrink-0 mt-0.5" />
              <span>QRIS, VA &amp; Struk Thermal</span>
            </div>
            <div className="flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-blue-300 shrink-0 mt-0.5" />
              <span>Auto-Isolir RADIUS &amp; MikroTik</span>
            </div>
            <div className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-blue-300 shrink-0 mt-0.5" />
              <span>Peta OLT, ODC, ODP &amp; ONT</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right login & new customer registration form */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 lg:p-16">
        <div className="w-full max-w-md">
          <div className="mb-8">
            <h2 className="text-2xl font-semibold text-slate-900 tracking-tight">
              {activeTab === 'login' ? 'Masuk ke Workspace' : 'Registrasi Pelanggan Baru'}
            </h2>
            <p className="text-sm text-slate-600 mt-1.5">
              {activeTab === 'login'
                ? 'Gunakan akun Google Anda untuk mengakses dashboard sesuai hak akses.'
                : 'Daftar sebagai pelanggan baru dengan akun Google, lalu lengkapi alamat pemasangan.'}
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg mb-6">
            <button
              type="button"
              onClick={() => setActiveTab('login')}
              className={`flex-1 py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                activeTab === 'login'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Masuk Akun
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('register')}
              className={`flex-1 py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                activeTab === 'register'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Daftar Pelanggan
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            {activeTab === 'login' ? (
              <div className="space-y-4">
                <p className="text-sm text-slate-600 leading-relaxed">
                  Sistem akan otomatis memuat menu sesuai role yang terdaftar pada akun Anda
                  (Admin, Teknisi, Pelanggan, Marketing, atau Mitra).
                </p>
                {error && (
                  <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
                    {error}
                  </div>
                )}
                <button
                  type="button"
                  onClick={onGoogleLogin}
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                >
                  {loading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ArrowRight className="w-4 h-4" />
                  )}
                  {loading ? 'Menghubungkan...' : 'Masuk dengan Google'}
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="text-sm text-slate-600 space-y-2 leading-relaxed">
                  <p>Alur pendaftaran pelanggan baru:</p>
                  <ol className="list-decimal list-inside space-y-1 text-xs text-slate-600">
                    <li>Klik tombol verifikasi akun Google di bawah.</li>
                    <li>Isi formulir lokasi pemasangan, nomor WhatsApp, dan pilihan paket.</li>
                    <li>Tim teknisi akan melakukan survei ODP dan aktivasi PPPoE.</li>
                  </ol>
                </div>
                {error && (
                  <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
                    {error}
                  </div>
                )}
                <button
                  type="button"
                  onClick={onGoogleLogin}
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                >
                  {loading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ArrowRight className="w-4 h-4" />
                  )}
                  {loading ? 'Menghubungkan...' : 'Lanjutkan Pendaftaran via Google'}
                </button>
              </div>
            )}
          </div>

          <div className="mt-8 pt-6 border-t border-slate-200">
            <h3 className="text-xs font-semibold text-slate-500 mb-3">
              Dukungan Hak Akses Multi-Role
            </h3>
            <div className="space-y-2">
              {ROLE_PREVIEW.map((item) => (
                <div key={item.role} className="flex items-baseline justify-between gap-4 text-xs">
                  <span className="font-medium text-slate-900 whitespace-nowrap shrink-0">
                    {ROLE_LABELS[item.role]}
                  </span>
                  <span className="text-slate-500 text-right">{item.desc}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
