import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'admin' | 'teknisi' | 'pelanggan' | 'marketing' | 'mitra';

export type CustomerStatus = 'aktif' | 'isolir' | 'nonaktif';
export type OnlineStatus = 'online' | 'offline';
export type InvoiceStatus = 'belum_bayar' | 'lunas' | 'jatuh_tempo';
export type TicketStatus = 'baru' | 'diproses' | 'selesai' | 'ditutup';
export type TicketPriority = 'rendah' | 'sedang' | 'tinggi' | 'kritis';
export type TicketCategory = 'loss_signal' | 'lambat' | 'modem_mati' | 'kabel_putus' | 'billing' | 'lainnya';
export type ExpenseCategory = 'bandwidth' | 'listrik_tower' | 'gaji_teknisi' | 'perawatan_fo' | 'komisi_mitra' | 'operasional_lain';
export type FtthNodeType = 'OLT' | 'ODC' | 'ODP' | 'ONT';
export type FtthNodeStatus = 'online' | 'offline' | 'gangguan';
export type PaymentChannel = 'kasir' | 'gateway_online' | 'transfer_bank';

export type NavSection =
  | 'dashboard'
  | 'customers'
  | 'invoices'
  | 'cashier'
  | 'finance'
  | 'whatsapp'
  | 'tickets'
  | 'network'
  | 'ftth_map'
  | 'packages'
  | 'roles';

export type DateField = Timestamp | string | Date | null | undefined;

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  phone?: string;
  address?: string;
  status: 'aktif' | 'nonaktif';
  partnerCode?: string;
  commissionRate?: number;
  createdAt?: DateField;
  updatedAt?: DateField;
}

export interface ServicePackage {
  id: string;
  name: string;
  speedDownMbps: number;
  speedUpMbps: number;
  price: number;
  mikrotikProfile: string;
  radiusGroup?: string;
  description?: string;
  active: boolean;
  createdAt?: DateField;
  updatedAt?: DateField;
}

export interface Customer {
  id: string;
  code: string;
  ownerUid?: string;
  fullName: string;
  phone: string;
  email?: string;
  address: string;
  packageId?: string;
  packageName: string;
  monthlyFee: number;
  dueDay: number;
  pppoeUser: string;
  ipAddress?: string;
  odpCode?: string;
  ontSn?: string;
  rxPowerDbm?: number;
  lat: number;
  lng: number;
  status: CustomerStatus;
  onlineStatus: OnlineStatus;
  bandwidthUsedMbps?: number;
  mitraName?: string;
  createdAt?: DateField;
  updatedAt?: DateField;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  customerOwnerUid?: string;
  customerPhone?: string;
  packageName?: string;
  period: string;
  amount: number;
  discount: number;
  tax: number;
  total: number;
  dueDate: string;
  status: InvoiceStatus;
  paymentMethod?: string;
  gatewayRef?: string;
  paidAt?: string;
  createdAt?: DateField;
  updatedAt?: DateField;
}

export interface Transaction {
  id: string;
  receiptNumber: string;
  invoiceId?: string;
  invoiceNumber?: string;
  customerId: string;
  customerName: string;
  customerOwnerUid?: string;
  amount: number;
  amountReceived?: number;
  changeAmount?: number;
  method: string;
  channel: PaymentChannel;
  cashierName: string;
  txDate: string;
  monthKey: string;
  createdAt?: DateField;
}

export interface Expense {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  expenseDate: string;
  monthKey: string;
  note?: string;
  recordedBy: string;
  createdAt?: DateField;
}

export interface Ticket {
  id: string;
  ticketNumber: string;
  customerId?: string;
  customerName: string;
  customerOwnerUid?: string;
  subject: string;
  description?: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  assignedToName?: string;
  resolution?: string;
  createdAt?: DateField;
  updatedAt?: DateField;
}

export interface FtthNode {
  id: string;
  code: string;
  name: string;
  nodeType: FtthNodeType;
  parentId?: string;
  lat: number;
  lng: number;
  capacity?: number;
  usedPorts?: number;
  rxPowerDbm?: number;
  status: FtthNodeStatus;
  area: string;
  customerId?: string;
  createdAt?: DateField;
  updatedAt?: DateField;
}

export interface NetworkDevice {
  id: string;
  name: string;
  deviceType: 'MikroTik' | 'RADIUS';
  host: string;
  apiPort: number;
  status: 'terhubung' | 'terputus';
  autoIsolir: boolean;
  activeSessions?: number;
  totalBandwidthMbps?: number;
  cpuLoad?: number;
  note?: string;
  createdAt?: DateField;
  updatedAt?: DateField;
}

