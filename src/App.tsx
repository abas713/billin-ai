import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  LayoutDashboard,
  Users,
  FileText,
  Receipt,
  TrendingUp,
  MessageCircle,
  LifeBuoy,
  Server,
  MapPin,
  Package,
  ShieldCheck,
  LogOut,
  Menu,
  X,
  Wifi,
} from 'lucide-react';
import { auth, googleProvider } from './lib/firebase';
import {
  createInvoiceForCustomer,
  ensureUserProfile,
  fetchAppSetting,
  logWaNotification,
  processPayment,
  seedSampleIspData,
  subscribeCollection,
} from './lib/dataService';
import {
  DEFAULT_GATEWAYS,
  DEFAULT_WA_TEMPLATE,
  formatMonthKey,
  formatRupiah,
  normalizePhoneWa,
  renderWaMessage,
  ROLE_LABELS,
  type AppSetting,
  type Customer,
  type Expense,
  type FtthNode,
  type Invoice,
  type NavSection,
  type NetworkDevice,
  type ServicePackage,
  type Ticket,
  type Transaction,
  type UserProfile,
  type UserRole,
  type WaLog,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthView } from './components/AuthView';
import { DashboardView } from './components/DashboardView';
import { CustomersView } from './components/CustomersView';
import { InvoicesView } from './components/InvoicesView';
import { CashierView } from './components/CashierView';
import { FinanceView } from './components/FinanceView';
import { WhatsAppView } from './components/WhatsAppView';
import { TicketsView } from './components/TicketsView';
import { NetworkView } from './components/NetworkView';
import { FtthMapView } from './components/FtthMapView';
import { PackagesGatewayView } from './components/PackagesGatewayView';
import { RolesView } from './components/RolesView';
import {
  InvoicePrintModal,
  OnlinePaymentModal,
  ThermalReceiptModal,
} from './components/PrintModals';

interface NavItem {
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
  roles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'teknisi', 'pelanggan', 'marketing', 'mitra'] },
  { id: 'customers', label: 'Pelanggan', icon: Users, roles: ['admin', 'teknisi', 'pelanggan', 'marketing', 'mitra'] },
  { id: 'invoices', label: 'Invoice & Tagihan', icon: FileText, roles: ['admin', 'pelanggan', 'marketing', 'mitra'] },
  { id: 'cashier', label: 'Kasir & Struk', icon: Receipt, roles: ['admin'] },
  { id: 'finance', label: 'Laporan Keuangan', icon: TrendingUp, roles: ['admin'] },
  { id: 'whatsapp', label: 'Notifikasi WA', icon: MessageCircle, roles: ['admin'] },
  { id: 'tickets', label: 'Tiket Komplain', icon: LifeBuoy, roles: ['admin', 'teknisi', 'pelanggan', 'marketing', 'mitra'] },
  { id: 'network', label: 'RADIUS & MikroTik', icon: Server, roles: ['admin', 'teknisi'] },
  { id: 'ftth_map', label: 'Peta FTTH', icon: MapPin, roles: ['admin', 'teknisi', 'marketing', 'mitra'] },
  { id: 'packages', label: 'Paket & Gateway', icon: Package, roles: ['admin', 'marketing', 'mitra'] },
  { id: 'roles', label: 'Manajemen Role', icon: ShieldCheck, roles: ['admin'] },
];

const DEFAULT_SETTING: AppSetting = {
  ispName: 'NusantaraNet Fiber',
  tagline: 'Layanan Internet Fiber Optic FTTH Terpercaya',
  phone: '0812-8800-4455',
  address: 'Jl. Gatot Subroto Kav. 28, Jakarta Selatan',
  waTemplate: DEFAULT_WA_TEMPLATE,
  autoIsolirDays: 3,
  gateways: DEFAULT_GATEWAYS,
  seeded: false,
};

function WorkspaceApp() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [section, setSection] = useState<NavSection>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  // Domain states
  const [setting, setSetting] = useState<AppSetting>(DEFAULT_SETTING);
  const [packages, setPackages] = useState<ServicePackage[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [ftthNodes, setFtthNodes] = useState<FtthNode[]>([]);
  const [networkDevices, setNetworkDevices] = useState<NetworkDevice[]>([]);
  const [waLogs, setWaLogs] = useState<WaLog[]>([]);

  // Modal states
  const [printInvoice, setPrintInvoice] = useState<Invoice | null>(null);
  const [payInvoice, setPayInvoice] = useState<Invoice | null>(null);
  const [printTx, setPrintTx] = useState<{ tx: Transaction; width: '58mm' | '80mm' } | null>(null);
  const [focusCustomerId, setFocusCustomerId] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 4000);
  };

  // Google Maps Platform demo key quota listener (Case A)
  useEffect(() => {
    const handler = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const p = await ensureUserProfile({
            uid: user.uid,
            email: user.email,
            displayName: user.displayName,
            emailVerified: user.emailVerified,
          });
          setProfile(p);
          const s = await fetchAppSetting();
          if (s) setSetting({ ...DEFAULT_SETTING, ...s });
        } catch (err) {
          setAuthError(err instanceof Error ? err.message : 'Gagal memuat profil pengguna.');
        }
      } else {
        setProfile(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Role-gated Firestore listeners
  const uid = profile?.uid || '';
  const role = profile?.role;
  useEffect(() => {
    if (!authReady || !firebaseUser || !uid || !role) return;
    const unsubs: (() => void)[] = [];
    const isStaff = role === 'admin' || role === 'teknisi' || role === 'marketing' || role === 'mitra';
    const isOps = role === 'admin' || role === 'teknisi';

    unsubs.push(subscribeCollection<ServicePackage>('packages', role, uid, setPackages, 50));
    unsubs.push(subscribeCollection<Customer>('customers', role, uid, setCustomers, 120));
    unsubs.push(subscribeCollection<Invoice>('invoices', role, uid, setInvoices, 150));
    unsubs.push(subscribeCollection<Transaction>('transactions', role, uid, setTransactions, 150));
    unsubs.push(subscribeCollection<Ticket>('tickets', role, uid, setTickets, 100));

    if (isStaff) {
      unsubs.push(subscribeCollection<FtthNode>('ftth_nodes', role, uid, setFtthNodes, 100));
    }
    if (isOps) {
      unsubs.push(subscribeCollection<NetworkDevice>('network_devices', role, uid, setNetworkDevices, 40));
    }
    if (role === 'admin') {
      unsubs.push(subscribeCollection<Expense>('expenses', role, uid, setExpenses, 120));
      unsubs.push(subscribeCollection<WaLog>('wa_logs', role, uid, setWaLogs, 100));
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, firebaseUser, uid, role]);

  const allowedNav = useMemo(
    () => (profile ? NAV_ITEMS.filter((item) => item.roles.includes(profile.role)) : []),
    [profile],
  );

  useEffect(() => {
    if (profile && !allowedNav.some((item) => item.id === section)) {
      setSection('dashboard');
    }
  }, [profile, allowedNav, section]);

  const handleGoogleLogin = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal masuk dengan Google.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSeed = async () => {
    if (!profile) return;
    setSeeding(true);
    try {
      await seedSampleIspData(profile.displayName);
      setSetting((prev) => ({ ...prev, seeded: true }));
      notify('Data sampel ISP berhasil dimuat ke database Firestore.');
    } finally {
      setSeeding(false);
    }
  };

  const handleSendWaReminder = async (inv: Invoice) => {
    const phone = inv.customerPhone || '081200000000';
    const message = renderWaMessage(setting.waTemplate || DEFAULT_WA_TEMPLATE, {
      nama: inv.customerName,
      bulan: inv.period,
      invoice: inv.invoiceNumber,
      nominal: formatRupiah(inv.total),
      jatuh_tempo: inv.dueDate,
    });
    await logWaNotification({
      customerId: inv.customerId,
      customerName: inv.customerName,
      phone,
      invoiceNumber: inv.invoiceNumber,
      message,
      triggerType: 'manual',
      status: 'terkirim',
      sentAt: new Date().toISOString(),
    });
    const url = `https://wa.me/${normalizePhoneWa(phone)}?text=${encodeURIComponent(message)}`;
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(url).catch(() => {});
    }
    notify(`Pengingat WA ${inv.customerName} dicatat & tautan wa.me disalin.`);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-600">
        Memuat NusantaraNet Billing...
      </div>
    );
  }

  if (!firebaseUser || !profile) {
    return <AuthView onGoogleLogin={handleGoogleLogin} loading={authLoading} error={authError} />;
  }

  const activeNavMeta = allowedNav.find((n) => n.id === section);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Google Maps Platform quota notice (Case A demo key) */}
      {quotaExceeded && (
        <div className="no-print bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <div className="flex flex-1 min-h-0">
        {/* Mobile sidebar backdrop */}
        {sidebarOpen && (
          <div
            onClick={() => setSidebarOpen(false)}
            className="no-print fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          />
        )}

        {/* Left Sidebar */}
        <aside
          className={`no-print fixed lg:sticky top-0 left-0 z-40 h-screen w-64 bg-slate-900 text-slate-200 flex flex-col shrink-0 transition-transform duration-200 lg:translate-x-0 ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="px-5 h-16 flex items-center justify-between border-b border-slate-800 shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center shrink-0">
                <Wifi className="w-4 h-4 text-white" />
              </div>
              <span className="text-base font-bold text-white tracking-tight whitespace-nowrap">
                NusantaraNet
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1.5 text-slate-400 hover:text-white"
              aria-label="Tutup menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
            {allowedNav.map((item) => {
              const Icon = item.icon;
              const isActive = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSection(item.id);
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-blue-700 text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Profile footer */}
          <div className="p-4 border-t border-slate-800 shrink-0">
            <div className="flex items-center gap-3 mb-3">
              {!avatarError ? (
                <img
                  src="/src/assets/images/avatar_isp_admin_1798349594805.jpg"
                  alt={profile.displayName}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarError(true)}
                  className="w-9 h-9 rounded-full object-cover shrink-0 border border-slate-700"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-slate-700 text-white text-xs font-semibold flex items-center justify-center shrink-0">
                  {profile.displayName.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="text-sm font-medium text-white truncate">{profile.displayName}</div>
                <div className="text-xs text-slate-400 truncate">{ROLE_LABELS[profile.role]}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 hover:text-white rounded-lg transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              Keluar Akun
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Bar */}
          <header className="no-print h-16 bg-white border-b border-slate-200 px-4 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-20 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100"
                aria-label="Buka menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="text-sm text-slate-500 truncate whitespace-nowrap">
                <span>{setting.ispName || 'NusantaraNet Fiber'}</span>
                <span className="mx-2 text-slate-300">/</span>
                <span className="font-medium text-slate-900">{activeNavMeta?.label || 'Dashboard'}</span>
              </div>
            </div>

            <div className="text-xs text-slate-500 hidden sm:block whitespace-nowrap shrink-0">
              {profile.email} · <span className="font-medium text-slate-800">{ROLE_LABELS[profile.role]}</span>
            </div>
          </header>

          {/* Toast */}
          {toast && (
            <div className="no-print fixed bottom-5 right-5 z-50 max-w-sm bg-slate-900 text-white text-xs px-4 py-3 rounded-lg shadow-lg border border-slate-700">
              {toast}
            </div>
          )}

          {/* Active Page */}
          <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
            {section === 'dashboard' && (
              <DashboardView
                profile={profile}
                customers={customers}
                invoices={invoices}
                transactions={transactions}
                expenses={expenses}
                tickets={tickets}
                seeded={Boolean(setting.seeded)}
                seeding={seeding}
                onSeed={handleSeed}
                onNavigate={setSection}
                onPayInvoice={setPayInvoice}
                onPrintInvoice={setPrintInvoice}
              />
            )}

            {section === 'customers' && (
              <CustomersView
                profile={profile}
                customers={customers}
                packages={packages}
                onCreateInvoice={async (c) => {
                  const id = await createInvoiceForCustomer(c, formatMonthKey());
                  notify(`Invoice ${id} diterbitkan untuk ${c.fullName}.`);
                }}
                onOpenOnMap={(c) => {
                  setFocusCustomerId(c.id);
                  setSection('ftth_map');
                }}
                onNotify={notify}
              />
            )}

            {section === 'invoices' && (
              <InvoicesView
                profile={profile}
                customers={customers}
                invoices={invoices}
                onPayInvoice={setPayInvoice}
                onPrintInvoice={setPrintInvoice}
                onSendWaReminder={handleSendWaReminder}
                onNotify={notify}
              />
            )}

            {section === 'cashier' && (
              <CashierView
                profile={profile}
                customers={customers}
                invoices={invoices}
                transactions={transactions}
                onPrintReceipt={(tx, width) => setPrintTx({ tx, width })}
                onNotify={notify}
              />
            )}

            {section === 'finance' && (
              <FinanceView
                profile={profile}
                transactions={transactions}
                expenses={expenses}
                onNotify={notify}
              />
            )}

            {section === 'whatsapp' && (
              <WhatsAppView
                invoices={invoices}
                logs={waLogs}
                setting={setting}
                onNotify={notify}
              />
            )}

            {section === 'tickets' && (
              <TicketsView
                profile={profile}
                customers={customers}
                tickets={tickets}
                onNotify={notify}
              />
            )}

            {section === 'network' && (
              <NetworkView
                profile={profile}
                devices={networkDevices}
                customers={customers}
                invoices={invoices}
                onNotify={notify}
              />
            )}

            {section === 'ftth_map' && (
              <FtthMapView
                profile={profile}
                nodes={ftthNodes}
                customers={customers}
                focusCustomerId={focusCustomerId}
                onNotify={notify}
              />
            )}

            {section === 'packages' && (
              <PackagesGatewayView
                profile={profile}
                packages={packages}
                setting={setting}
                onNotify={notify}
              />
            )}

            {section === 'roles' && <RolesView profile={profile} onNotify={notify} />}
          </main>
        </div>
      </div>

      {/* Modals */}
      {printInvoice && (
        <InvoicePrintModal
          invoice={printInvoice}
          setting={setting}
          onClose={() => setPrintInvoice(null)}
        />
      )}

      {printTx && (
        <ThermalReceiptModal
          tx={printTx.tx}
          setting={setting}
          paperWidth={printTx.width}
          onClose={() => setPrintTx(null)}
        />
      )}

      {payInvoice && (
        <OnlinePaymentModal
          invoice={payInvoice}
          gateways={setting.gateways || DEFAULT_GATEWAYS}
          onClose={() => setPayInvoice(null)}
          onConfirm={async (methodLabel) => {
            const customer = customers.find((c) => c.id === payInvoice.customerId);
            const tx = await processPayment({
              invoice: payInvoice,
              customer,
              method: methodLabel,
              channel: 'gateway_online',
              amountReceived: payInvoice.total,
              cashierName: profile.displayName,
              isAdmin: profile.role === 'admin',
            });
            setPayInvoice(null);
            notify(`Pembayaran online ${payInvoice.invoiceNumber} berhasil (${methodLabel}).`);
            setPrintTx({ tx, width: '58mm' });
          }}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceApp />
    </ErrorBoundary>
  );
}