export interface WaLog {
  id: string;
  customerId?: string;
  customerName: string;
  phone: string;
  invoiceNumber?: string;
  message: string;
  triggerType: 'H-3' | 'H-0' | 'H+3_isolir' | 'manual';
  status: 'terkirim' | 'terjadwal' | 'gagal';
  sentAt?: string;
  createdAt?: DateField;
}

export interface GatewayConfig {
  provider: string;
  label: string;
  isActive: boolean;
  mode: string;
  feeLabel: string;
}

export interface AppSetting {
  ispName?: string;
  tagline?: string;
  phone?: string;
  address?: string;
  waTemplate?: string;
  seeded?: boolean;
  autoIsolirDays?: number;
  gateways?: GatewayConfig[];
  updatedAt?: DateField;
}

export const BOOTSTRAPPED_ADMIN_EMAIL = 'umartriwangga@gmail.com';

export const DEFAULT_GATEWAYS: GatewayConfig[] = [
  { provider: 'midtrans', label: 'Midtrans (QRIS & VA)', isActive: true, mode: 'Sandbox', feeLabel: 'Rp 4.000 / VA · 0,7% QRIS' },
  { provider: 'xendit', label: 'Xendit (E-Wallet & Retail)', isActive: true, mode: 'Sandbox', feeLabel: 'Rp 4.500 / VA · 1,5% E-Wallet' },
  { provider: 'tripay', label: 'Tripay (Transfer & Minimarket)', isActive: true, mode: 'Sandbox', feeLabel: 'Rp 2.500 - Rp 4.250' },
  { provider: 'duitku', label: 'Duitku (QRIS & Bank)', isActive: false, mode: 'Sandbox', feeLabel: 'Rp 3.000 / VA' },
];

export const DEFAULT_WA_TEMPLATE =
  'Yth. {nama}, tagihan internet NusantaraNet periode {bulan} ({invoice}) sebesar {nominal} akan jatuh tempo pada {jatuh_tempo}. Mohon lakukan pembayaran melalui QRIS/VA di portal pelanggan agar layanan tidak terisolir otomatis. Terima kasih.';

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin',
  teknisi: 'Teknisi',
  pelanggan: 'Pelanggan',
  marketing: 'Marketing',
  mitra: 'Mitra / Reseller',
};

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  bandwidth: 'Bandwidth Upstream',
  listrik_tower: 'Listrik & Sewa Tower',
  gaji_teknisi: 'Gaji & Lembur Teknisi',
  perawatan_fo: 'Perawatan Kabel FO',
  komisi_mitra: 'Komisi Mitra / Marketing',
  operasional_lain: 'Operasional Lainnya',
};

export const TICKET_CATEGORY_LABELS: Record<TicketCategory, string> = {
  loss_signal: 'LOS / Tanpa Sinyal',
  lambat: 'Koneksi Lambat',
  modem_mati: 'ONT / Modem Mati',
  kabel_putus: 'Kabel Putus',
  billing: 'Tagihan & Pembayaran',
  lainnya: 'Lainnya',
};

export function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'ID';
}

export function formatRupiah(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(value) ? value : 0);
}

export function formatMonthKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function formatDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-');
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const idx = Number(m) - 1;
  if (!y || idx < 0 || idx > 11) return monthKey;
  return `${names[idx]} ${y}`;
}

export function toReadableDate(value: DateField): string {
  if (!value) return '-';
  if (typeof value === 'string') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
    }
    return value;
  }
  if (value instanceof Date) {
    return value.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  if (typeof value === 'object' && 'toDate' in value && typeof value.toDate === 'function') {
    return value.toDate().toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  return '-';
}

export function normalizePhoneWa(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('62')) return digits;
  return `62${digits}`;
}

export function renderWaMessage(
  template: string,
  vars: { nama: string; bulan: string; invoice: string; nominal: string; jatuh_tempo: string },
): string {
  return template
    .replaceAll('{nama}', vars.nama)
    .replaceAll('{bulan}', vars.bulan)
    .replaceAll('{invoice}', vars.invoice)
    .replaceAll('{nominal}', vars.nominal)
    .replaceAll('{jatuh_tempo}', vars.jatuh_tempo);
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escape = (val: string | number) => {
    const s = String(val ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
